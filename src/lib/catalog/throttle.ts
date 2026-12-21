/**
 * Too many tries: a sign-in, a password reset, a public route hit from one address.
 *
 * Counts live in the settings table under `throttle:` keys (one row per key, a JSON count and a
 * reset time), so they hold across serverless instances and restarts without a schema change.
 * The count is written only where the row still holds what was read (compare and swap), and the
 * write is tried again a few times where another instance got in first, so a burst of parallel
 * tries is counted as the tries it is, not as one.
 *
 * When the database itself is down the throttle lets the call through: the sign-in will fail on
 * its own, and locking a working desktop copy out over a counter is the worse outcome.
 */
import { prisma, parseJson } from "./db";

const PREFIX = "throttle:";
interface Count { n: number; resetAt: number }

export interface Verdict { blocked: boolean; retryAfterSec: number; left: number }

/** Count one try against `key`; blocked once `limit` tries fall inside `windowMs`. */
export async function tooMany(key: string, limit: number, windowMs: number): Promise<Verdict> {
  const id = PREFIX + key.toLowerCase().slice(0, 180);
  const now = Date.now();
  try {
    let next: Count = { n: 1, resetAt: now + windowMs };
    for (let attempt = 0; attempt < 4; attempt++) {
      const row = await prisma.appSetting.findUnique({ where: { key: id } });
      const was = parseJson<Count>(row?.value, { n: 0, resetAt: 0 });
      const fresh = was.resetAt <= now;
      next = fresh ? { n: 1, resetAt: now + windowMs } : { n: was.n + 1, resetAt: was.resetAt };
      const value = JSON.stringify(next);
      if (!row) {
        const made = await prisma.appSetting.createMany({ data: [{ key: id, value }] }).catch(() => ({ count: 0 }));
        if (made.count === 1) break;
      } else {
        const swapped = await prisma.appSetting.updateMany({ where: { key: id, value: row.value }, data: { value } });
        if (swapped.count === 1) break;
      }
      // Another instance wrote first; read again and count on top of what it wrote.
      if (attempt === 3) next = { ...next, n: next.n + 1 };
    }
    if (Math.random() < 0.02) void prune(now);
    const blocked = next.n > limit;
    return { blocked, retryAfterSec: blocked ? Math.max(1, Math.ceil((next.resetAt - now) / 1000)) : 0, left: Math.max(0, limit - next.n) };
  } catch (err) {
    console.warn("[throttle] not counted:", err instanceof Error ? err.message : String(err));
    return { blocked: false, retryAfterSec: 0, left: limit };
  }
}

/** Forget the tries against `key`: a sign-in that succeeded. */
export async function clearTries(key: string): Promise<void> {
  try {
    await prisma.appSetting.deleteMany({ where: { key: PREFIX + key.toLowerCase().slice(0, 180) } });
  } catch { /* nothing to clear, or no database */ }
}

/** Rows whose window has passed. */
async function prune(now: number): Promise<void> {
  try {
    const rows = await prisma.appSetting.findMany({ where: { key: { startsWith: PREFIX } }, select: { key: true, value: true } });
    const stale = rows.filter((r) => parseJson<Count>(r.value, { n: 0, resetAt: 0 }).resetAt <= now).map((r) => r.key);
    if (stale.length) await prisma.appSetting.deleteMany({ where: { key: { in: stale } } });
  } catch { /* best effort */ }
}

/** How a person would be told, in plain words. */
export function tooManyMessage(v: Verdict, what = "tries"): string {
  const mins = Math.ceil(v.retryAfterSec / 60);
  return `Too many ${what}. Wait ${mins <= 1 ? "a minute" : `${mins} minutes`} and try again.`;
}

/** The caller's address, from the proxy's header when there is one. */
export function addressOf(headers: { get(name: string): string | null }): string {
  const forwarded = headers.get("x-forwarded-for") ?? "";
  const first = forwarded.split(",")[0]?.trim();
  return first || headers.get("x-real-ip") || "local";
}

/** The limits in one place. */
export const LIMITS = {
  /** Wrong passwords for one account before a quarter-hour wait. */
  signInPerAccount: { limit: 10, windowMs: 15 * 60_000 },
  /** Sign-in tries from one address, any account. */
  signInPerAddress: { limit: 60, windowMs: 15 * 60_000 },
  /** Reset emails asked for one address. */
  resetPerAddress: { limit: 5, windowMs: 60 * 60_000 },
  /** Calls on the licence routes from one address. */
  licencePerAddress: { limit: 120, windowMs: 60_000 },
  /** Reading calls through the relay from one licence key. */
  relayPerKey: { limit: 300, windowMs: 60_000 },
  /** Accounts made from one address in an hour: a shop makes one. */
  signUpPerAddress: { limit: 5, windowMs: 60 * 60_000 },
  /** Feedback notes from one address in an hour. */
  feedbackPerAddress: { limit: 20, windowMs: 60 * 60_000 },
  /** Pictures one licence may put in the vendor's store in an hour. */
  picturesPerKey: { limit: 400, windowMs: 60 * 60_000 },
  /** Backups one licence may send to support in an hour. */
  supportPerKey: { limit: 6, windowMs: 60 * 60_000 },
  /** Hands put up from the landing page from one address in an hour. */
  leadsPerAddress: { limit: 5, windowMs: 60 * 60_000 },
} as const;
