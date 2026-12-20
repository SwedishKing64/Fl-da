/**
 * The shop this install belongs to: who it is, what it sells, and what Snaben has learned about it.
 *
 * Everything about one shop that used to be written into the code lives here as data in the
 * `AppSetting` table, under three keys:
 *
 *   shop             the profile — name, country, currency, tax, what it sells, rules pack, marker
 *   shop.vocabulary  what was learned from its Shopify export (see learn.ts)
 *   ai.key           the API key pasted into Settings, for an install whose host sets none
 *   shop.house       how it writes a listing — names, SKUs and barcodes, weights (see house.ts)
 *
 * `ensureConventions()` loads the three and puts them in force for the process: the vocabulary in
 * `taxonomy.ts`, the key in `anthropic.ts`, the retailer's description for the prompts here. It is
 * called from `requireUser`, which every page, action and route goes through, and is cheap after
 * the first call. Snaben runs one shop per install, so process-wide state is the right scope.
 */

import { planOf } from "./plans";
import { prisma, parseJson } from "./db";
import { setRelay, setStoredApiKey } from "./anthropic";
import { open as unseal, seal } from "./sealed";
import { setPictureHost, setShopifyPictures, usingBlob } from "./storage";
import { getSettings } from "./settings";
import { LICENCE_KEY_SETTING, licenceServer, licenceState, type Licence } from "./licence";
import { activateConventions, type LearnedVocabulary } from "./taxonomy";
import { setPackageTerms } from "./trades/snow/terms";
import type { WebsiteCategories } from "./website";
import { COUNTRIES, DEFAULT_PROFILE, type ShopProfile } from "./shop";
import { cleanHouse, defaultHouseFor, type HouseConventions } from "./house";
import { activateCorrections, CORRECTIONS_KEY, type Correction } from "./corrections";
import { cleanVoice, setVoice, VOICE_KEY, type Voice } from "./voice";
import { LESSONS_KEY, type Lesson } from "./lessons";
import { cleanRecipes, RECIPES_KEY, type Recipes } from "./recipes";
import { setNewProductStatus } from "./listing";
import { cleanShelves, setShelves, SHELVES_KEY, type Shelf } from "./shelves";
import { cleanSeasons, setSeasons, SEASONS_KEY, type SeasonVocabulary } from "./seasons";

export { COUNTRIES, DEFAULT_PROFILE, type ShopProfile } from "./shop";

const PROFILE_KEY = "shop";
const VOCABULARY_KEY = "shop.vocabulary";
const API_KEY_KEY = "ai.key";
const HOUSE_KEY = "shop.house";
const WEBSITE_KEY = "shop.website";

export async function getShopProfile(): Promise<ShopProfile> {
  const row = await prisma.appSetting.findUnique({ where: { key: PROFILE_KEY } });
  const stored = parseJson<Partial<ShopProfile>>(row?.value, {});
  return { ...DEFAULT_PROFILE, ...stored, skipped: { ...(stored.skipped ?? {}) } };
}

export async function saveShopProfile(patch: Partial<ShopProfile>): Promise<ShopProfile> {
  const current = await getShopProfile();
  const next: ShopProfile = { ...current, ...patch, skipped: { ...current.skipped, ...(patch.skipped ?? {}) } };
  await prisma.appSetting.upsert({ where: { key: PROFILE_KEY }, create: { key: PROFILE_KEY, value: JSON.stringify(next) }, update: { value: JSON.stringify(next) } });
  await refreshConventions();
  return next;
}

export async function getLearnedVocabulary(): Promise<LearnedVocabulary | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: VOCABULARY_KEY } });
  return parseJson<LearnedVocabulary | null>(row?.value, null);
}

export async function saveLearnedVocabulary(learned: LearnedVocabulary | null): Promise<void> {
  if (!learned) await prisma.appSetting.deleteMany({ where: { key: VOCABULARY_KEY } });
  else await prisma.appSetting.upsert({ where: { key: VOCABULARY_KEY }, create: { key: VOCABULARY_KEY, value: JSON.stringify(learned) }, update: { value: JSON.stringify(learned) } });
  await refreshConventions();
}

/** How the shop writes a listing; what it has not said comes from its pack's starting point. */
export async function getHouseConventions(): Promise<HouseConventions> {
  const [row, profile] = await Promise.all([prisma.appSetting.findUnique({ where: { key: HOUSE_KEY } }), getShopProfile()]);
  const base = defaultHouseFor(profile.pack);
  return row ? cleanHouse(parseJson<Partial<HouseConventions>>(row.value, {}), base) : base;
}

export async function saveHouseConventions(house: HouseConventions): Promise<void> {
  const value = JSON.stringify(cleanHouse(house, defaultHouseFor((await getShopProfile()).pack)));
  await prisma.appSetting.upsert({ where: { key: HOUSE_KEY }, create: { key: HOUSE_KEY, value }, update: { value } });
  await refreshConventions();
}

/** What people have corrected on the review grid, kept as the shop's rules. See corrections.ts. */
export async function getCorrections(): Promise<Correction[]> {
  const row = await prisma.appSetting.findUnique({ where: { key: CORRECTIONS_KEY } }).catch(() => null);
  const list = parseJson<Correction[]>(row?.value, []);
  return Array.isArray(list) ? list : [];
}

export async function saveCorrections(list: Correction[]): Promise<void> {
  const value = JSON.stringify(list);
  await prisma.appSetting.upsert({ where: { key: CORRECTIONS_KEY }, create: { key: CORRECTIONS_KEY, value }, update: { value } });
  activateCorrections(list);
}

/** The shop's voice: its words, examples, sections and brand notes. See voice.ts. */
export async function getVoice(): Promise<Voice> {
  const row = await prisma.appSetting.findUnique({ where: { key: VOICE_KEY } }).catch(() => null);
  return cleanVoice(parseJson<unknown>(row?.value, null));
}

export async function saveVoice(voice: Voice): Promise<void> {
  const value = JSON.stringify(cleanVoice(voice));
  await prisma.appSetting.upsert({ where: { key: VOICE_KEY }, create: { key: VOICE_KEY, value }, update: { value } });
  setVoice(cleanVoice(voice));
}

/** What people have changed on the review grid, counted, waiting to be asked about. See lessons.ts. */
export async function getLessons(): Promise<Lesson[]> {
  const row = await prisma.appSetting.findUnique({ where: { key: LESSONS_KEY } }).catch(() => null);
  const list = parseJson<Lesson[]>(row?.value, []);
  return Array.isArray(list) ? list : [];
}

export async function saveLessons(list: Lesson[]): Promise<void> {
  const value = JSON.stringify(list);
  await prisma.appSetting.upsert({ where: { key: LESSONS_KEY }, create: { key: LESSONS_KEY, value }, update: { value } });
}

/** How each supplier's documents are to be read, and what in them to trust. See recipes.ts. */
export async function getRecipes(): Promise<Recipes> {
  const row = await prisma.appSetting.findUnique({ where: { key: RECIPES_KEY } }).catch(() => null);
  return cleanRecipes(parseJson<unknown>(row?.value, null));
}

export async function saveRecipes(recipes: Recipes): Promise<void> {
  const value = JSON.stringify(cleanRecipes(recipes));
  await prisma.appSetting.upsert({ where: { key: RECIPES_KEY }, create: { key: RECIPES_KEY, value }, update: { value } });
}

/** The shop's shelves: tags and collections renamed, merged, nested or seasonal. See shelves.ts. */
export async function getShelves(): Promise<Shelf[]> {
  const row = await prisma.appSetting.findUnique({ where: { key: SHELVES_KEY } }).catch(() => null);
  return cleanShelves(parseJson<unknown>(row?.value, null));
}

export async function saveShelves(shelves: Shelf[]): Promise<void> {
  const clean = cleanShelves(shelves);
  const value = JSON.stringify(clean);
  await prisma.appSetting.upsert({ where: { key: SHELVES_KEY }, create: { key: SHELVES_KEY, value }, update: { value } });
  setShelves(clean);
}

/** The shop's seasons and when each starts. See seasons.ts. */
export async function getSeasons(): Promise<SeasonVocabulary> {
  const row = await prisma.appSetting.findUnique({ where: { key: SEASONS_KEY } }).catch(() => null);
  return cleanSeasons(parseJson<unknown>(row?.value, null));
}

export async function saveSeasons(vocab: SeasonVocabulary): Promise<void> {
  const clean = cleanSeasons(vocab);
  const value = JSON.stringify(clean);
  await prisma.appSetting.upsert({ where: { key: SEASONS_KEY }, create: { key: SEASONS_KEY, value }, update: { value } });
  setSeasons(clean);
}

export async function getWebsiteCategories(): Promise<WebsiteCategories | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: WEBSITE_KEY } });
  const parsed = parseJson<WebsiteCategories | null>(row?.value, null);
  return parsed && Array.isArray(parsed.categories) ? parsed : null;
}

export async function saveWebsiteCategories(website: WebsiteCategories | null): Promise<void> {
  if (!website) await prisma.appSetting.deleteMany({ where: { key: WEBSITE_KEY } });
  else await prisma.appSetting.upsert({ where: { key: WEBSITE_KEY }, create: { key: WEBSITE_KEY, value: JSON.stringify(website) }, update: { value: JSON.stringify(website) } });
  await refreshConventions();
}

export async function getStoredApiKey(): Promise<string> {
  const row = await prisma.appSetting.findUnique({ where: { key: API_KEY_KEY } });
  return unseal(parseJson<string>(row?.value, ""));
}

export async function saveStoredApiKey(key: string): Promise<void> {
  const value = key.trim();
  if (!value) await prisma.appSetting.deleteMany({ where: { key: API_KEY_KEY } });
  else await prisma.appSetting.upsert({ where: { key: API_KEY_KEY }, create: { key: API_KEY_KEY, value: JSON.stringify(seal(value)) }, update: { value: JSON.stringify(seal(value)) } });
  await refreshConventions();
}

// ---------------------------------------------------------------------------------------------
// In force
// ---------------------------------------------------------------------------------------------

let activeProfile: ShopProfile = DEFAULT_PROFILE;
let loadedAt = 0;
let loading: Promise<void> | null = null;
/** How long a process trusts what it loaded. A save in this process refreshes at once. */
const TRUST_MS = 30_000;

async function load(): Promise<void> {
  const [profile, learned, key, house, website, licenceRow, corrections, settings, voice, shelves, seasons] = await Promise.all([
    getShopProfile(), getLearnedVocabulary(), getStoredApiKey(), getHouseConventions(), getWebsiteCategories(),
    prisma.appSetting.findUnique({ where: { key: LICENCE_KEY_SETTING } }),
    getCorrections(),
    getSettings(),
    getVoice(),
    getShelves(),
    getSeasons(),
  ]);
  activeProfile = profile;
  activateConventions({ pack: profile.pack, learned, marker: profile.marker, house, website });
  activateCorrections(corrections);
  setVoice(voice);
  setShelves(shelves);
  setSeasons(seasons);
  setStoredApiKey(key);
  // A copy in good standing with its vendor reads through Snaben when it has no key of its own.
  const standing = licenceState(parseJson<Licence | null>(licenceRow?.value, null));
  // A copy in good standing with its vendor reads through Snaben when it has no key of its own,
  // unless its plan is the one that reads with the shop's own key.
  setRelay(standing.kind === "ok" && planOf(standing.licence.plan).reading === "included" ? { server: licenceServer(), key: standing.licence.key } : null);
  // And sends its pictures to the vendor's store on any plan, since its own address is no use to Shopify.
  setPictureHost(standing.kind === "ok" && !usingBlob() ? { server: licenceServer(), key: standing.licence.key } : null);
  // Better still, a shop that has connected its store keeps them in its own Shopify Files.
  setShopifyPictures(!usingBlob() && Boolean(settings.shopify.storeDomain && settings.shopify.accessToken));
  setPackageTerms(settings.packages);
  setNewProductStatus(settings.newProductStatus);
  loadedAt = Date.now();
}

/** Put the shop's conventions in force, loading them if this process has not, or not lately. */
export async function ensureConventions(): Promise<void> {
  if (Date.now() - loadedAt < TRUST_MS) return;
  if (!loading) {
    loading = load().catch((err) => {
      // A database that is not there yet (first run, before the tables exist) is not this
      // function's problem to report; the gate on the layout does that.
      console.error("[shop] could not load the shop's conventions:", err instanceof Error ? err.message : err);
    }).finally(() => { loading = null; });
  }
  await loading;
}

/** After a save: load again now, so the process that saved sees it without waiting. */
export async function refreshConventions(): Promise<void> {
  loadedAt = 0;
  await ensureConventions();
}

/** The profile in force, as last loaded. */
export function shopProfile(): ShopProfile {
  return activeProfile;
}

/** The shop's name for copy, with a plain fallback until setup names it. */
export function shopName(): string {
  return activeProfile.name.trim() || "our shop";
}

const nameKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

/**
 * Whether a name read off a document is the shop's own. An invoice names the shop as the buyer
 * (bill to, ship to, sold to), often in larger type than the supplier, and a reader took the shop
 * for the supplier of a Burton invoice; the shop's own name is never the supplier or the brand.
 */
export function isOwnShop(name: string, shop = activeProfile.name): boolean {
  const own = nameKey(shop);
  const read = nameKey(name);
  return own.length >= 3 && read.length > 0 && (read === own || (own.length >= 5 && read.includes(own)));
}

/**
 * The retailer, as the prompts describe it: "a ski and snowboard retailer in Australia". Built
 * from the profile so a bike shop in Leeds is read as one.
 */
export function retailer(): string {
  const sells = activeProfile.sells.trim();
  const country = COUNTRIES.find((c) => c.code === activeProfile.country)?.name;
  const what = sells ? `a ${sells.replace(/^(a|an)\s+/i, "")} retailer` : "a specialty retailer";
  return country && activeProfile.country !== "XX" && activeProfile.country !== "EU" ? `${what} in ${country}` : what;
}

/** The variety of English the shop's copy is written in. */
export function englishVariant(): string {
  switch (activeProfile.country) {
    case "AU": return "Australian English";
    case "NZ": return "New Zealand English";
    case "GB": return "British English";
    case "US": return "US English";
    case "CA": return "Canadian English";
    default: return "plain English";
  }
}

/** The currency the shop sells and keeps its books in: costs in any other are converted into it. */
export function homeCurrency(): string {
  return activeProfile.currency.trim().toUpperCase() || "AUD";
}

/** What the sales tax is called in prompts and labels: "GST", "VAT", or "tax". */
export function taxName(): string {
  return activeProfile.taxName.trim() || "tax";
}
