import { describe, expect, it } from "vitest";
import { describeAction } from "./plain-actions";

describe("describeAction", () => {
  it("says a known action in words, with its one useful detail", () => {
    expect(describeAction("batch.built", { products: 5, totalMs: 163 })).toBe("5 products built");
    expect(describeAction("batch.pages_found", { attempted: 5, found: 0 })).toBe("Looked for 5 products' pages, found 0");
    expect(describeAction("batch.created", { name: "x", sample: true })).toBe("Started from the sample invoice");
    expect(describeAction("batch.pushed", { created: 3, updated: 1 })).toBe("Sent to the store: 3 new, 1 updated");
  });
  it("never shows a code", () => {
    expect(describeAction("shops.rename")).toBe("Shops: rename");
    expect(describeAction("batch.mapped", {})).toBe("Columns matched up");
  });
});
