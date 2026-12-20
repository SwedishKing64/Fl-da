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
    { ok: Boolean(store), text: store ? `Your store, ${store}, is connected and read.` : "No store connected: new products go out as a CSV to import.", href: store ? undefined : "/setup?step=store" },
    { ok: learned, text: learned ? "Snaben has learned how you already list." : "Your catalogue has not been read yet. Until it is, Snaben has only your supplier's paperwork to go on.", href: learned ? undefined : "/setup?step=learn" },
    { ok: aiReady, text: aiReady ? "PDFs, photos and brand pages can be read." : "No reading key yet: spreadsheets work, PDFs and photos wait.", href: aiReady ? undefined : "/setup?step=ai" },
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
      <div className="mb-4 rounded-[12px] bg-[var(--meta-tint)] p-4 text-[14px]">
        <div className="font-semibold">That is enough to start</div>
        <p className="mt-1 text-[var(--ink-soft)]">
          Snaben learns the rest from your first few invoices: what you fix on the review screen it does that way from then on, for that supplier and that product type.{corrections > 0 ? ` It already holds ${corrections} correction${corrections === 1 ? "" : "s"} of yours.` : ""}
        </p>
      </div>
      <div className="mb-4 rounded-[12px] bg-[var(--canvas)] p-4 text-[14px]">
        <div className="font-semibold">When you like, not now</div>
        <ul className="mt-2 space-y-1 text-[var(--ink-soft)]">
          <li><Link href="/setup?step=house" className="font-semibold text-[var(--meta)]">How you list</Link>: the brand in the title or not, SKUs and barcodes, weights, the tags certain products always get.</li>
          <li><Link href="/setup?step=menu" className="font-semibold text-[var(--meta)]">Your menu</Link>: your website&rsquo;s categories, so new products are filed where your shoppers look.</li>
          <li><Link href="/training" className="font-semibold text-[var(--meta)]">Teach Snaben</Link>: everything it believes about your shop, in plain sentences you can correct, and a chat that takes a rule in your own words.</li>
        </ul>
      </div>
      <div className="rounded-[12px] bg-[var(--canvas)] p-4 text-[14px]">
        <div className="font-semibold">How to work in Snaben</div>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-[var(--ink-soft)]">
          <li><strong className="text-[var(--ink)]">New products</strong>: start an import, drop in the supplier&rsquo;s invoice or order form (and any spec sheet or photos), say anything in words, build, check the grid, send to your store as drafts or download the Shopify CSV.</li>
          <li><strong className="text-[var(--ink)]">Prices and stock</strong>: load your Shopify export, say the change in plain words or add a delivery, check every changed cell, download the updated file.</li>
          <li><strong className="text-[var(--ink)]">Tidy a document</strong>: a photo of scribbled-on paperwork becomes a table you can check and save as a CSV the other two take.</li>
          <li><strong className="text-[var(--ink)]">Settings</strong>: staff accounts, the shop, the store, the key.</li>
        </ol>
        <p className="mt-2 text-[var(--ink-soft)]"><Link href="/help" className="font-semibold text-[var(--meta)]">Help</Link> has all of this again, with the Shopify steps, whenever you need it.</p>
      </div>
      <div className="mt-5">
        <Button variant="primary" icon="🏠" disabled={pending} onClick={() => start(() => finishSetupAction())}>{pending ? "Opening…" : "Go to Snaben"}</Button>
      </div>
    </Card>
  );
}
