import { prisma, parseJson } from "./db";
import { cleanChecks } from "./checks";
import { cleanNewProductStatus } from "./listing";
import { cleanAgentMay } from "./agent-scope";
import { DEFAULT_SETTINGS, type AppSettings } from "./types";
import { open, seal } from "./sealed";

const KEY = "app";

export async function getSettings(): Promise<AppSettings> {
  const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
  const stored = parseJson<Partial<AppSettings>>(row?.value, {});
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    fxRates: { ...DEFAULT_SETTINGS.fxRates, ...(stored.fxRates ?? {}) },
    // The store's tokens are sealed on disk (sealed.ts); here they are as the app uses them.
    shopify: unsealTokens({ ...DEFAULT_SETTINGS.shopify, ...(stored.shopify ?? {}) }),
    locations: stored.locations ?? [],
    packages: { ...DEFAULT_SETTINGS.packages, ...(stored.packages ?? {}) },
    checks: cleanChecks(stored.checks),
    newProductStatus: cleanNewProductStatus(stored.newProductStatus),
    agentMay: cleanAgentMay(stored.agentMay),
  };
}

export async function saveSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getSettings();
  const next: AppSettings = {
    ...current,
    ...patch,
    fxRates: { ...current.fxRates, ...(patch.fxRates ?? {}) },
    shopify: { ...current.shopify, ...(patch.shopify ?? {}) },
    packages: { ...current.packages, ...(patch.packages ?? {}) },
    // The checks are saved whole, so a rules file or an undo can take one back to its default.
    checks: patch.checks ? cleanChecks(patch.checks) : current.checks,
    newProductStatus: cleanNewProductStatus(patch.newProductStatus ?? current.newProductStatus),
    agentMay: patch.agentMay ? cleanAgentMay(patch.agentMay) : current.agentMay,
  };
  const written = JSON.stringify({ ...next, shopify: sealTokens(next.shopify) });
  await prisma.appSetting.upsert({
    where: { key: KEY },
    create: { key: KEY, value: written },
    update: { value: written },
  });
  return next;
}

type ShopifySettings = AppSettings["shopify"];
const sealTokens = (s: ShopifySettings): ShopifySettings => ({ ...s, accessToken: seal(s.accessToken), ...(s.refreshToken ? { refreshToken: seal(s.refreshToken) } : {}) });
const unsealTokens = (s: ShopifySettings): ShopifySettings => ({ ...s, accessToken: open(s.accessToken), ...(s.refreshToken ? { refreshToken: open(s.refreshToken) } : {}) });
