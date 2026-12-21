/**
 * Secrets at rest: the store's access token and a pasted reading key, sealed before they are
 * written to the database, so a copied database or a backup is not a copied store.
 *
 * AES-256-GCM under a key the host gives us in `SNABEN_SECRET_KEY` (32 bytes, hex or base64; any
 * other text is stretched with scrypt). The desktop launcher makes one per data folder and keeps
 * it in a file only the user can read. A web deployment sets it as an environment variable; with
 * none set, values are written as they were and Settings says so to the vendor.
 *
 * A sealed value reads `enc:v1:<iv>:<tag>:<ciphertext>`, all base64url. `open` returns anything
 * else unchanged, so rows written before this existed keep working. A sealed value under a key
 * this copy does not have (a backup restored on another machine) opens as empty: the shop
 * reconnects its store, which is the right outcome.
 */
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

const MARK = "enc:v1:";
let cached: { raw: string; key: Buffer | null } | null = null;

function keyFromEnv(): Buffer | null {
  const raw = (process.env.SNABEN_SECRET_KEY ?? "").trim();
  if (cached && cached.raw === raw) return cached.key;
  let key: Buffer | null = null;
  if (raw) {
    if (/^[0-9a-f]{64}$/i.test(raw)) key = Buffer.from(raw, "hex");
    else {
      const b64 = Buffer.from(raw, "base64");
      key = b64.length === 32 ? b64 : scryptSync(raw, "snaben-secret-key", 32);
    }
  }
  cached = { raw, key };
  return key;
}

/** Whether this copy can seal what it writes. */
export const canSeal = (): boolean => keyFromEnv() !== null;

export const isSealed = (value: string): boolean => value.startsWith(MARK);

/** The value as it should be written: sealed when there is a key, as it is when there is none. */
export function seal(value: string): string {
  if (!value || isSealed(value)) return value;
  const key = keyFromEnv();
  if (!key) return value;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return `${MARK}${iv.toString("base64url")}:${cipher.getAuthTag().toString("base64url")}:${body.toString("base64url")}`;
}

/** The value as it is used. Unsealed text comes back as it is; a seal this copy cannot open comes back empty. */
export function open(value: string): string {
  if (!value || !isSealed(value)) return value;
  const key = keyFromEnv();
  if (!key) return "";
  const [iv, tag, body] = value.slice(MARK.length).split(":");
  if (!iv || !tag || !body) return "";
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return "";
  }
}

/** A fresh key for a new data folder, as the launcher writes it. */
export const newSecretKey = (): string => randomBytes(32).toString("hex");
