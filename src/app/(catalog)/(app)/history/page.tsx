import Link from "next/link";
import { prisma, parseJson } from "@/lib/catalog/db";
import { Card, Empty, PageHeader, fmtDate } from "@/app/(catalog)/ui";
import { describeAction } from "@/lib/catalog/plain-actions";

/** Everything done on this copy, each line a sentence (asked 2026-12-20: no codes, no data on screen). */
export default async function HistoryPage(props: PageProps<"/history">) {
  const sp = await props.searchParams;
  const page = Math.max(1, Number(sp.page ?? 1) || 1);
  const take = 100;
  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, skip: (page - 1) * take, take, include: { user: true, batch: true } }),
    prisma.auditLog.count(),
  ]);
  return (
    <>
      <PageHeader title="History" subtitle="What was done, by whom, and when." />
      <Card>
        {logs.length === 0 ? <Empty>Nothing yet.</Empty> : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-[var(--ink-soft)]"><tr><th className="py-1">When</th><th>Who</th><th>What</th><th>Invoice</th></tr></thead>
            <tbody>
              {logs.map((l) => {
                const d = parseJson<Record<string, unknown>>(l.details, {});
                return (
                  <tr key={l.id} className="border-t border-[var(--line-soft)] align-top">
                    <td className="whitespace-nowrap py-1.5 text-xs text-[var(--ink-soft)]">{fmtDate(l.createdAt)}</td>
                    <td className="text-xs">{l.user?.name ?? "Snaben"}</td>
                    <td>{describeAction(l.action, d)}</td>
                    <td className="text-xs">{l.batch ? <Link href={`/batches/${l.batch.id}`} className="text-[var(--violet)]">{l.batch.name}</Link> : "–"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {total > take && <div className="mt-3 flex gap-2 text-sm">{page > 1 && <Link href={`?page=${page - 1}`} className="text-[var(--violet)]">← Newer</Link>}{page * take < total && <Link href={`?page=${page + 1}`} className="text-[var(--violet)]">Older →</Link>}</div>}
      </Card>
    </>
  );
}
