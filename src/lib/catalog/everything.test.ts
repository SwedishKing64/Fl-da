import { describe, expect, it } from "vitest";
import { dayOf, everythingFilename, readme, safeSegment, zipPath } from "./everything";

describe("safeSegment", () => {
  it("keeps an ordinary name", () => {
    expect(safeSegment("Burton order 12 Oct.pdf")).toBe("Burton order 12 Oct.pdf");
  });
  it("takes out what a zip or a desktop cannot hold", () => {
    expect(safeSegment("../../etc/passwd")).toBe("-..-etc-passwd"); // no separator is left, so nothing climbs
    expect(safeSegment('a:b*c?d"e<f>g|h\\i/j')).toBe("a-b-c-d-e-f-g-h-i-j");
    expect(safeSegment("tab\there\u0000")).toBe("tabhere");
  });
  it("falls back when nothing is left", () => {
    expect(safeSegment("   ")).toBe("file");
    expect(safeSegment("...", "batch")).toBe("batch");
  });
  it("cuts a very long name", () => {
    expect(safeSegment("x".repeat(200)).length).toBe(80);
  });
});

describe("zipPath", () => {
  it("dates the folder and cleans both names", () => {
    const when = new Date(2026, 11, 22, 9, 30);
    expect(zipPath("invoices", when, "Burton / winter", "order.pdf")).toBe("invoices/2026-12-22 Burton - winter/order.pdf");
  });
  it("never lets a filename climb out", () => {
    expect(zipPath("exports", new Date(2026, 0, 5), "b", "../x.csv")).toBe("exports/2026-01-05 b/-x.csv");
  });
});

describe("everythingFilename and dayOf", () => {
  it("names the zip after the shop and the day", () => {
    expect(everythingFilename("Alp Sport", new Date(2026, 11, 22))).toBe("snaben-everything-alp-sport-2026-12-22.zip");
    expect(dayOf(new Date(2026, 0, 5))).toBe("2026-01-05");
  });
});

describe("readme", () => {
  it("says what is there and what could not be read", () => {
    const text = readme({ shop: "Alp Sport", when: new Date(2026, 11, 22), database: true, files: 12, missing: ["invoices/2026-01-05 b/x.pdf"] });
    expect(text).toContain("database/floda.db");
    expect(text).toContain("12 files in all");
    expect(text).toContain("could not be read");
    expect(text).toContain("invoices/2026-01-05 b/x.pdf");
  });
  it("explains a copy without a database file", () => {
    const text = readme({ shop: "", when: new Date(), database: false, files: 1, missing: [] });
    expect(text).toContain("Not included");
    expect(text).toContain("1 file in all");
    expect(text).not.toContain("could not be read");
  });
});
