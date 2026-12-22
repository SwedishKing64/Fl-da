/**
 * The plans Snaben is sold on, billed and sized by the month.
 *
 * One place for the landing page, the Clients page and the installed copy to agree on: the price
 * a month, what a month on the plan is meant to hold, and how much reading through Snaben it
 * carries. The invoice and product counts are what a plan is sized for and what the Clients page
 * shows against; nothing stops a shop that goes past them mid-season. The reading allowance is the
 * only hard stop. A shop that reaches it buys a top-up for the rest of the month, moves up a plan,
 * or waits for the first of the next month; the vendor can also raise it by hand.
 *
 * The margin is in the allowance: a plan's reading can never cost more than its allowance, and
 * every price is set so that a month that spends the whole allowance still leaves thirty percent
 * of the price after GST and the card fee (`worstCaseMargin`; a test holds it). The allowance
 * figures are deliberately high, so real reading costs less than the ceiling and real months
 * leave more.
 */

/** Every plan starts with this many days free. */
export const TRIAL_DAYS = 14;
/** Reading through Snaben during a trial, in cents, whatever plan was picked: enough to read a shop's first two or three invoices and decide, not a season. Paying sets the plan's own allowance. */
export const TRIAL_CAP_CENTS = 1000;
/** What a plan is billed and sized by. */
export const PERIOD = "month";

/**
 * More reading for the rest of the month, on any plan with reading included: a one-off charge
 * through Stripe that adds to this month's allowance and lapses with it. Priced at well over its
 * worst-case cost, so a shop at its limit earns rather than costs.
 */
export const TOP_UP = { price: 45, readingCents: 2500 } as const;

/**
 * What reading one product costs through Snaben, in cents: the invoice line read, the product
 * matched and priced, its page fetched and read for the description and pictures. A rough,
 * deliberately high figure from the relay's rates, so the invoices an allowance is said to buy
 * are fewer than it will really stretch to.
 */
export const READING_CENTS_PER_PRODUCT = 10;
/** The invoice the allowances are described in: this many products on it. */
export const TYPICAL_INVOICE_PRODUCTS = 5;

/** How many typical invoices an allowance buys: $25 at 10c a product and 5 products an invoice is 50. */
export function invoicesFor(readingCapCents: number): number {
  return Math.floor(readingCapCents / (READING_CENTS_PER_PRODUCT * TYPICAL_INVOICE_PRODUCTS));
}

/** The currency every price here is in. The plans are sold from Australia and billed in Australian dollars. */
export const PLAN_CURRENCY = "AUD";
/** One line under a price list, so a shop abroad is not surprised at the card. */
export const CURRENCY_NOTE = "Prices in Australian dollars (AUD) a month, including GST where it applies.";

export type PlanId = "ownkey" | "starter" | "shop" | "pro";

export interface Plan {
  id: PlanId;
  name: string;
  /** One month, in dollars. */
  price: number;
  /** Whether reading documents comes through Snaben's relay, capped, or the shop's own Anthropic key. */
  reading: "included" | "own-key";
  /** Invoices a month the plan is sized for; null is no count. */
  invoices: number | null;
  /** Products a month the plan is sized for; null is no count. */
  products: number | null;
  /** Who may use it, in words. */
  people: string;
  /** Reading through Snaben a month, in cents. 0 on a plan that reads with the shop's own key. */
  readingCapCents: number;
  /** One line under the name. */
  blurb: string;
  /** The price the first shops on board pay, held for a year, with a code from Snaben at the checkout. */
  foundingPrice?: number;
}

export const PLANS: readonly Plan[] = [
  { id: "ownkey", name: "Own key", price: 29, reading: "own-key", invoices: null, products: null, people: "Everyone on staff", readingCapCents: 0, blurb: "Just the software. Reading is billed by Anthropic to a key of your own, which you paste in once." },
  { id: "starter", name: "Starter", price: 49, reading: "included", invoices: null, products: null, people: "One person", readingCapCents: 2500, blurb: "A shop that gets a delivery now and then. No invoice count; sized by its reading." },
  { id: "shop", name: "Shop", price: 109, reading: "included", invoices: 20, products: 1000, people: "Everyone on staff", readingCapCents: 6000, blurb: "A specialty shop through a full buying season.", foundingPrice: 95 },
  { id: "pro", name: "Pro", price: 259, reading: "included", invoices: null, products: null, people: "Everyone on staff", readingCapCents: 15000, blurb: "A big catalogue, many suppliers, no counting." },
];

/** The plans with reading through Snaben: what the calculator picks between. */
export const INCLUDED_PLANS: readonly Plan[] = PLANS.filter((p) => p.reading === "included");

/** GST, as the share of a price that includes it: one eleventh. */
export const GST_SHARE = 1 / 11;
/** What the card processor keeps of a domestic charge: a share and a fixed part, in dollars. */
export const CARD_FEE_RATE = 0.0175;
export const CARD_FEE_FIXED = 0.3;
/** The least a month that spends its whole allowance may leave, as a share of the price. */
export const MARGIN_FLOOR = 0.3;

/**
 * What is left of a price, as a share of it, after GST, the card fee and a month that spends the
 * whole reading allowance: the worst a plan can do. Real months spend less and leave more.
 */
export function worstCaseMargin(price: number, readingCapCents: number): number {
  if (price <= 0) return 0;
  const kept = price * (1 - GST_SHARE) - (price * CARD_FEE_RATE + CARD_FEE_FIXED) - readingCapCents / 100;
  return kept / price;
}

/** How many shops the founding price is held for. The code at the checkout stops working after that many. */
export const FOUNDING_SEATS = 10;
/** How long a founding price is held, in months. */
export const FOUNDING_MONTHS = 12;

/** "a month", for after a price. */
export function per(): string {
  return `a ${PERIOD}`;
}
/** "/mo", for a price tag. */
export function perShort(): string {
  return "/mo";
}

export const PLAN_IDS = PLANS.map((p) => p.id) as [PlanId, ...PlanId[]];

/** The ids rows were given before the plans had their present names, and what each means now. */
const OLD_IDS: Record<string, PlanId> = { unlimited: "pro", founding: "shop", standard: "shop", trial: "shop" };

/** The plan a stored id means. An id from before the present plans is mapped; anything else is the Shop plan. */
export function planOf(id: string | null | undefined): Plan {
  const wanted = (id && OLD_IDS[id]) || id;
  return PLANS.find((p) => p.id === wanted) ?? PLANS.find((p) => p.id === "shop")!;
}

export function isPlanId(id: string): id is PlanId {
  return PLANS.some((p) => p.id === id);
}

/** "Reading included, about 50 invoices of 5 products a month"; on the own-key plan, whose key it is. The allowance is never named in dollars on a page: the shop sees invoices, not what reading costs us (2026-12-22). */
export function describeReading(p: Plan): string {
  if (p.reading === "own-key") return "Reading with your own Anthropic key, billed by Anthropic to you";
  return `Reading included, about ${invoicesFor(p.readingCapCents)} invoices of ${TYPICAL_INVOICE_PRODUCTS} products a ${PERIOD}`;
}

/**
 * "Up to 20 invoices and about 1000 products a month"; for a plan with no count, what its
 * reading buys: "No invoice count; reading included, about 50 invoices of 5 products a month".
 */
export function describePlanSize(p: Plan): string {
  if (p.reading === "own-key") return "Unlimited invoices and products; reading with your own key";
  if (p.invoices === null) return `No invoice count; ${describeReading(p).replace(/^Reading/, "reading")}`;
  return `Up to ${p.invoices} invoices and about ${p.products} products a ${PERIOD}`;
}

/** "A $45 top-up adds about 50 more invoices for the rest of the month". */
export function describeTopUp(): string {
  return `A $${TOP_UP.price} top-up adds about ${invoicesFor(TOP_UP.readingCents)} more invoices for the rest of the ${PERIOD}`;
}

/** Invoices and products built this month. */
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

/** "3 of 20 invoices, 140 of about 1000 products this month". */
export function describePeriodUse(p: Plan, use: PeriodUse): string {
  const inv = p.invoices === null ? `${use.invoices} invoice${use.invoices === 1 ? "" : "s"}` : `${use.invoices} of ${p.invoices} invoices`;
  const prod = p.products === null ? `${use.products} products` : `${use.products} of about ${p.products} products`;
  return `${inv}, ${prod} this ${PERIOD}`;
}
/** The old name. */
export const describeMonthUse = describePeriodUse;
