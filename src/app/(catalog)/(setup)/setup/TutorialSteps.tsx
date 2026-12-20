"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { skipSetupStepAction, startFirstInvoiceAction, startSampleInvoiceAction, syncStoreAction } from "@/app/(catalog)/actions";
import { Alert, Button, Card, Details } from "@/app/(catalog)/ui";
import { ShopifyConnect } from "@/app/(catalog)/(app)/settings/ShopifyConnect";
import { WebsiteForm } from "@/app/(catalog)/(app)/training/WebsiteForm";
import type { WebsiteCategories } from "@/lib/catalog/website";
import type { KindRule } from "@/lib/catalog/house";
import type { LearnedVocabulary } from "@/lib/catalog/taxonomy";
import { SAMPLE_LINES, SAMPLE_SUPPLIER } from "@/lib/catalog/sample-invoice";
import { LearnPanel } from "./LearnStep";
import { KindsEditor } from "./KindsEditor";

/** A step's way on when the shop would rather do it later. */
function Later({ step, next, text }: { step: "store" | "learn" | "menu" | "first"; next: string; text: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <div className="mt-5 flex items-center justify-between gap-3 border-t border-[var(--line-soft)] pt-4 text-[13px] text-[var(--ink-soft)]">
      <span>{text}</span>
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => start(async () => { await skipSetupStepAction(step); router.push(next); })}>Skip for now</Button>
    </div>
  );
}

/**
 * Screen 1: the store. Connecting it is the whole of teaching Snaben the catalogue: the store is
 * read as soon as it is connected, and what was found is shown here for a thumbs-up. A shop with
 * no Shopify store yet drops in its export instead, on the same screen.
 */
export function StoreStep({ connected, canInstall, outcome, found, learned, kinds }: { connected: { domain: string; by: "oauth" | "token" } | null; canInstall: boolean | "sign-in-first"; outcome?: string; found: { summary: string[]; read: boolean } | null; learned: LearnedVocabulary | null; kinds: KindRule[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [note, setNote] = useState<string | null>(null);
  const readNow = () => start(async () => {
    setNote(null);
    const r = await syncStoreAction();
    if (!r.ok) { setNote(r.error); return; }
    router.refresh();
  });
  return (
    <Card title={connected ? "Your store" : "Connect your store"}>
      <p className="mb-4 text-[14px] text-[var(--ink-soft)]">
        Snaben reads your Shopify store to learn how you already sell: your product types, your tags and how you spell them, your brands and how each is listed, and your prices. It reads, and later puts new products into your store as drafts for you to check. It never publishes or changes a listing on its own.
      </p>
      <ShopifyConnect connected={connected} canInstall={canInstall} outcome={outcome} next="/setup?step=store" intro={false} />
      {connected && found && (
        <div className="mt-5 border-t border-[var(--line-soft)] pt-4">
          <h3 className="mb-2 text-[15px] font-semibold">Here&rsquo;s what we found</h3>
          {found.read ? (
            <ul className="mb-3 list-disc space-y-1 pl-5 text-[14px]">{found.summary.map((line) => <li key={line}>{line}</li>)}</ul>
          ) : (
            <div className="mb-3 space-y-3">
              <p className="text-[14px] text-[var(--ink-soft)]">Your store is being read. It takes a minute or two on a large store; you can carry on and it finishes behind you.</p>
              <Button size="sm" disabled={pending} onClick={readNow}>{pending ? "Reading your store…" : "Read it now"}</Button>
              {note && <Alert tone="warning">{note}</Alert>}
            </div>
          )}
          {found.read && kinds.length > 0 && (
            <Details summary="Check your product types" hint="optional: what each is called and tagged" className="!shadow-none">
              <KindsEditor kinds={kinds} title="Your product types" blurb="What you call each, the tags every one of them gets, and how their titles read. Leave any you are happy with as they are; Snaben asks again the first time one matters on an invoice." onSaved={() => router.push("/setup?step=shop")} />
            </Details>
          )}
        </div>
      )}
      {connected && (
        <div className="mt-4">
          <Button variant="primary" onClick={() => router.push("/setup?step=shop")}>Continue →</Button>
        </div>
      )}
      {!connected && (
        <Details summary="No Shopify store yet? Drop in your Shopify export instead" hint="same lesson, one file at a time" className="mt-4 !shadow-none">
          <LearnPanel learned={learned} kinds={kinds} next="/setup?step=shop" />
        </Details>
      )}
      {!connected && <Later step="store" next="/setup?step=shop" text="Nothing to connect or drop in yet? Snaben starts from your supplier's paperwork alone and learns as you go." />}
    </Card>
  );
}

/** Screen 5: the shop's website menu, so the product types are filed where its shoppers look. */
export function MenuStep({ saved }: { saved: WebsiteCategories | null }) {
  const router = useRouter();
  return (
    <Card title="Your menu, roughly">
      <p className="mb-4 text-[14px] text-[var(--ink-soft)]">
        Your website&rsquo;s menu is where your shoppers look for things, so it is where Snaben files new products. Paste your shop&rsquo;s address. On a Shopify store Snaben reads the Product Type each listing already has, so the list is your own words; on any other site it reads the menu. Untick anything that is not a product type.
      </p>
      <WebsiteForm saved={saved} />
      {saved && <div className="mt-4"><Button variant="primary" onClick={() => router.push("/setup")}>Continue →</Button></div>}
      <Later step="menu" next="/setup" text="Snaben can file products by the product types in your store instead." />
    </Card>
  );
}

/**
 * Screen 6: the first real invoice, read and checked together. It starts an ordinary batch; the
 * batch pages say, while it is the shop's first, that every fix made there is kept.
 */
export function FirstStep() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  return (
    <Card title="Your first invoice, together">
      <p className="mb-3 text-[14px] text-[var(--ink-soft)]">
        Drop in one real invoice or order form from a supplier. Snaben reads it, builds the products, and shows you each one: its name, its sizes and colours, its price, its product type and its picture.
      </p>
      <p className="mb-4 rounded-[12px] bg-[var(--meta-tint)] px-3 py-2.5 text-[13.5px]">
        <strong>Every fix you make is kept.</strong> Rename an option, change a product type or correct a line, and Snaben does it that way from then on, for that supplier and that product type. The second invoice needs fewer fixes than the first, and the third fewer again.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" icon="📄" disabled={pending} onClick={() => start(async () => {
          setError(null);
          const r = await startFirstInvoiceAction();
          if (!r.ok) { setError(r.error); return; }
          router.push(`/batches/${r.data!.id}`);
        })}>{pending ? "Starting…" : "Start my first invoice"}</Button>
        <Button icon="🧪" disabled={pending} onClick={() => start(async () => {
          setError(null);
          const r = await startSampleInvoiceAction();
          if (!r.ok) { setError(r.error); return; }
          router.push(`/batches/${r.data!.id}`);
        })}>{pending ? "Starting…" : "Try a sample invoice first"}</Button>
      </div>
      <p className="mt-2 text-[12.5px] text-[var(--ink-soft)]">The sample is {SAMPLE_LINES} lines from a made-up supplier, {SAMPLE_SUPPLIER}: jackets, fleeces, packs and bottles. Nothing on it goes to your store unless you send it, and what it reads is not counted against your plan.</p>
      {error && <div className="mt-3"><Alert tone="danger">{error}</Alert></div>}
      <p className="mt-4 text-[13px] text-[var(--ink-soft)]">A supplier whose spreadsheet columns you would rather map by hand first? <Link href="/setup?step=suppliers" className="font-semibold text-[var(--meta)]">Teach a supplier&rsquo;s layout</Link>.</p>
      <Later step="first" next="/setup?step=done" text="You can start your first invoice from Home at any time." />
    </Card>
  );
}
