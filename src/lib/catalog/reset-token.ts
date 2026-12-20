/**
 * The token in a password-reset link: random, sent once in the email, and kept only as its hash,
 * so a copy of the database gives nobody a working link. Pure; account.ts does the storing.
 */

import { createHash, randomBytes } from "node:crypto";

/** How long a reset link works. */
export const RESET_TTL_MS = 60 * 60_000;

/** A fresh token: 32 random bytes, URL-safe. */
export function newResetToken(): string {
  return randomBytes(32).toString("base64url");
}

/** What is kept of a token. */
export function hashResetToken(token: string): string {
  return createHash("sha256").update(token.trim()).digest("hex");
}

/** Whether a string is shaped like a token this module made. */
export function looksLikeResetToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{40,48}$/.test(token.trim());
}

/** The link in the email. */
export function resetLink(origin: string, token: string): string {
  return `${origin.replace(/\/+$/, "")}/account/reset?token=${encodeURIComponent(token)}`;
}
