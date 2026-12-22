/**
 * Everything the shop has taught Snaben, gathered as one rules file: the house conventions, the
 * tag, pricing and template rules, what the export and the website taught, the writer's
 * settings, the package parts, the voice, the recipes, the shelves and the seasons. Teach Snaben
 * downloads it, support sends one back, and the everything-zip carries it. See rules-file.ts for
 * the shape and rules-file's cleaner for the way in.
 */
import { prisma } from "./db";
import { getSettings } from "./settings";
import { RULES_FILE_KIND, RULES_FILE_VERSION, type RulesFile } from "./rules-file";
import { getHouseConventions, getLearnedVocabulary, getWebsiteCategories, shopName, getVoice, getRecipes, getShelves, getSeasons } from "./shop-profile";
import { getBindingList } from "./trades/snow/binding-store";

export async function buildRulesFile(opts: { withLearned: boolean } = { withLearned: true }): Promise<RulesFile> {
  const [house, learned, website, settings, tagRules, pricingRules, templates, bindings, voice, recipes, shelves, seasons] = await Promise.all([
    getHouseConventions(), opts.withLearned ? getLearnedVocabulary() : Promise.resolve(undefined), opts.withLearned ? getWebsiteCategories() : Promise.resolve(undefined), getSettings(),
    prisma.tagRule.findMany({ orderBy: { priority: "desc" } }),
    prisma.pricingRule.findMany({ orderBy: { priority: "desc" } }),
    prisma.productTemplate.findMany({ orderBy: { priority: "asc" } }),
    getBindingList().catch(() => null),
    getVoice(),
    getRecipes(),
    getShelves(),
    getSeasons(),
  ]);
  return {
    kind: RULES_FILE_KIND,
    version: RULES_FILE_VERSION,
    shop: shopName(),
    exportedAt: new Date().toISOString(),
    house,
    tagRules: tagRules.map(({ name, matchField, pattern, addTags, addCollections, setProductType, setMetafields, priority, active }) => ({ name, matchField, pattern, addTags, addCollections, setProductType, setMetafields, priority, active })),
    pricingRules: pricingRules.map(({ name, scope, matchValue, mode, percent, roundTo, priority, active }) => ({ name, scope, matchValue, mode, percent, roundTo, priority, active })),
    templates: templates.map(({ name, scope, matchValue, matchProductType, notes, sourceFileName, productCount, setProductType, addTags, addCollections, optionNames, setMetafields, priority, active }) => ({ name, scope, matchValue, matchProductType, notes, sourceFileName, productCount, setProductType, addTags, addCollections, optionNames, setMetafields, priority, active })),
    ...(opts.withLearned ? { learned, website } : {}),
    settings: { seoTone: settings.seoTone, seoTitlePattern: settings.seoTitlePattern, houseRules: settings.houseRules, defaultRoundTo: settings.defaultRoundTo, minMarginPct: settings.minMarginPct, packages: settings.packages, newProductStatus: settings.newProductStatus, agentMay: settings.agentMay },
    packageParts: bindings?.entries ?? [],
    voice,
    recipes,
    checks: settings.checks,
    shelves,
    seasons,
  };
}
