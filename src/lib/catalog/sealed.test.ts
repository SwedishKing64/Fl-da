import { afterEach, describe, expect, it } from "vitest";
import { canSeal, isSealed, newSecretKey, open, seal } from "./sealed";

const KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

describe("secrets at rest", () => {
  afterEach(() => { delete process.env.SNABEN_SECRET_KEY; });

  it("seals and opens under the host's key", () => {
    process.env.SNABEN_SECRET_KEY = KEY;
    const sealed = seal("shpat_secret");
    expect(canSeal()).toBe(true);
    expect(isSealed(sealed)).toBe(true);
    expect(sealed).not.toContain("shpat");
    expect(open(sealed)).toBe("shpat_secret");
    // A fresh nonce every time, so two rows with the same token do not look the same.
    expect(seal("shpat_secret")).not.toBe(sealed);
  });

  it("leaves old plain rows readable and writes plain when there is no key", () => {
    expect(open("shpat_plain")).toBe("shpat_plain");
    expect(seal("shpat_plain")).toBe("shpat_plain");
    expect(canSeal()).toBe(false);
  });

  it("opens as empty under the wrong key or a damaged seal, never as the wrong text", () => {
    process.env.SNABEN_SECRET_KEY = KEY;
    const sealed = seal("shpat_secret");
    process.env.SNABEN_SECRET_KEY = newSecretKey();
    expect(open(sealed)).toBe("");
    process.env.SNABEN_SECRET_KEY = KEY;
    expect(open(sealed.slice(0, -4) + "AAAA")).toBe("");
    expect(open("enc:v1:broken")).toBe("");
  });

  it("takes a passphrase as well as a 32-byte key", () => {
    process.env.SNABEN_SECRET_KEY = "a sentence the vendor typed";
    expect(open(seal("x"))).toBe("x");
    process.env.SNABEN_SECRET_KEY = Buffer.alloc(32, 7).toString("base64");
    expect(open(seal("y"))).toBe("y");
  });
});
