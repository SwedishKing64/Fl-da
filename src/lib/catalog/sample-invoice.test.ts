import { describe, expect, it } from "vitest";
import { parseCsv } from "./csv";
import { SAMPLE_INVOICE, SAMPLE_LINES, SAMPLE_SUPPLIER, sampleInvoiceBuffer } from "./sample-invoice";

describe("the sample invoice", () => {
  const rows = parseCsv(SAMPLE_INVOICE.text);
  const header = rows.find((r) => r[0] === "Brand")!;
  const lines = rows.filter((r) => r[0] === "Fellside" || r[0] === "Harbourline");

  it("is a tidy table: every product line has the header's columns", () => {
    expect(header).toEqual(["Brand", "Code", "Description", "Colour", "Size", "Qty", "Unit cost", "RRP"]);
    for (const r of lines) expect(r).toHaveLength(header.length);
  });

  it("names its made-up supplier and counts its lines", () => {
    expect(SAMPLE_INVOICE.text).toContain(SAMPLE_SUPPLIER);
    expect(SAMPLE_LINES).toBe(lines.length);
    expect(lines.length).toBeGreaterThanOrEqual(10);
  });

  it("adds up: the subtotal is the lines plus freight", () => {
    const sum = lines.reduce((t, r) => t + Number(r[5]) * Number(r[6]), 0) + 45;
    const printed = Number(rows.find((r) => r[0] === "Subtotal")![6]);
    expect(Math.round(sum * 100) / 100).toBe(printed);
  });

  it("has a price above cost on every line, and no codes repeated", () => {
    for (const r of lines) expect(Number(r[7])).toBeGreaterThan(Number(r[6]));
    expect(new Set(lines.map((r) => r[1])).size).toBe(lines.length);
  });

  it("is served as the bytes of the same text", () => {
    expect(sampleInvoiceBuffer().toString("utf8")).toBe(SAMPLE_INVOICE.text);
  });
});
