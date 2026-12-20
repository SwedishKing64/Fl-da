import Link from "next/link";
import { prisma, parseJson } from "@/lib/catalog/db";
import { Badge, Card, Details, Empty, PageHeader, Stat, fmtDate, statusLabel, statusTone } from "@/app/(catalog)/ui";
import type { ReviewSummary } from "@/lib/catalog/review-types";
import { apiKeySource } from "@/lib/catalog/anthropic";
import { getHouseConventions, getLearnedVocabulary, getShopProfile } from "@/lib/catalog/shop-profile";
import { GettingStarted } from "./GettingStarted";
import { NavIcon } from "./NavLinks";

/**
 * Home. Three jobs the shop comes here to do, each a card you press, and the batches on the way
 * with the one thing to do next on each. The figures that used to lead the page are below the
 * fold: nobody opens this to be told how many variants they have exported.
 */

/** The one thing to do next on a batch, from where it has got to. */
function nextStep(status: string, files: number, products: number): { text: string; href: string; done?: boolean } {
  switch (status) {
    case "EXPORTED": return { text: "Done — import the file into Shopify", href: "export", done: true };
    case "PUSHED": return { text: "Done — the products are in your store as drafts", href: "export", done: true };
    case "ROLLED_BACK": return { text: "Sending undone — start again if needed", href: "" };
    case "FAILED": return { text: "Something went wrong — open it", href: "" };
    case "REVIEW": return { text: products > 0 ? "Check the products, then send" : "Build the products", href: products > 0 ? "review" : "" };
    default: return files === 0 ? { text: "Drop the invoice in", href: "" } : products === 0 ? { text: "Build the products", href: "" } : { text: "Check the products", href: "review" };
  }
}

const JOBS = [
  {
    href: "/batches/new",
    title: "Add new products",
    text: "Drop in an invoice. Products come out, priced and tagged your way, ready for your store.",
    go: "Start with an invoice",
    icon: "batches",
  },
  {
    href: "/bulk",
    title: "Change prices or stock",
    text: "Say what should change, in plain words: a sale, a clearance, a delivery. Check the list, then send it.",
    go: "Open prices and stock",
    icon: "bulk",
  },
  {
    href: "/tidy",
    title: "Tidy a photo of paperwork",
    text: "A photo of paperwork, pen marks and all, read into a table you can check.",
    go: "Read a photo",
    icon: "tidy",
  },
];

export default async function DashboardPage() {
  const [batches, recent, exported, audit, profile, learned, staff, house, templates] = await Promise.all([
    prisma.importBatch.count(),
    prisma.importBatch.findMany({ orderBy: { updatedAt: "desc" }, take: 8, include: { supplier: true, _count: { select: { products: true, files: true } } } }),
    // Capped: this reads a JSON blob per batch, and a shop two seasons in has hundreds. The
    // figures below it are a headline, not an accounting record.
    prisma.importBatch.findMany({ where: { status: { in: ["EXPORTED", "PUSHED"] } }, select: { summary: true }, orderBy: { exportedAt: "desc" }, take: 200 }),
    prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: { user: true, batch: true } }),
    getShopProfile(),
    getLearnedVocabulary(),
    prisma.user.count(),
    getHouseConventions(),
    prisma.mappingTemplate.count(),
  ]);

  let products = 0, variants = 0, units = 0;
  for (const b of exported) {
    const s = parseJson<ReviewSummary | null>(b.summary, null);
    if (!s) continue;
    products += s.products;
    variants += s.variants;
    units += s.units;
  }
  const onTheGo = recent.filter((b) => !["EXPORTED", "PUSHED", "ROLLED_BACK"].includes(b.status));

  return (
    <>
      <PageHeader title="What would you like to do?" subtitle="Pick a job. Each one walks you through it a step at a time." />
      <GettingStarted profile={profile} learned={Boolean(learned)} houseDone={Boolean(house.savedAt) || Boolean(profile.skipped.house)} aiReady={apiKeySource() !== "none"} suppliersDone={templates > 0 || batches > 0 || Boolean(profile.skipped.suppliers)} staff={staff} imports={batches} />
      <div className="mb-8 grid gap-4 md:grid-cols-3">
        {JOBS.map((j, i) => (
          <Link key={j.href} href={j.href} className={`job lift rise rise-${i + 1}`}>
            <span className="job-ico" aria-hidden><NavIcon name={j.icon} /></span>
            <h2>{j.title}</h2>
            <p>{j.text}</p>
            <span className="job-go btn-primary">{j.go} <span aria-hidden>→</span></span>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title={onTheGo.length > 0 ? "Carry on where you left off" : "Recent invoices"} className="lg:col-span-3" actions={<Link href="/batches" className="text-[13px] font-medium text-[var(--meta)]">All invoices</Link>}>
          {recent.length === 0 ? (
            <Empty>Nothing yet. Press <strong>Add new products</strong> above and upload an invoice to begin.</Empty>
          ) : (
            <ul className="divide-y divide-[var(--line-soft)]">
              {recent.map((b) => {
                const step = nextStep(b.status, b._count.files, b._count.products);
                const href = `/batches/${b.id}${step.href ? `/${step.href}` : ""}`;
                return (
                  <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <Link href={`/batches/${b.id}`} className="text-[15px] font-semibold text-[var(--ink)] hover:text-[var(--meta)]">{b.name}</Link>
                      <div className="mt-0.5 text-[13px] text-[var(--ink-soft)]">
                        {[b.supplier?.name, `${b._count.files} file${b._count.files === 1 ? "" : "s"}`, `${b._count.products} product${b._count.products === 1 ? "" : "s"}`, fmtDate(b.updatedAt)].filter(Boolean).join(" · ")}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={statusTone(b.status)}>{statusLabel(b.status)}</Badge>
                      <Link href={href} className={`next-step ${step.done ? "done" : ""}`}>{step.text}{!step.done && <span aria-hidden>→</span>}</Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Details summary="The numbers so far" hint="invoices, products and units" className="lg:col-span-3">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Invoices" value={batches.toLocaleString("en-AU")} sub={recent.length > 0 ? `last touched ${fmtDate(recent[0].updatedAt)}` : "none yet"} />
            <Stat label="Products sent" value={products.toLocaleString("en-AU")} sub={`from ${exported.length} invoice${exported.length === 1 ? "" : "s"}`} />
            <Stat label="Sizes and colours" value={variants.toLocaleString("en-AU")} sub={products > 0 ? `${(variants / products).toFixed(1)} per product` : "—"} />
            <Stat label="Units" value={units.toLocaleString("en-AU")} sub="on those invoices" tone="gold" />
          </div>
        </Details>

        <Details summary="Latest activity" className="lg:col-span-3">
          <ul className="divide-y divide-[var(--line-soft)] text-sm">
            {audit.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span><span className="font-mono text-xs text-[var(--ink-soft)]">{a.action}</span> {a.batch && <Link href={`/batches/${a.batch.id}`} className="text-[var(--meta)]">{a.batch.name}</Link>}</span>
                <span className="text-xs text-[var(--ink-soft)]">{a.user?.name ?? "system"} · {fmtDate(a.createdAt)}</span>
              </li>
            ))}
            {audit.length === 0 && <li className="py-2 text-[var(--ink-soft)]">No activity yet.</li>}
          </ul>
        </Details>
      </div>
    </>
  );
}
