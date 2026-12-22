import { describe, expect, it } from "vitest";
import { describePeriodUse, describePlanSize, describeReading, describeTopUp, invoicesFor, MARGIN_FLOOR, overPlan, planOf, PLANS, TOP_UP, TRIAL_CAP_CENTS, worstCaseMargin } from "./plans";

describe("the plans", () => {
  it("are four by the month, and the old ids mean what they meant", () => {
    expect(PLANS.map((p) => [p.id, p.price, p.readingCapCents])).toEqual([["ownkey", 29, 0], ["starter", 49, 2500], ["shop", 109, 6000], ["pro", 259, 15000]]);
    expect(planOf("founding").id).toBe("shop");
    expect(planOf("standard").id).toBe("shop");
    expect(planOf("trial").id).toBe("shop");
    expect(planOf("unlimited").id).toBe("pro");
    expect(planOf("starter").id).toBe("starter");
    expect(planOf(undefined).id).toBe("shop");
    expect(planOf("nonsense").id).toBe("shop");
  });
  it("leave at least thirty percent of the price when a month spends its whole allowance, after GST and the card fee", () => {
    // $109 keeps $99.09 after GST, pays $2.21 to the card, and can spend $60 on reading: $36.88 left, 33.8%.
    expect(worstCaseMargin(109, 6000)).toBeCloseTo(0.338, 2);
    for (const p of PLANS) expect(worstCaseMargin(p.price, p.readingCapCents), p.id).toBeGreaterThanOrEqual(MARGIN_FLOOR);
    expect(worstCaseMargin(TOP_UP.price, TOP_UP.readingCents)).toBeGreaterThanOrEqual(MARGIN_FLOOR);
    // The founding price is the one place under the floor, and not far under: a quarter is kept.
    expect(worstCaseMargin(planOf("shop").foundingPrice!, planOf("shop").readingCapCents)).toBeGreaterThanOrEqual(0.25);
    expect(TRIAL_CAP_CENTS).toBeLessThan(planOf("starter").readingCapCents);
    expect(planOf("shop").foundingPrice).toBe(95);
  });
  it("say what a month holds", () => {
    expect(describePlanSize(planOf("ownkey"))).toBe("Unlimited invoices and products; reading with your own key");
    expect(planOf("ownkey")).toMatchObject({ price: 29, reading: "own-key", readingCapCents: 0 });
    expect(describePlanSize(planOf("starter"))).toBe("No invoice count; reading included, about 50 invoices of 5 products a month");
    expect(describePlanSize(planOf("shop"))).toBe("Up to 20 invoices and about 1000 products a month");
    expect(describeReading(planOf("shop"))).toBe("Reading included, about 120 invoices of 5 products a month");
    expect(invoicesFor(2500)).toBe(50);
    expect(describePlanSize(planOf("pro"))).toBe("No invoice count; reading included, about 300 invoices of 5 products a month");
    expect(describeTopUp()).toBe("A $45 top-up adds about 50 more invoices for the rest of the month");
  });

  it("never prices the reading in dollars: a shop sees invoices, not what reading costs (2026-12-22)", () => {
    for (const p of PLANS) {
      expect(describeReading(p)).not.toMatch(/\$\d/);
      expect(describePlanSize(p)).not.toMatch(/\$\d/);
    }
    expect(describeTopUp()).not.toMatch(/of reading/);
  });
  it("know when a month has gone past the plan, and never on a plan with no count", () => {
    expect(overPlan(planOf("starter"), { invoices: 30, products: 400 })).toBe(false);
    expect(overPlan(planOf("shop"), { invoices: 21, products: 40 })).toBe(true);
    expect(overPlan(planOf("shop"), { invoices: 20, products: 1000 })).toBe(false);
    expect(overPlan(planOf("pro"), { invoices: 90, products: 9000 })).toBe(false);
    expect(describePeriodUse(planOf("shop"), { invoices: 3, products: 140 })).toBe("3 of 20 invoices, 140 of about 1000 products this month");
    expect(describePeriodUse(planOf("pro"), { invoices: 1, products: 9 })).toBe("1 invoice, 9 products this month");
  });
});
