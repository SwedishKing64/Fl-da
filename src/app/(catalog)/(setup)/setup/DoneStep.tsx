"use client";

import { useTransition } from "react";
import Link from "next/link";
import { finishSetupAction } from "@/app/(catalog)/actions";
import { Button, Card } from "@/app/(catalog)/ui";

/** The end of setup: what is in place, what can wait, and the door into the app. */
export function DoneStep({ shopName, learned, aiReady, skipped, store = "", corrections = 0 }: { shopName: string; learned: boolean; aiReady: boolean; skipped: { learn?: boolean; ai?: boolean }; store?: string; corrections?: number }) {
  const [pending, start] = useTransition();
  const rows: Array<{ ok: boolean; text: string; href?: string }> = [
    { ok: true, text: `${shopName || "The shop"} is set up.` },
    { ok: Boolean(store), text: store ? `Your store, ${store}, is connected.` : "No store connected yet: new products go out as a file to import.", href: store ? undefined : "/setup?step=store" },
    { ok: learned, text: learned ? "Snaben knows how you already list." : "Snaben has not seen your catalogue yet.", href: learned ? undefined : "/setup?step=learn" },
    { ok: aiReady, text: aiReady ? "PDFs and photos can be read." : "PDFs and photos wait for a reading key.", href: aiReady ? undefined : "/setup?step=ai" },
  ];
  void skipped;
  return (
    <Card title="Ready">
      <ul className="mb-5 space-y-2 text-[15px]">
        {rows.map((r) => (
          <li key={r.text} className="flex items-start gap-2">
            <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-bold ${r.ok ? "bg-[var(--promoter)] text-white" : "bg-[var(--passive-tint)] text-[var(--passive)]"}`} aria-hidden>{r.ok ? "✓" : "!"}</span>
            <span>{r.text}{r.href && <> <Link href={r.href} className="font-semibold text-[var(--meta)]">Do it now</Link></>}</span>
          </li>
        ))}
      </ul>
      <p className="mb-4 text-[14px] text-[var(--ink-soft)]">Snaben learns the rest from your first few invoices: what you fix, it does that way from then on.{corrections > 0 ? ` It already holds ${corrections} fix${corrections === 1 ? "" : "es"} of yours.` : ""}</p>
      <p className="text-[13.5px] text-[var(--ink-soft)]">Later, when you like: <Link href="/setup?step=house" className="font-semibold text-[var(--meta)]">how you list</Link>, <Link href="/setup?step=menu" className="font-semibold text-[var(--meta)]">your menu</Link>, <Link href="/training" className="font-semibold text-[var(--meta)]">Teach Snaben</Link>. <Link href="/help" className="font-semibold text-[var(--meta)]">Help</Link> is in the menu.</p>
      <div className="mt-5">
        <Button variant="primary" icon="🏠" disabled={pending} onClick={() => start(() => finishSetupAction())}>{pending ? "Opening…" : "Go to Snaben"}</Button>
      </div>
    </Card>
  );
}
