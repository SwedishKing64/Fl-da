/**
 * Reading one product's own web page: its description, its details, its photographs.
 *
 * The web lookup searches for a product and takes what it finds. This is for when somebody already
 * knows the page — a link pasted beside the product's name — so there is nothing to search for and
 * nothing to get wrong about which product it is. The page is fetched here, boiled down to its
 * text, its structured data and a numbered list of its pictures, and the model reads that and says
 * which parts are the description, which are the details and which pictures are the product's own.
 * It never writes a URL: it picks pictures by number from the list, so nothing it says can be a
 * picture the page did not have.
 */

import { assertPublic, BlockedAddress } from "../safe-fetch";
import Anthropic from "@anthropic-ai/sdk";
import { retailer } from "../shop-profile";
import { anthropicClient, LIGHT_MODEL, WORKING_MODEL, aiAvailable } from "../anthropic";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

import { retrying } from "../api-errors";
import { cleanProductUrl, type PageDetails } from "../page-types";
import { fetchShopifyProduct, shopifyProductAddress, storeAsHtml, storePictures } from "./shopify-store";
import { fullSizePicture } from "../image-url";
import { UNTRUSTED_NOTE } from "./untrusted";

const MAX_BYTES = 3 * 1024 * 1024;
/**
 * How long one page may take, all in. The fetch has its own fifteen seconds; the rest is the
 * model. Without a limit a read that the service is slow to answer sits for the SDK's ten minutes
 * and is then retried, and a delivery of two dozen linked pages shows "Working…" for an hour. A
 * page that runs out of time is built without, like one that could not be reached.
 */
export const PAGE_BUDGET_MS = 75_000;
/** The retries the SDK makes on its own, each inside what is left of the budget. */
const MODEL_RETRIES = 2;
const MAX_TEXT = 28_000;
const MAX_IMAGES = 40;
const BROWSER = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

// ---------------------------------------------------------------------------------------------
// Fetching
// ---------------------------------------------------------------------------------------------

/** A page that could not be read, with what to tell the person about it. */
export class PageError extends Error {}

/**
 * The page's HTML, following redirects by hand so that every hop is checked: a brand's site
 * redirecting to an internal address is an attack, not a product page.
 */
export async function fetchHtml(link: string, fetcher: typeof fetch = fetch): Promise<{ html: string; url: string }> {
  let current = link;
  for (let hop = 0; hop < 5; hop++) {
    const checked = cleanProductUrl(current);
    if ("error" in checked) throw new PageError(checked.error || "No link.");
    // The name is looked up before it is fetched: one that resolves to a private address is
    // somebody's machine behind a public-looking name (safe-fetch).
    try {
      await assertPublic(new URL(checked.url));
    } catch (err) {
      throw new PageError(err instanceof BlockedAddress ? "That address is not a public website." : "The site could not be reached.");
    }
    let res: Response;
    try {
      res = await fetcher(checked.url, {
        redirect: "manual",
        signal: AbortSignal.timeout(15_000),
        headers: { "user-agent": BROWSER, accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5", "accept-language": "en-AU,en;q=0.9" },
      });
    } catch (err) {
      throw new PageError(err instanceof Error && /timeout|abort/i.test(err.name + err.message) ? "The site took too long to answer." : "The site could not be reached.");
    }
    if (res.status >= 300 && res.status < 400) {
      const to = res.headers.get("location");
      if (!to) throw new PageError("The site redirected to nowhere.");
      current = new URL(to, checked.url).toString();
      continue;
    }
    if (res.status === 403 || res.status === 429 || res.status === 503) throw new PageError(`The site refused an automated visit (${res.status}). Paste the description in by hand, or try another page.`);
    if (res.status === 404 || res.status === 410) throw new PageError("That page does not exist (404) — check the link.");
    if (!res.ok) throw new PageError(`The site answered ${res.status}.`);
    const type = res.headers.get("content-type") ?? "";
    if (type && !/html|xml|text/i.test(type)) throw new PageError("That link is not a web page.");
    const html = await readCapped(res);
    return { html, url: checked.url };
  }
  throw new PageError("The link redirects too many times.");
}

async function readCapped(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return (await res.text()).slice(0, MAX_BYTES);
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.byteLength;
    if (size > MAX_BYTES) { await reader.cancel().catch(() => undefined); break; }
  }
  return new TextDecoder("utf-8").decode(Buffer.concat(chunks));
}

// ---------------------------------------------------------------------------------------------
// Boiling a page down
// ---------------------------------------------------------------------------------------------

export interface Candidate { url: string; alt: string }

export interface Distilled {
  url: string;
  title: string;
  metaDescription: string;
  /** What the page declares about itself as a Product, if it does. */
  structured: { name: string; description: string; brand: string; images: string[] };
  /** The page's visible text, headings and lists kept as lines. */
  text: string;
  images: Candidate[];
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", reg: "®", trade: "™", deg: "°", times: "×", hellip: "…" };

export function decodeEntities(s: string): string {
  return s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

const attr = (tag: string, name: string): string => {
  const m = new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag);
  return decodeEntities(m ? (m[2] ?? m[3] ?? m[4] ?? "") : "").trim();
};

const resolve = (raw: string, base: string): string | null => {
  const t = raw.trim();
  if (!t || t.startsWith("data:") || t.startsWith("blob:") || t.startsWith("javascript:")) return null;
  try {
    const u = new URL(t.startsWith("//") ? `https:${t}` : t, base);
    if (u.protocol === "http:") u.protocol = "https:";
    return u.protocol === "https:" ? u.toString() : null;
  } catch { return null; }
};

/** The widest picture a srcset offers. */
function largestOfSrcset(srcset: string): string {
  let best = "", width = -1;
  for (const part of srcset.split(",")) {
    const [url, size] = part.trim().split(/\s+/);
    if (!url) continue;
    const w = size ? parseFloat(size) : 0;
    if (w >= width) { best = url; width = w; }
  }
  return best;
}

const NOT_A_PRODUCT_PICTURE = /logo|icon|sprite|pixel|tracking|badge|flag|avatar|placeholder|loading|blank|payment|social|facebook|instagram|twitter|youtube|arrow|star-|rating|spinner|banner|swatch-|thumb-mini|favicon|\bgif\b|\.svg(\?|$)|\.gif(\?|$)/i;

function structuredProduct(html: string, base: string): Distilled["structured"] {
  const out = { name: "", description: "", brand: "", images: [] as string[] };
  const nodes: unknown[] = [];
  const walk = (n: unknown) => {
    if (Array.isArray(n)) { n.forEach(walk); return; }
    if (n && typeof n === "object") {
      nodes.push(n);
      const g = (n as Record<string, unknown>)["@graph"];
      if (g) walk(g);
    }
  };
  for (const m of html.matchAll(/<script[^>]+type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { walk(JSON.parse(m[1].trim())); } catch { /* a page's broken structured data is not this page's fault */ }
  }
  for (const n of nodes as Array<Record<string, unknown>>) {
    const type = ([] as unknown[]).concat(n["@type"] ?? []).map(String).join(" ");
    if (!/product/i.test(type)) continue;
    if (!out.name && typeof n.name === "string") out.name = decodeEntities(n.name).trim();
    if (!out.description && typeof n.description === "string") out.description = decodeEntities(n.description.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
    const brand = n.brand;
    if (!out.brand) out.brand = typeof brand === "string" ? brand : brand && typeof brand === "object" ? String((brand as Record<string, unknown>).name ?? "") : "";
    for (const img of ([] as unknown[]).concat(n.image ?? [])) {
      const raw = typeof img === "string" ? img : img && typeof img === "object" ? String((img as Record<string, unknown>).url ?? "") : "";
      const url = resolve(raw, base);
      if (url && !out.images.includes(url)) out.images.push(url);
    }
  }
  return out;
}

/**
 * The page as the model reads it. Pure: HTML in, a bounded summary out.
 *
 * Scripts, styles, navigation, footers and forms are dropped; headings, list items and table rows
 * are kept as lines, because a "Details" or "Technical specifications" section is exactly a list or
 * a table and its labels have to stay beside its values.
 */
/**
 * The pictures a page keeps in its scripts rather than in its markup.
 *
 * Many brands' own shop software (not Shopify) builds the gallery in the browser from data it
 * carries in a script: the raw page has a picture or none in its markup and every picture's
 * address in a block of JSON. Those addresses are taken here — but a script carries the whole
 * site's pictures as well (the menu's, the banners', other products'), so where the markup already
 * had pictures only the ones that carry the product's own code or name from the page's address
 * are taken; where it had almost none, the first of them are, and the model picks the product's.
 */
export function scriptPictures(html: string, pageUrl: string, alreadyFound: number): Candidate[] {
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).filter((t) => /\.(?:jpe?g|png|webp)/i.test(t));
  if (scripts.length === 0) return [];
  const raw = scripts.join("\n").replace(/\\u002[fF]/g, "/").replace(/\\\//g, "/");
  const urls = new Set<string>();
  for (const m of raw.matchAll(/(?:https?:)?\/\/[^\s"'<>()\\]+?\.(?:jpe?g|png|webp)(?:\?[^\s"'<>()\\]*)?/gi)) {
    const u = m[0].startsWith("//") ? `https:${m[0]}` : m[0];
    if (!NOT_A_PRODUCT_PICTURE.test(u)) urls.add(u);
  }
  if (urls.size === 0) return [];
  // What names this product in its page's address: a style number, a code, the slug's words.
  let path = "";
  try { path = decodeURIComponent(new URL(pageUrl).pathname).toLowerCase(); } catch { /* not a page address */ }
  const codes = [...new Set(path.match(/[a-z]*\d[a-z0-9]{3,}/g) ?? [])].filter((c) => !/^(19|20)\d\d$/.test(c));
  const words = (path.split("/").filter(Boolean).pop() ?? "").replace(/\.[a-z]+$/, "").split(/[-_]+/).filter((w) => w.length >= 4 && !/^\d+$/.test(w));
  const own = (u: string): boolean => {
    const l = u.toLowerCase();
    if (codes.some((c) => l.includes(c))) return true;
    return words.length >= 2 && words.filter((w) => l.includes(w)).length >= 2;
  };
  const mine = [...urls].filter(own);
  const taken = mine.length > 0 ? mine : alreadyFound < 3 ? [...urls] : [];
  return taken.slice(0, 30).map((u) => ({ url: u, alt: "from the page's data" }));
}

export function distillPage(html: string, url: string): Distilled {
  const meta = (name: string): string => {
    for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
      const key = attr(m[0], "property") || attr(m[0], "name");
      if (key.toLowerCase() === name) return attr(m[0], "content");
    }
    return "";
  };
  const title = decodeEntities((/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "").replace(/\s+/g, " ")).trim();
  const structured = structuredProduct(html, url);

  // Pictures, in the order the page offers them, with the page's own claims first.
  const found: Candidate[] = [];
  const seen = new Set<string>();
  const add = (raw: string, alt = "") => {
    // At its full size, not the cut the page shows. See image-url.ts.
    const at = resolve(raw, url);
    const u = at ? fullSizePicture(at) : null;
    if (!u) return;
    const key = u.replace(/\?.*$/, "");
    if (seen.has(key)) return;
    if (NOT_A_PRODUCT_PICTURE.test(u) || NOT_A_PRODUCT_PICTURE.test(alt)) return;
    seen.add(key);
    found.push({ url: u, alt: decodeEntities(alt).replace(/\s+/g, " ").trim().slice(0, 100) });
  };
  for (const u of structured.images) add(u, "declared by the page");
  add(meta("og:image"), "declared by the page");
  add(meta("twitter:image"), "declared by the page");
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    const w = parseInt(attr(tag, "width"), 10), h = parseInt(attr(tag, "height"), 10);
    if ((Number.isFinite(w) && w > 0 && w < 120) || (Number.isFinite(h) && h > 0 && h < 120)) continue;
    const src = largestOfSrcset(attr(tag, "srcset") || attr(tag, "data-srcset")) || attr(tag, "data-src") || attr(tag, "data-lazy-src") || attr(tag, "data-original") || attr(tag, "src");
    add(src, attr(tag, "alt"));
  }
  for (const m of html.matchAll(/<source\b[^>]*>/gi)) add(largestOfSrcset(attr(m[0], "srcset")));
  for (const m of html.matchAll(/<a\b[^>]*\shref\s*=\s*["']([^"']+\.(?:jpe?g|png|webp)(?:\?[^"']*)?)["']/gi)) add(m[1]);
  // A zoom or full-size picture a gallery keeps in an attribute of its own.
  for (const m of html.matchAll(/\sdata-(?:zoom|large|full|hires|big|image|img|original)[\w-]*\s*=\s*["']([^"']+\.(?:jpe?g|png|webp)(?:\?[^"']*)?)["']/gi)) add(m[1]);
  for (const c of scriptPictures(html, url, found.length)) add(c.url, c.alt);

  // Text.
  let body = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|template|iframe|form|select|button|nav|footer|aside|head)\b[\s\S]*?<\/\1>/gi, " ");
  body = body
    .replace(/<h([1-6])\b[^>]*>/gi, "\n\n## ")
    .replace(/<\/h[1-6]>/gi, "\n")
    .replace(/<li\b[^>]*>/gi, "\n- ")
    .replace(/<\/(tr)>/gi, "\n")
    .replace(/<\/(td|th|dt)>/gi, " | ")
    .replace(/<dd\b[^>]*>/gi, " ")
    .replace(/<\/?(p|div|section|article|ul|ol|table|tbody|thead|dl|br|hr|figure|figcaption|main|details|summary)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  const lines: string[] = [];
  for (const raw of decodeEntities(body).split("\n")) {
    const line = raw.replace(/[ \t ]+/g, " ").replace(/(\s\|)+\s*$/, "").trim();
    if (!line || line === "-" || line === "|") continue;
    if (lines[lines.length - 1] === line) continue;
    lines.push(line);
  }
  let text = lines.join("\n");
  if (text.length > MAX_TEXT) text = text.slice(0, MAX_TEXT) + "\n…";

  return {
    url,
    title,
    metaDescription: meta("og:description") || meta("description"),
    structured,
    text,
    images: found.slice(0, MAX_IMAGES),
  };
}

// ---------------------------------------------------------------------------------------------
// Reading it
// ---------------------------------------------------------------------------------------------

const ReadSchema = z.object({
  confident: z.boolean().describe("True only when this page is for the product asked about: the same model, and the same season where the page says. False for a category or search page, a different model, a different year, or a page with no product on it."),
  pageTitle: z.string().describe("The product's name as this page gives it."),
  description: z.string().describe("The manufacturer's own description, in their words, as the page writes it — the opening copy, not the legal text or the delivery information. Up to about 140 words; a blank line between paragraphs. Empty if the page has none."),
  features: z.array(z.string()).describe("Every line of the page's own details / technical specifications / features section, each as the page writes it: \"Label: value\" where the page pairs a label with a value, a bare phrase where it does not. Up to 30. Empty if the page has none. Never compose a line the page does not carry."),
  imageNumbers: z.array(z.number()).describe("The numbers, from the list of pictures, of the pictures of THIS product itself, in the order the shop shows them: first the product on its own (the goggle alone, the boot alone, the jacket alone — front view), then its other angles, then shots that include anything bundled with it such as a face mask, a spare lens or a bag, then the same product in its other colours. Where a colour was ordered, put the pictures of that colour first when the captions or addresses say which that is — but include the product's pictures whatever their colour; they are sorted by looking at them afterwards. Not related products, logos, banners, lifestyle thumbnails of other items, size charts or icons. At most 16, or at most 30 when a colour was ordered, so that a page with many colourways still has the ordered one among them. Empty if none are the product."),
  pictureColour: z.string().describe("The colour the page shows as selected or names for its pictures, where it says. Empty when it does not."),
  note: z.string().describe("One short sentence for the person: what the page gave and what it did not, and, where a colour was ordered, whether the pictures are of that colour."),
});

const SYSTEM = () => `You read one product's web page for ${retailer()} who is building a Shopify listing, and report what the page says about the product.

You are given the product the retailer ordered, then the page: its title, what it declares about itself, its visible text with headings and lists kept as lines, and a numbered list of the pictures on it.

Report only what the page carries. Quote the manufacturer's wording; do not paraphrase it and do not write marketing copy of your own. A page usually carries pictures of every colour the product comes in; list the product's pictures in every colour, with the colour ordered first where the page says which is which, and they are sorted by colour afterwards by looking at them. If the fetched page shows addresses of the product's own pictures (links ending .jpg, .jpeg, .png or .webp that are photographs of this product, not icons, logos or other products), list them at the end under the heading "Pictures:", one per line, exactly as written. The details section is often headed "Details", "Specs", "Technical specifications", "Features" or "Product information" — take its lines exactly as written, keeping each label with its value. Choose pictures by number from the list given and from nothing else.

If the page is not for this product, say so with confident false and report nothing from it that you would not stand behind.

${UNTRUSTED_NOTE}`;

const getClient = (): Anthropic => anthropicClient(6);

/** A read's time limit: when it must be done by, and what that leaves now. */
export interface Deadline { at: number }
export const deadline = (ms = PAGE_BUDGET_MS): Deadline => ({ at: Date.now() + ms });
const left = (d: Deadline): number => Math.max(1_000, d.at - Date.now());
const outOfTime = (d: Deadline): boolean => d.at - Date.now() < 5_000;
/** The SDK's request options for one call: the time that is left, and few retries inside it. */
const within = (d: Deadline) => ({ timeout: left(d), maxRetries: MODEL_RETRIES, signal: AbortSignal.timeout(left(d)) });

export type AskPage = (system: string, content: string, deadline?: Deadline) => Promise<string | undefined>;
const askModel: AskPage = async (system, content, d = deadline()) => {
  const response = await retrying(() => getClient().messages.stream({
    model: WORKING_MODEL,
    max_tokens: 32_000,
    system,
    output_config: { format: zodOutputFormat(ReadSchema), effort: "low" },
    messages: [{ role: "user", content }],
  }, within(d)).finalMessage(), outOfTime(d) ? [] : [2_000, 5_000]);
  return response.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text;
};

export interface PageHint {
  title: string;
  brand?: string;
  modelCode?: string;
  /** The colour or colours ordered, as the order form writes them: the pictures must be of these. */
  colours?: string[];
}

const describeHint = (hint: PageHint): string => {
  const colours = (hint.colours ?? []).map((c) => c.trim()).filter(Boolean);
  return [
    `Product ordered: ${hint.title}`,
    hint.brand ? `Brand: ${hint.brand}` : "",
    hint.modelCode ? `Model code: ${hint.modelCode}` : "",
    colours.length === 1 ? `Colour ordered: ${colours[0]}` : colours.length > 1 ? `Colours ordered: ${colours.join(", ")}` : "",
  ].filter(Boolean).join("\n");
};

/** What the page declares about itself, with no model reading it: for when there is no API key, or it failed. */
export function basicDetails(d: Distilled, note = ""): PageDetails {
  const description = d.structured.description || d.metaDescription;
  const images = (d.structured.images.length > 0 ? d.structured.images : d.images.slice(0, 1).map((c) => c.url)).slice(0, 10);
  return {
    description,
    features: [],
    images,
    pageTitle: d.structured.name || d.title,
    confident: Boolean(d.structured.name),
    sourceUrl: d.url,
    via: "basic",
    note: note || (description ? "Took the description and picture the page declares; the details list needs the API key." : "The page declares no description."),
  };
}

export async function extractFromPage(d: Distilled, hint: PageHint, ask: AskPage = askModel, by: Deadline = deadline()): Promise<PageDetails> {
  const content = [
    describeHint(hint),
    "",
    `Page: ${d.url}`,
    `Title: ${d.title}`,
    d.metaDescription ? `Meta description: ${d.metaDescription}` : "",
    d.structured.name ? `Declared as a product: ${d.structured.name}${d.structured.brand ? ` by ${d.structured.brand}` : ""}` : "",
    d.structured.description ? `Declared description: ${d.structured.description}` : "",
    "",
    "Visible text:",
    d.text || "(the page has no text in it)",
    "",
    "Pictures:",
    ...d.images.map((c, i) => `${i + 1}. ${c.url}${c.alt ? `  — ${c.alt}` : ""}`),
  ].filter((l) => l !== "").join("\n");

  const text = await ask(SYSTEM(), content, by);
  if (!text) return basicDetails(d, "The page could not be read by the model, so only what it declares about itself was taken.");
  // What the model is asked for has every field; what it sends back is taken even when a field is missing.
  const parsed = ReadSchema.extend({ pictureColour: z.string().optional() }).safeParse(JSON.parse(text));
  if (!parsed.success) return basicDetails(d, "The model's reading of the page could not be used, so only what it declares about itself was taken.");
  const r = parsed.data;
  // Only pictures the page had, once each, in the order chosen.
  const images: string[] = [];
  for (const n of r.imageNumbers) {
    const c = d.images[Math.round(n) - 1];
    if (c && !images.includes(c.url)) images.push(c.url);
  }
  // The model chose none, on a page that is this product: the pictures the page itself declares as
  // the product's are taken rather than none (asked 2026-10-22, pictures fetched by hand again).
  if (images.length === 0 && r.confident) {
    for (const u of d.structured.images) if (!images.includes(u)) images.push(u);
    if (images.length === 0) for (const c of d.images.filter((c) => c.alt === "declared by the page")) if (!images.includes(c.url)) images.push(c.url);
  }
  return {
    description: r.description.trim(),
    features: r.features.map((f) => f.replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 30),
    // More when a colour was ordered: they are looked at for the colour next and cut to 16 after.
    images: images.slice(0, (hint.colours ?? []).some((c) => c.trim()) ? 30 : 16),
    pageTitle: r.pageTitle.trim() || d.structured.name || d.title,
    confident: r.confident,
    sourceUrl: d.url,
    via: "ai",
    pictureColour: (r.pictureColour ?? "").trim(),
    note: r.note.trim(),
  };
}

/**
 * The page read through the model's own web fetch, for a page this server cannot get.
 *
 * Plenty of brands' sites turn away a request from a hosting provider (403) or only build their
 * page in a browser. The API's fetch tool visits from Anthropic's side, which some of them let
 * through. It returns the page's words and not its picture list, so what comes back is the
 * description and the details; the pictures have to be added in the grid.
 */
const FETCH_SYSTEM = () => `You read one product's web page for ${retailer()} who is building a Shopify listing. Fetch the page you are given and report what it says about the product.

Quote the manufacturer's wording; do not paraphrase it and do not write marketing copy of your own. The details section is often headed "Details", "Specs", "Technical specifications", "Features" or "Product information": report its lines exactly as written, keeping each label with its value. Say plainly if the page could not be fetched, if it is not for this product, or if it is a different model year.

Then the pictures, which matter as much as the words: end with a line "Pictures:" and under it every picture of this product the page carries — its gallery, in the page's order, each colour's too — one full https address per line, the largest version the page offers. Not logos, icons, banners, size charts or other products. If the page's own text gives no picture addresses and a product data address is given, fetch that as well: its "images" (or "media") list is the product's pictures, in order. Never make an address up.

${UNTRUSTED_NOTE}`;

const FetchedSchema = ReadSchema.omit({ imageNumbers: true });

/** A Shopify store's own data for the product, which lists every picture: "<store>/products/<handle>.json". */
function dataAddress(link: string): string {
  const at = shopifyProductAddress(link);
  return at ? `${at.origin}${at.prefix}/products/${at.handle}.json` : "";
}

export async function readViaModelFetch(link: string, hint: PageHint, by: Deadline = deadline()): Promise<PageDetails | null> {
  if (!aiAvailable() || outOfTime(by)) return null;
  const research = await retrying(() => getClient().messages.stream({
    model: WORKING_MODEL,
    max_tokens: 32_000,
    system: FETCH_SYSTEM(),
    thinking: { type: "adaptive" },
    output_config: { effort: "low" },
    tools: [{ type: "web_fetch_20260209", name: "web_fetch", max_uses: 3 }],
    messages: [{ role: "user", content: `${describeHint(hint)}\n\nThe product's page: ${link}${dataAddress(link) ? `\nThe product's data, if the page is a Shopify store's (its pictures are listed there): ${dataAddress(link)}` : ""}` }],
  }, within(by)).finalMessage(), []);
  const notes = research.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("\n").trim();
  if (!notes || outOfTime(by)) return null;
  const shaped = await retrying(() => getClient().messages.stream({
    model: LIGHT_MODEL,
    max_tokens: 32_000,
    system: "Turn the notes into fields. Copy what the notes establish and leave everything else empty — never fill a gap with something plausible. Keep the manufacturer's wording.",
    output_config: { format: zodOutputFormat(FetchedSchema), effort: "low" },
    messages: [{ role: "user", content: `${describeHint(hint)}\n\nNotes on the page ${link}:\n${notes}` }],
  }, within(by)).finalMessage(), []);
  const text = shaped.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text;
  if (!text) return null;
  const parsed = FetchedSchema.safeParse(JSON.parse(text));
  if (!parsed.success || (!parsed.data.description.trim() && parsed.data.features.length === 0)) return null;
  const r = parsed.data;
  // Whatever picture addresses the fetched page showed: usually none, since the fetch returns the
  // page's words, but a page that lists them in its text gives the pictures too.
  const listed = notes.split(/\bPictures:\s*/i).slice(1).join("\n");
  const pictures = [...new Set((listed.match(/https?:\/\/[^\s)"'<>\]]+\.(?:jpe?g|png|webp)(?:\?[^\s)"'<>\]]*)?/gi) ?? [])
    .map((u) => fullSizePicture(u.replace(/[.,;]+$/, "")))
    .filter((u) => !NOT_A_PRODUCT_PICTURE.test(u)))].slice(0, 16);
  return {
    description: r.description.trim(),
    features: r.features.map((f) => f.replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 30),
    images: pictures,
    pageTitle: r.pageTitle.trim(),
    confident: r.confident,
    sourceUrl: link,
    via: "ai",
    note: pictures.length > 0
      ? "The site would not show its page to this server, so it was read through the API instead."
      : "The site would not show its page to this server, so it was read through the API instead; that gave the description and details, but the page showed no picture addresses — add the pictures in the grid, or try the brand's other site for this product.",
  };
}

/** Fetch a product's page and read it. Throws PageError, with something fit to show, when it cannot. */
export async function readProductPage(link: string, hint: PageHint, deps: { fetcher?: typeof fetch; ask?: AskPage; viaModel?: typeof readViaModelFetch; budgetMs?: number } = {}): Promise<PageDetails> {
  const viaModel = deps.viaModel ?? readViaModelFetch;
  const by = deadline(deps.budgetMs);
  // A page this server cannot get is tried once more through the API's own fetch, if there is one.
  const fallback = async (why: PageError): Promise<PageDetails> => {
    if (/not a public website|does not exist|not a web page|not a web address/i.test(why.message)) throw why;
    if (!aiAvailable() && !deps.viaModel) throw why;
    const found = await viaModel(link, hint, by).catch(() => null);
    if (found) return found;
    throw why;
  };
  // A product in a Shopify store is read as the store's data: the same words, and the pictures
  // tied to the colour ordered rather than guessed at. Any other link, or a store that will not
  // give its data, is read as a page.
  const store = await fetchShopifyProduct(link, deps.fetcher).catch(() => null);
  if (store) {
    const d = distillPage(storeAsHtml(store.product), link);
    // The store's data is the description and the pictures. What the theme writes onto the page
    // itself — Burton's tech specs, a size chart — is not in it, so the page is read as well
    // where the site lets this server have it, and its lines put after the store's. Burton does
    // not let it: see below.
    const page = await fetchHtml(link, deps.fetcher).then((f) => distillPage(f.html, f.url)).catch(() => null);
    if (page) {
      const have = new Set(d.text.split("\n"));
      const more = page.text.split("\n").filter((l) => !have.has(l));
      if (more.length > 0) d.text = `${d.text}\n\n## From the page\n${more.join("\n")}`.slice(0, MAX_TEXT);
      if (!d.metaDescription) d.metaDescription = page.metaDescription;
    }
    const { pictures, matched } = storePictures(store.product, hint.colours ?? []);
    d.images = pictures.slice(0, MAX_IMAGES);
    d.structured = { name: store.product.title, description: d.structured.description, brand: store.product.vendor, images: pictures.slice(0, 3).map((c) => c.url) };
    const withColour = (out: PageDetails): PageDetails => (matched ? { ...out, pictureColour: matched } : out);
    if (!aiAvailable() && !deps.ask) return withColour(basicDetails(d));
    try {
      const read = withColour(await extractFromPage(d, hint, deps.ask, by));
      // A store's pictures are the product's own, already sorted to the colour asked for: never none.
      const out = read.images.length > 0 ? read : { ...read, images: pictures.slice(0, 16).map((c) => c.url) };
      // No details in the store's data, and the page refused this server: the page is fetched
      // through the API, which the site may let in, for its details alone. The store's
      // description and its colour-matched pictures stay.
      if (out.features.length === 0 && !page && (aiAvailable() || deps.viaModel) && !outOfTime(by)) {
        const fetched = await viaModel(link, hint, by).catch(() => null);
        if (fetched && fetched.features.length > 0) {
          return {
            ...out,
            features: fetched.features,
            description: out.description || fetched.description,
            note: [out.note, "The site would not show its page to this server, so the details were read through the API."].filter(Boolean).join(" "),
          };
        }
      }
      return out;
    } catch (err) {
      const slow = outOfTime(by) || (err instanceof Error && /timeout|abort/i.test(err.name + err.message));
      return withColour(basicDetails(d, slow
        ? "The model took too long over the page, so only what the store declares about the product was taken. Read the pages again to try it once more."
        : "The model could not read the page just now, so only what the store declares about the product was taken."));
    }
  }
  let fetched: { html: string; url: string };
  try {
    fetched = await fetchHtml(link, deps.fetcher);
  } catch (err) {
    if (err instanceof PageError) return fallback(err);
    throw err;
  }
  const d = distillPage(fetched.html, fetched.url);
  // A page that only builds itself in the browser comes back as an empty shell.
  if (d.text.replace(/\s+/g, " ").length < 200 && !d.structured.name && !d.metaDescription) {
    return fallback(new PageError("The page has almost nothing in it until a browser runs it, so it cannot be read this way. Try the brand's own product page, or paste the description in by hand."));
  }
  if (!aiAvailable() && !deps.ask) return basicDetails(d);
  try {
    return await extractFromPage(d, hint, deps.ask, by);
  } catch (err) {
    const slow = outOfTime(by) || (err instanceof Error && /timeout|abort/i.test(err.name + err.message));
    return basicDetails(d, slow
      ? "The model took too long over the page, so only what the page declares about itself was taken. Read the pages again to try it once more."
      : "The model could not read the page just now, so only what the page declares about itself was taken.");
  }
}
