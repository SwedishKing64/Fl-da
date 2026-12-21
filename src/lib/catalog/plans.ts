/**
 * The plans Snaben is sold on, billed and sized by the fortnight.
 *
 * One place for the landing page, the Clients page and the installed copy to agree on: the price
 * a fortnight, what a fortnight on the plan is meant to hold, and how much reading through Snaben
 * it carries. The invoice and product counts are what a plan is sized for and what the Clients
 * page shows against; nothing stops a shop that goes past them mid-season. The reading allowance
 * is the only hard stop, and it is the vendor's to raise. The Starter plan has no invoice count at
 * all: its allowance is its size, and it is described as the invoices that buys.
 */

/** Every plan starts with this many days free. */
export const TRIAL_DAYS = 14;
/** Reading through Snaben during a trial, in cents, whatever plan was picked: enough to read a season's first invoices, not a season. Paying sets the plan's own allowance. */
export const TRIAL_CAP_CENTS = 2000;
/** What a plan is billed and sized by. */
export const PERIOD = "fortnight";
export const PERIOD_DAYS = 14;

/**
 * What reading one product costs through Snaben, in cents: the invoice line read, the product
 * matched and priced, its page fetched and read for the description and pictures. A rough,
 * deliberately high figure from the relay's rates, so the invoices an allowance is said to buy
 * are fewer than it will really stretch to.
 */
export const READING_CENTS_PER_PRODUCT = 10;
/** The invoice the allowances are described in: this many products on it. */
export const TYPICAL_INVOICE_PRODUCTS = 5;

/** How many typical invoices an allowance buys: $20 at 10c a product and 5 products an invoice is 40. */
export function invoicesFor(readingCapCents: number): number {
  return Math.floor(readingCapCents / (READING_CENTS_PER_PRODUCT * TYPICAL_INVOICE_PRODUCTS));
}

/** The currency every price here is in. The plans are sold from Australia and billed in Australian dollars. */
export const PLAN_CURRENCY = "AUD";
/** One line under a price list, so a shop abroad is not surprised at the card. */
export const CURRENCY_NOTE = "Prices in Australian dollars (AUD), including GST where it applies.";

export type PlanId = "ownkey" | "starter" | "shop" | "unlimited";

export interface Plan {
  id: PlanId;
  name: string;
  /** One period, in dollars. */
  price: number;
  /** How often it is billed and what it is sized by. The own-key plan is the one monthly plan. */
  period: "month" | "fortnight";
  /** Whether reading documents comes through Snaben's relay, capped, or the shop's own Anthropic key. */
  reading: "included" | "own-key";
  /** Invoices a fortnight the plan is sized for; null is no count. */
  invoices: number | null;
  /** Products a fortnight the plan is sized for; null is no count. */
  products: number | null;
  /** Who may use it, in words. */
  people: string;
  /** Reading through Snaben a fortnight, in cents. 0 on a plan that reads with the shop's own key. */
  readingCapCents: number;
  /** One line under the name. */
  blurb: string;
  /** Held at this price for the first retailers on board. */
  founding?: boolean;
}

export const PLANS: readonly Plan[] = [
  { id: "ownkey", name: "Own key", price: 20, period: "month", reading: "own-key", invoices: null, products: null, people: "Everyone on staff", readingCapCents: 0, blurb: "Just the software. Reading is billed by Anthropic to a key of your own, which you paste in once." },
  { id: "starter", name: "Starter", price: 49, period: "fortnight", reading: "included", invoices: null, products: null, people: "One person", readingCapCents: 2000, blurb: "A shop that gets a delivery now and then. No invoice count; sized by its reading." },
  { id: "shop", name: "Shop", price: 149, period: "fortnight", reading: "included", invoices: 10, products: 500, people: "Everyone on staff", readingCapCents: 6000, blurb: "A specialty shop through a full buying season.", founding: true },
  { id: "unlimited", name: "Unlimited", price: 299, period: "fortnight", reading: "included", invoices: null, products: null, people: "Everyone on staff", readingCapCents: 15000, blurb: "A big catalogue, many suppliers, no counting." },
];

/** The plans with reading through Snaben: what the calculator picks between. */
export const INCLUDED_PLANS: readonly Plan[] = PLANS.filter((p) => p.reading === "included");

/** "a month" or "a fortnight", for after a price. */
export function per(p: Plan): string {
  return `a ${p.period}`;
}
/** "/mo" or "/fortnight", for a price tag. */
export function perShort(p: Plan): string {
  return p.period === "month" ? "/mo" : "/fortnight";
}

export const PLAN_IDS = PLANS.map((p) => p.id) as [PlanId, ...PlanId[]];

/** The plan a stored id means. The ids used before there were tiers all meant the Shop plan. */
export function planOf(id: string | null | undefined): Plan {
  return PLANS.find((p) => p.id === id) ?? PLANS.find((p) => p.id === "shop")!;
}

export function isPlanId(id: string): id is PlanId {
  return PLANS.some((p) => p.id === id);
}

/** "$20 of reading a fortnight, about 40 invoices of 5 products"; on the own-key plan, whose key it is. */
export function describeReading(p: Plan): string {
  if (p.reading === "own-key") return "Reading with your own Anthropic key, billed by Anthropic to you";
  return `$${Math.round(p.readingCapCents / 100)} of reading a ${PERIOD}, about ${invoicesFor(p.readingCapCents)} invoices of ${TYPICAL_INVOICE_PRODUCTS} products`;
}

/**
 * "Up to 10 invoices and about 500 products a fortnight"; for a plan with no count, what its
 * reading buys: "No invoice count; $20 of reading a fortnight, about 40 invoices of 5 products".
 */
export function describePlanSize(p: Plan): string {
  if (p.reading === "own-key") return "Unlimited invoices and products; reading with your own key";
  if (p.invoices === null) return p.id === "unlimited" ? "Unlimited invoices and products" : `No invoice count; ${describeReading(p)}`;
  return `Up to ${p.invoices} invoices and about ${p.products} products a ${PERIOD}`;
}

/** Invoices and products built this fortnight. */
export interface PeriodUse {
  invoices: number;
  products: number;
}
/** The old name, for the copies that still send it. */
export type MonthUse = PeriodUse;

/** Past what the plan is sized for, on either count. A plan with no count is never past it. */
export function overPlan(p: Plan, use: PeriodUse): boolean {
  return (p.invoices !== null && use.invoices > p.invoices) || (p.products !== null && use.products > p.products);
}

/** "3 of 10 invoices, 140 of about 500 products this fortnight". */
export function describePeriodUse(p: Plan, use: PeriodUse): string {
  const inv = p.invoices === null ? `${use.invoices} invoice${use.invoices === 1 ? "" : "s"}` : `${use.invoices} of ${p.invoices} invoices`;
  const prod = p.products === null ? `${use.products} products` : `${use.products} of about ${p.products} products`;
  return `${inv}, ${prod} this ${PERIOD}`;
}
/** The old name. */
export const describeMonthUse = describePeriodUse;
