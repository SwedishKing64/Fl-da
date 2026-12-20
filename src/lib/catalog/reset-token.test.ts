import { describe, expect, it } from "vitest";
import { hashResetToken, looksLikeResetToken, newResetToken, resetLink } from "./reset-token";

describe("reset tokens", () => {
  it("are fresh each time, URL-safe, and recognised by shape", () => {
    const a = newResetToken(), b = newResetToken();
    expect(a).not.toBe(b);
    expect(looksLikeResetToken(a)).toBe(true);
    expect(looksLikeResetToken("short")).toBe(false);
    expect(looksLikeResetToken(a + "/")).toBe(false);
  });
  it("hash the same way every time and never store the token itself", () => {
    const t = newResetToken();
    expect(hashResetToken(t)).toBe(hashResetToken(` ${t} `));
    expect(hashResetToken(t)).not.toContain(t);
    expect(hashResetToken(t)).toHaveLength(64);
  });
  it("make a link on the site that was asked from", () => {
    expect(resetLink("https://fl-da.vercel.app/", "ab_c")).toBe("https://fl-da.vercel.app/account/reset?token=ab_c");
  });
});
