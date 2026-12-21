"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { editLearnedConventionsAction } from "@/app/(catalog)/actions";
import { Alert, Button, INPUT_INLINE } from "@/app/(catalog)/ui";
import type { LearnedVocabulary } from "@/lib/catalog/taxonomy";

type Row = { type: string; count: number; sections: string; spelling: string; remove: boolean };

/**
 * What Snaben learned from the store's export, shown and correctable here rather than only
 * re-taught from a newer export: each kind of product, where the store files it (its menu
 * sections, as tags) and the tag the store writes for the kind itself. A kind that is not one
 * can be struck out. Nothing here changes a product already built; it changes what the next
 * invoice is filed and tagged by.
 */
export function ConventionsCard({ learned }: { learned: LearnedVocabulary | null }) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(() => (learned?.types ?? []).map((t) => ({ type: t.type, count: t.count, sections: t.sections.join(", "), spelling: t.spelling ?? learned?.spelling[t.type] ?? "", remove: false })));
  const [filter, setFilter] = useState("");
  const [note, setNote] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [pending, start] = useTransition();

  if (!learned) {
    return <p className="text-[14px] text-[var(--ink-soft)]">Nothing learned yet. Give Snaben your store export on <Link href="/training" className="font-semibold text-[var(--meta)]">Teach Snaben</Link> and your kinds of product, menu sections and tag spellings appear here.</p>;
  }

  const set = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const shown = rows.map((r, i) => [r, i] as const).filter(([r]) => !filter.trim() || r.type.toLowerCase().includes(filter.trim().toLowerCase()));
  const keep = () =>
    start(async () => {
      setNote(null);
      const r = await editLearnedConventionsAction({
        types: rows.map((row) => ({ type: row.type, sections: row.sections.split(",").map((s) => s.trim()).filter(Boolean), spelling: row.spelling.trim(), remove: row.remove })),
        sections: learned.sections,
      });
      if (!r.ok) return setNote({ tone: "danger", text: r.error });
      setRows((rs) => rs.filter((row) => !row.remove));
      setNote({ tone: "success", text: `Kept. ${r.data?.types ?? rows.filter((row) => !row.remove).length} kinds of product, as you have them now.` });
      router.refresh();
    });

  return (
    <div className="space-y-3">
      <p className="text-[14px] text-[var(--ink-soft)]">
        From {learned.file || "your store export"}: {learned.types.length} kinds of product across {learned.products} products. Where a kind is filed is its menu sections, written as your store tags them, with commas between. The last column is the tag your store writes for the kind itself, where it writes one.
      </p>
      {rows.length > 12 && <input className={INPUT_INLINE} placeholder="Find a kind…" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Find a kind of product" />}
      <div className="max-h-[420px] overflow-auto rounded-[12px] border border-[var(--line-soft)]">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-white text-left text-xs text-[var(--ink-soft)]"><tr><th className="px-2 py-1.5">Kind of product</th><th className="px-2 py-1.5">Filed under</th><th className="px-2 py-1.5">Tag for it</th><th className="px-2 py-1.5" /></tr></thead>
          <tbody>
            {shown.map(([r, i]) => (
              <tr key={r.type} className={"border-t border-[var(--line-soft)]" + (r.remove ? " opacity-50 line-through" : "")}>
                <td className="px-2 py-1.5 align-top"><div className="font-medium">{r.type}</div><div className="text-xs text-[var(--ink-soft)]">{r.count} product{r.count === 1 ? "" : "s"}</div></td>
                <td className="px-2 py-1 align-top"><input className={INPUT_INLINE + " w-full"} value={r.sections} disabled={r.remove} onChange={(e) => set(i, { sections: e.target.value })} aria-label={`Where ${r.type} is filed`} /></td>
                <td className="px-2 py-1 align-top"><input className={INPUT_INLINE + " w-full"} value={r.spelling} disabled={r.remove} onChange={(e) => set(i, { spelling: e.target.value })} aria-label={`The tag for ${r.type}`} /></td>
                <td className="px-2 py-1 align-top text-right"><Button size="sm" variant="ghost" onClick={() => set(i, { remove: !r.remove })}>{r.remove ? "Keep" : "Not a kind"}</Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {note && <Alert tone={note.tone}>{note.text}</Alert>}
      <div className="flex items-center gap-3">
        <Button variant="primary" disabled={pending} onClick={keep}>{pending ? "Keeping…" : "Keep these"}</Button>
        <span className="text-xs text-[var(--ink-soft)]">A newer export on Teach Snaben adds to this; it does not undo what you change here.</span>
      </div>
    </div>
  );
}
