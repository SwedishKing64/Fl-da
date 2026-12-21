import { describe, expect, it } from "vitest";
import {
  allocateFreight,
  exGstCostHome,
  priceVariant,
  summariseBatch,
} from "./pricing";
import { parseMoney, roundCents } from "./money";

const settings = { gstRate: 0.1, pricesIncludeGst: true, minMarginPct: 20 };


describe("GST back-out", () => {
  it("treats GST-inclusive AUD cost as an input tax credit (ex-GST cost)", () => {
    expect(roundCents(exGstCostHome(110, "INCLUSIVE", 1, 0.1))).toBe(100);
    expect(exGstCostHome(100, "EXCLUSIVE", 1, 0.1)).toBe(100);
    expect(exGstCostHome(100, "NONE", 1, 0.1)).toBe(100);
  });

  it("converts foreign currency before any markup", () => {
    expect(roundCents(exGstCostHome(100, "NONE", 1.52, 0.1))).toBe(152);
  });

  it("profit is ex-GST revenue minus landed cost, not retail minus cost", () => {
    // Landed $300, 40% margin => ex-GST sell 500, retail 550 inc GST.
    const r = priceVariant(
      { costPrice: 300, gstTreatment: "EXCLUSIVE", fxRateToHome: 1, freightPerUnitHome: 0, quantity: 1, retailOverride: 550 },
      settings,
    );
    expect(r.landedCostHome).toBe(300);
    expect(r.retailPrice).toBe(550);
    expect(r.exGstRevenue).toBe(500);
    expect(r.gstComponent).toBe(50);
    expect(r.profitPerUnit).toBe(200); // NOT 250
    expect(r.marginPct).toBe(40);
    expect(r.markupPct).toBe(66.7);
    expect(r.lowMargin).toBe(false);
  });

  it("supports GST-exclusive storefront pricing", () => {
    const r = priceVariant(
      { costPrice: 300, gstTreatment: "EXCLUSIVE", fxRateToHome: 1, freightPerUnitHome: 0, quantity: 1, retailOverride: 500 },
      { ...settings, pricesIncludeGst: false },
    );
    expect(r.retailPrice).toBe(500);
    expect(r.exGstRevenue).toBe(500);
    expect(r.gstComponent).toBe(50);
    expect(r.profitPerUnit).toBe(200);
    expect(r.lineRevenueIncGst).toBe(550);
  });
});

describe("override, freight, warnings", () => {
  it("recalculates profit from the retail price it is given", () => {
    const r = priceVariant(
      { costPrice: 300, gstTreatment: "EXCLUSIVE", fxRateToHome: 1, freightPerUnitHome: 0, quantity: 1, retailOverride: 399 },
      settings,
    );
    expect(r.retailPrice).toBe(399);
    expect(r.exGstRevenue).toBe(362.73);
    expect(r.profitPerUnit).toBe(62.73);
    expect(r.marginPct).toBe(17.3);
    expect(r.lowMargin).toBe(true);
    expect(r.negativeProfit).toBe(false);
  });

  it("flags negative profit when the retail is below landed cost", () => {
    const r = priceVariant(
      { costPrice: 300, gstTreatment: "EXCLUSIVE", fxRateToHome: 1, freightPerUnitHome: 0, quantity: 1, retailOverride: 200 },
      settings,
    );
    expect(r.profitPerUnit).toBe(-118.18);
    expect(r.negativeProfit).toBe(true);
  });

  it("adds freight into landed cost", () => {
    const r = priceVariant(
      { costPrice: 100, gstTreatment: "NONE", fxRateToHome: 1.5, freightPerUnitHome: 10, quantity: 1, retailOverride: 293.33 },
      settings,
    );
    expect(r.landedCostHome).toBe(160);
    expect(r.retailPrice).toBe(293.33);
    expect(r.exGstRevenue).toBe(266.66);
    expect(r.profitPerUnit).toBe(106.66);
  });

  it("allocates freight per unit or by value", () => {
    const lines = [
      { id: "a", quantity: 2, exGstCostHome: 100 },
      { id: "b", quantity: 2, exGstCostHome: 300 },
    ];
    expect(allocateFreight(40, "PER_UNIT", lines)).toEqual({ a: 10, b: 10 });
    expect(allocateFreight(40, "BY_VALUE", lines)).toEqual({ a: 5, b: 15 });
    expect(allocateFreight(0, "BY_VALUE", lines)).toEqual({ a: 0, b: 0 });
  });

  it("puts the cents rounding left over back on, so the freight allocated is the freight paid", () => {
    const lines = [
      { id: "a", quantity: 1, exGstCostHome: 100 },
      { id: "b", quantity: 2, exGstCostHome: 100 },
    ];
    // 1.00 over three units is 0.33 each, 0.99 in all; the cent left goes on the single unit.
    const split = allocateFreight(1, "PER_UNIT", lines);
    expect(split).toEqual({ a: 0.34, b: 0.33 });
    expect(roundCents(split.a * 1 + split.b * 2)).toBe(1);
    // By value: 10.00 across 3 + 3 units of equal value is 1.67 each, 10.02 in all; two cents too
    // many, and no line can give back less than three, so it stays as it is rather than go wrong.
    const even = allocateFreight(10, "BY_VALUE", [{ id: "a", quantity: 3, exGstCostHome: 50 }, { id: "b", quantity: 3, exGstCostHome: 50 }]);
    expect(even).toEqual({ a: 1.67, b: 1.67 });
  });
});

describe("batch summary", () => {
  it("sums GST-inclusive revenue, GST, landed cost and true net profit", () => {
    const a = priceVariant({ costPrice: 300, gstTreatment: "EXCLUSIVE", fxRateToHome: 1, freightPerUnitHome: 0, quantity: 2, retailOverride: 550 }, settings);
    const b = priceVariant({ costPrice: 20, gstTreatment: "EXCLUSIVE", fxRateToHome: 1, freightPerUnitHome: 0, quantity: 3, retailOverride: 44.99 }, settings);
    const s = summariseBatch([
      { quantity: 2, result: a },
      { quantity: 3, result: b },
    ]);
    expect(s.units).toBe(5);
    expect(s.variants).toBe(2);
    expect(s.totalRetailIncGst).toBe(550 * 2 + 44.99 * 3); // 1234.97
    expect(s.totalGst).toBe(roundCents(50 * 2 + 4.09 * 3));
    expect(s.totalLandedCost).toBe(660);
    expect(s.totalExGstRevenue).toBe(roundCents(500 * 2 + 40.9 * 3));
    expect(s.totalNetProfit).toBe(roundCents(1122.7 - 660));
    expect(s.averageMarginPct).toBe(41.2);
  });
});

describe("money parsing", () => {
  it("handles currency symbols, separators and EU formats", () => {
    expect(parseMoney("$1,234.50")).toBe(1234.5);
    expect(parseMoney("AUD 99.00")).toBe(99);
    expect(parseMoney("1.234,50")).toBe(1234.5);
    expect(parseMoney("(12.00)")).toBe(-12);
    expect(parseMoney("")).toBeNull();
    expect(parseMoney("n/a")).toBeNull();
    expect(parseMoney(12)).toBe(12);
  });
});

describe("the strikethrough price", () => {
  const settings = { gstRate: 0.1, pricesIncludeGst: true, minMarginPct: 25 };
  const rule = { id: "r", name: "40%", scope: "DEFAULT" as const, matchValue: "", mode: "MARGIN" as const, percent: 40, roundTo: "0.99", priority: 0, active: true };
  const base = { costPrice: 500, gstTreatment: "EXCLUSIVE" as const, fxRateToHome: 1, freightPerUnitHome: 0, quantity: 1, rule };

  it("writes the recommended retail into compare-at when the product is discounted", () => {
    // What every one of the 1657 variant rows in the shop's exports that carries a compare-at does:
    // compare above price, never equal, never below.
    const r = priceVariant({ ...base, retailOverride: 999.95, discountPct: 30 }, settings);
    expect(r.retailPrice).toBeCloseTo(699.97, 2);
    expect(r.compareAtPrice).toBeCloseTo(999.95, 2);
    expect(r.compareAtPrice!).toBeGreaterThan(r.retailPrice);
  });

  it("leaves compare-at empty when nothing is marked down", () => {
    expect(priceVariant({ ...base, retailOverride: 999.95, discountPct: null }, settings).compareAtPrice).toBeNull();
    expect(priceVariant({ ...base, retailOverride: 999.95, discountPct: 0 }, settings).compareAtPrice).toBeNull();
  });

  it("has nothing to mark down when the invoice carried no recommended retail", () => {
    // There is no priced-up figure to discount from, because nothing prices anything up.
    const cut = priceVariant({ ...base, retailOverride: null, discountPct: 20 }, settings);
    expect(cut.retailPrice).toBe(0);
    expect(cut.compareAtPrice).toBeNull();
    expect(cut.missingRetail).toBe(true);
  });

  it("prices the profit off what the shop actually takes, not the compare-at", () => {
    const r = priceVariant({ ...base, retailOverride: 1000, discountPct: 50 }, settings);
    expect(r.retailPrice).toBeCloseTo(500, 2);
    expect(r.exGstRevenue).toBeCloseTo(454.55, 1);
    expect(r.profitPerUnit).toBeCloseTo(-45.45, 1); // cost 500 ex-GST against 454.55 taken
  });
});


describe("the price is the supplier's recommended retail", () => {
  const settings = { gstRate: 0.1, pricesIncludeGst: true, minMarginPct: 25 };
  const base = { costPrice: 500, gstTreatment: "EXCLUSIVE" as const, fxRateToHome: 1, freightPerUnitHome: 0, quantity: 1 };

  it("uses the recommended retail whatever margin it leaves", () => {
    // A thin one and a fat one. Neither is improved on: the shop quoted it, so it is the price.
    expect(priceVariant({ ...base, retailOverride: 505 }, settings).retailPrice).toBe(505);
    expect(priceVariant({ ...base, retailOverride: 2500 }, settings).retailPrice).toBe(2500);
  });

  it("reports the margin without touching the price", () => {
    const thin = priceVariant({ ...base, retailOverride: 505 }, settings);
    expect(thin.retailPrice).toBe(505);
    expect(thin.lowMargin).toBe(true); // said out loud, and left alone
    expect(thin.marginPct).toBeLessThan(25);
  });

  it("gives no price at all when no recommended retail is known", () => {
    const none = priceVariant({ ...base, retailOverride: null }, settings);
    expect(none.retailPrice).toBe(0);
    expect(none.missingRetail).toBe(true);
    // Which the validator blocks the export on, rather than shipping an invented number.
    expect(none.ruleName).toBeNull();
  });

  it("treats a zero recommended retail as no price, not a free product", () => {
    expect(priceVariant({ ...base, retailOverride: 0 }, settings).missingRetail).toBe(true);
  });
});
