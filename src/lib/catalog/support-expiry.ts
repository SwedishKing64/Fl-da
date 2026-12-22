/**
 * A backup a shop sent to support is its whole database, costs included. It is kept only while
 * someone at Snaben might be looking at it: thirty days, then the file goes from the store and
 * the row from the list. Run whenever the list is looked at or added to, so nothing needs a
 * scheduler.
 */
import { prisma } from "./db";
import { findBlobToken } from "./blob-token";
import { logAudit } from "./audit";
import { SUPPORT_KEY, type SupportBackupRow } from "./support-box";

export const SUPPORT_KEEP_DAYS = 30;

/** Which rows are past their time, by when they were sent. A row with no readable date is kept. */
export function expiredSupportRows(rows: SupportBackupRow[], now = new Date(), keepDays = SUPPORT_KEEP_DAYS): SupportBackupRow[] {
  const cutoff = now.getTime() - keepDays * 86_400_000;
  return rows.filter((r) => {
    const at = Date.parse(r.at);
    return Number.isFinite(at) && at < cutoff;
  });
}

/** Delete what has expired: the files first, then the rows. Never throws; the list is best kept short, not kept perfect. */
export async function expireSupportBackups(now = new Date()): Promise<number> {
  try {
    const row = await prisma.appSetting.findUnique({ where: { key: SUPPORT_KEY } });
    if (!row) return 0;
    const parsed: unknown = JSON.parse(row.value);
    const rows = Array.isArray(parsed) ? (parsed as SupportBackupRow[]) : [];
    const gone = expiredSupportRows(rows, now);
    if (gone.length === 0) return 0;
    const blob = findBlobToken();
    if (blob) {
      const { del } = await import("@vercel/blob");
      for (const g of gone) {
        if (!g.pathname && !g.url) continue;
        await del(g.url || g.pathname, { token: blob.token }).catch((err) => console.warn("[support] an expired backup file was not removed:", err instanceof Error ? err.message : err));
      }
    }
    const goneAt = new Set(gone.map((g) => g.at));
    await prisma.appSetting.update({ where: { key: SUPPORT_KEY }, data: { value: JSON.stringify(rows.filter((r) => !goneAt.has(r.at))) } });
    await logAudit("support.backups_expired", { details: { count: gone.length, keepDays: SUPPORT_KEEP_DAYS } });
    return gone.length;
  } catch (err) {
    console.warn("[support] expiring old backups failed:", err instanceof Error ? err.message : err);
    return 0;
  }
}
