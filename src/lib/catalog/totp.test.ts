import { describe, expect, it } from "vitest";
import { base32Decode, base32Encode, newTotpSecret, otpauthUri, spacedSecret, stepOf, totpCode, verifyTotp } from "./totp";

// RFC 6238's test secret, "12345678901234567890", as base32.
const RFC_SECRET = base32Encode(Buffer.from("12345678901234567890", "ascii"));

describe("base32", () => {
  it("round-trips and matches the RFC's spelling", () => {
    expect(RFC_SECRET).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    expect(base32Decode(RFC_SECRET).toString("ascii")).toBe("12345678901234567890");
    const secret = newTotpSecret();
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    expect(base32Encode(base32Decode(secret))).toBe(secret);
    expect(base32Decode(spacedSecret(secret).toLowerCase())).toEqual(base32Decode(secret));
  });
});

describe("the codes", () => {
  it("match RFC 6238's SHA1 vectors in their last six digits", () => {
    // Time 59 s → 94287082; 1111111109 s → 07081804; 1234567890 s → 89005924.
    expect(totpCode(RFC_SECRET, stepOf(59_000))).toBe("287082");
    expect(totpCode(RFC_SECRET, stepOf(1_111_111_109_000))).toBe("081804");
    expect(totpCode(RFC_SECRET, stepOf(1_234_567_890_000))).toBe("005924");
  });
  it("takes a code from the step before or after, and never the same step twice", () => {
    const now = 1_234_567_890_000;
    const step = stepOf(now);
    expect(verifyTotp(RFC_SECRET, totpCode(RFC_SECRET, step), now)).toBe(step);
    expect(verifyTotp(RFC_SECRET, totpCode(RFC_SECRET, step - 1), now)).toBe(step - 1);
    expect(verifyTotp(RFC_SECRET, totpCode(RFC_SECRET, step + 1), now)).toBe(step + 1);
    expect(verifyTotp(RFC_SECRET, totpCode(RFC_SECRET, step - 2), now)).toBeNull();
    expect(verifyTotp(RFC_SECRET, totpCode(RFC_SECRET, step), now, step)).toBeNull();
    expect(verifyTotp(RFC_SECRET, totpCode(RFC_SECRET, step + 1), now, step)).toBe(step + 1);
  });
  it("refuses anything that is not six digits", () => {
    expect(verifyTotp(RFC_SECRET, "12345", Date.now())).toBeNull();
    expect(verifyTotp(RFC_SECRET, "abcdef", Date.now())).toBeNull();
    expect(verifyTotp(RFC_SECRET, "", Date.now())).toBeNull();
  });
  it("reads a code typed with a space in it", () => {
    const now = 1_234_567_890_000;
    expect(verifyTotp(RFC_SECRET, "005 924", now)).toBe(stepOf(now));
  });
});

describe("the otpauth address", () => {
  it("names the issuer and the account and carries the secret", () => {
    const uri = otpauthUri("Snaben", "dana@example.test", "ABCD");
    expect(uri).toBe("otpauth://totp/Snaben%3Adana%40example.test?secret=ABCD&issuer=Snaben&algorithm=SHA1&digits=6&period=30");
  });
});
