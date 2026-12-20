import Link from "next/link";
import type { ShopProfile } from "@/lib/catalog/shop";

/**
 * The checklist a new shop works down. Three things make Snaben useful: the shop, its catalogue
 * and a first invoice. The rest can wait, and is listed as such: it does not keep the checklist
 * on the page once the three are done. It sits at the top of Home until then.
 */
export function GettingStarted({ profile, learned, houseDone, aiReady, suppliersDone, staff, imports }: { profile: ShopProfile; learned: boolean; houseDone: boolean; aiReady: boolean; suppliersDone: boolean; staff: number; imports: number }) {
  const needed: Array<{ done: boolean; title: string; text: string; href: string; go: string }> = [
    { done: Boolean(profile.name), title: "Your shop", text: "Name, country, currency and what you sell.", href: "/setup?step=shop", go: "Set up the shop" },
    { done: learned, title: "Your catalogue", text: "Connect your store, or drop in your Shopify product file.", href: "/setup?step=store", go: "Connect or drop in your products" },
    { done: aiReady, title: "Reading documents", text: "Needed for PDFs and photos.", href: "/setup?step=ai", go: "Switch it on" },
    { done: imports > 0, title: "Your first invoice", text: "Drop in an invoice, or try the sample.", href: "/setup?step=first", go: "Start with an invoice" },
  ];
  const later: Array<{ done: boolean; title: string; text: string; href: string; go: string }> = [
    { done: houseDone, title: "How you list", text: "Titles, tags and the small conventions.", href: "/setup?step=house", go: "Set the conventions" },
    { done: suppliersDone, title: "Your suppliers", text: "One example invoice from each.", href: "/setup?step=suppliers", go: "Add examples" },
    { done: staff > 1, title: "Your staff", text: "Everyone signs in as themselves.", href: "/settings", go: "Add accounts" },
  ];
  const left = needed.filter((i) => !i.done);
  if (left.length === 0) return null;
  const done = needed.length - left.length;
  return (
    <section className="onboard mb-8" aria-labelledby="getting-started">
      <div className="onboard-head">
        <h2 id="getting-started">Getting started</h2>
        <span className="onboard-meter">
          <span className="bar-track" aria-hidden><span className="bar-fill" style={{ width: `${(done / needed.length) * 100}%` }} /></span>
          <span>{done} of {needed.length} done{!profile.setupDone && <> · <Link href="/setup" className="font-semibold text-[var(--meta)]">Carry on with setup</Link></>}</span>
        </span>
      </div>
      <ol className="grid gap-2.5 p-4 md:grid-cols-2">
        {needed.map((i, n) => (
          <li key={i.title} className={`onboard-item ${i.done ? "done" : ""}`}>
            <span className="onboard-n" aria-hidden>{i.done ? "✓" : n + 1}</span>
            <div className="min-w-0">
              <div className="font-semibold">{i.title}</div>
              <div className="text-[13px] text-[var(--ink-soft)]">{i.text}</div>
              {!i.done && <Link href={i.href} className="mt-1.5 inline-block text-[13px] font-semibold text-[var(--meta)]">{i.go} →</Link>}
            </div>
          </li>
        ))}
      </ol>
      {later.some((i) => !i.done) && (
        <div className="border-t border-[var(--line-soft)] px-4 pb-4 pt-3 text-[13px] text-[var(--ink-soft)]">
          <span className="font-semibold text-[var(--ink)]">When you like:</span>{" "}
          {later.filter((i) => !i.done).map((i, n, all) => (
            <span key={i.title}><Link href={i.href} className="font-semibold text-[var(--meta)]">{i.title.toLowerCase()}</Link>{n < all.length - 1 ? ", " : "."}</span>
          ))}
          
        </div>
      )}
    </section>
  );
}
