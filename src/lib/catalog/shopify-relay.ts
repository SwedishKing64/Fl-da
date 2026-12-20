/**
 * Connecting a store through the vendor, for a copy that has no Shopify app of its own: the
 * desktop app, or a shop's own hosted copy. The copy asks the vendor for an install ticket, the
 * vendor sends the shop owner through Shopify's approval with its own app, and hands the token
 * back sealed to the copy's licence key, so nobody creates a custom app and nothing on the way
 * back can be read by anyone but that copy. Token refreshes go the same way, because only the
 * vendor holds the app's secret.
 *
 * Everything here is pure: the ticket, its signature, the seal, and what a return address may
 * be. The routes and the licence store do the talking.
 */

import { createCipheriv, createDecipheriv, createHash, createHmac, timingSafeEqual } from "node:crypto";

/** What the vendor signs for one connection: which client, which store, and where to send the token. */
export interface InstallTicket {
  /** The vendor's client id, never the licence key. */
  client: string;
  shop: string;
  /** The copy's one-off state, kept in its own cookie and checked on the way back. */
  state: string;
  /** The copy's callback address, as `backUrl` allows it. */
  back: string;
  /** When the ticket stops being honoured (ms since epoch). */
  exp: number;
}

/** The cookie that carries the ticket to the vendor's callback, on the vendor's own domain. */
export const RELAY_COOKIE = "floda_shopify_relay";

/** How long an install ticket lives: long enough to sign in to Shopify, no longer. */
export const TICKET_TTL_MS = 10 * 60_000;

const sign = (body: string, secret: string) => createHmac("sha256", secret).update(body).digest("base64url");

/** The ticket as one URL-safe string the vendor can trust when it comes back. */
export function signTicket(ticket: InstallTicket, secret: string): string {
  const body = Buffer.from(JSON.stringify(ticket), "utf8").toString("base64url");
  return `${body}.${sign(body, secret)}`;
}

/** The ticket back from its string, or null when it was not signed with this secret or has lapsed. */
export function readTicket(signed: string, secret: string, now = Date.now()): InstallTicket | null {
  const [body, given] = signed.split(".");
  if (!body || !given) return null;
  const expected = Buffer.from(sign(body, secret));
  const got = Buffer.from(given);
  if (got.length !== expected.length || !timingSafeEqual(got, expected)) return null;
  let t: Partial<InstallTicket>;
  try {
    t = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Partial<InstallTicket>;
  } catch {
    return null;
  }
  if (typeof t.client !== "string" || typeof t.shop !== "string" || typeof t.state !== "string" || typeof t.back !== "string" || typeof t.exp !== "number") return null;
  if (!(t.exp > now)) return null;
  return { client: t.client, shop: t.shop, state: t.state, back: t.back, exp: t.exp };
}

/** The path the copy listens on for the token coming back. */
export const COPY_CALLBACK_PATH = "/api/shopify/callback";

/**
 * Where a token may be sent back to: the copy's own callback, on this machine (the desktop app
 * serves at 127.0.0.1 or localhost on some port) or on an https host (a shop's hosted copy).
 * Nothing else, and never with a query or fragment of its own.
 */
export function backUrl(input: string): string | null {
  let u: URL;
  try {
    u = new URL(input.trim());
  } catch {
    return null;
  }
  if (u.search || u.hash || u.username || u.password) return null;
  if (u.pathname !== COPY_CALLBACK_PATH) return null;
  const local = u.hostname === "127.0.0.1" || u.hostname === "localhost" || u.hostname === "[::1]";
  if (u.protocol === "http:" && !local) return null;
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  return u.toString();
}

/** A one-off state as the copy makes it: 32 hex characters. */
export function isState(s: string): boolean {
  return /^[0-9a-f]{32}$/.test(s);
}

const sealKey = (licenceKey: string) => createHash("sha256").update(`snaben-shopify-relay:${licenceKey.trim().toUpperCase()}`).digest();

/** The token sealed for the copy: AES-256-GCM under a key only the licence key gives. URL-safe. */
export function sealForCopy(payload: unknown, licenceKey: string, iv: Buffer = (() => { const b = Buffer.alloc(12); for (let i = 0; i < 12; i++) b[i] = Math.floor(Math.random() * 256); return b; })()): string {
  const cipher = createCipheriv("aes-256-gcm", sealKey(licenceKey), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(payload), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

/** What was sealed, or null when the seal is not for this licence key or was touched on the way. */
export function openSealed<T>(sealed: string, licenceKey: string): T | null {
  const raw = Buffer.from(sealed, "base64url");
  if (raw.length < 12 + 16 + 2) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", sealKey(licenceKey), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    const text = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

/** The copy's callback with the outcome on it: the sealed token, or why there is none. */
export function relayReturn(back: string, outcome: { relayed: string } | { failed: string }, state: string, shop: string): string {
  const u = new URL(back);
  if ("relayed" in outcome) u.searchParams.set("relayed", outcome.relayed);
  else u.searchParams.set("relay-failed", outcome.failed);
  u.searchParams.set("state", state);
  u.searchParams.set("shop", shop);
  return u.toString();
}
