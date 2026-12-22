/**
 * A second factor from an authenticator app: time-based one-time codes (RFC 6238 over RFC 4226),
 * six digits, a new one every thirty seconds, HMAC-SHA1 as every authenticator app expects.
 *
 * Pure: the clock and the secret are passed in. The secret is twenty random bytes, shown to the
 * person once as base32 (and as a QR code of the otpauth address) and kept sealed on their row.
 * A code is accepted from the step before, the current one and the one after, so a slow phone
 * clock still works, and never for a step at or before the last one accepted, so a code that
 * was seen is spent.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const TOTP_DIGITS = 6;
export const TOTP_STEP_SECONDS = 30;
/** How many steps either side of now a code may be from. */
export const TOTP_WINDOW = 1;

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(text: string): Buffer {
  const clean = text.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    value = (value << 5) | ALPHABET.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** A fresh secret: twenty random bytes, as base32 for the app. */
export function newTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

/** The secret as a person types it: groups of four, so it can be read off a screen. */
export function spacedSecret(secret: string): string {
  return secret.replace(/(.{4})/g, "$1 ").trim();
}

/** Which thirty-second step a moment falls in. */
export function stepOf(now: Date | number): number {
  return Math.floor((typeof now === "number" ? now : now.getTime()) / 1000 / TOTP_STEP_SECONDS);
}

/** The code for one step. */
export function totpCode(secret: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeUInt32BE(Math.floor(step / 0x100000000), 0);
  counter.writeUInt32BE(step >>> 0, 4);
  const mac = createHmac("sha1", base32Decode(secret)).update(counter).digest();
  const offset = mac[mac.length - 1] & 0x0f;
  const binary = ((mac[offset] & 0x7f) << 24) | (mac[offset + 1] << 16) | (mac[offset + 2] << 8) | mac[offset + 3];
  return String(binary % 10 ** TOTP_DIGITS).padStart(TOTP_DIGITS, "0");
}

/**
 * The step a typed code is good for, or null. Within the window around now, and after the last
 * step that was accepted, so the same code is never taken twice.
 */
export function verifyTotp(secret: string, typed: string, now: Date | number, lastStep = 0): number | null {
  const code = typed.replace(/\s+/g, "");
  if (!new RegExp(`^\\d{${TOTP_DIGITS}}$`).test(code)) return null;
  const current = stepOf(now);
  for (let step = current - TOTP_WINDOW; step <= current + TOTP_WINDOW; step++) {
    if (step <= lastStep) continue;
    const want = Buffer.from(totpCode(secret, step));
    const got = Buffer.from(code);
    if (want.length === got.length && timingSafeEqual(want, got)) return step;
  }
  return null;
}

/** The address an authenticator app scans: who this is for, at which Snaben. */
export function otpauthUri(issuer: string, account: string, secret: string): string {
  const label = `${issuer}:${account}`;
  return `otpauth://totp/${encodeURIComponent(label)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=${TOTP_DIGITS}&period=${TOTP_STEP_SECONDS}`;
}
