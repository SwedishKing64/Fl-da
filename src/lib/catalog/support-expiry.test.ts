import { describe, expect, it } from "vitest";
import { expiredSupportRows, SUPPORT_KEEP_DAYS } from "./support-expiry";
import type { SupportBackupRow } from "./support-box";

const row = (at: string): SupportBackupRow => ({ at, shop: "s", email: "", note: "", version: "", install: "", key: "k", bytes: 1, name: "b.db", pathname: "support/x", url: "", access: "private" });

describe("which support backups have expired", () => {
  const now = new Date("2026-12-22T10:00:00Z");
  it("keeps thirty days and lets the older ones go", () => {
    const fresh = row("2026-12-01T10:00:00Z");
    const edge = row(new Date(now.getTime() - SUPPORT_KEEP_DAYS * 86_400_000 + 60_000).toISOString());
    const old = row("2026-11-01T10:00:00Z");
    expect(expiredSupportRows([fresh, edge, old], now)).toEqual([old]);
  });
  it("keeps a row whose date cannot be read", () => {
    expect(expiredSupportRows([row("not a date"), row("")], now)).toEqual([]);
  });
});
