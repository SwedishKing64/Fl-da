import { aiAvailable } from "@/lib/catalog/anthropic";
import { notFound } from "next/navigation";
import { prisma, parseJson } from "@/lib/catalog/db";
import { Badge, Card, Details, Empty, LinkButton, PageHeader, fmtDate, statusLabel, statusTone } from "@/app/(catalog)/ui";
import { getSettings } from "@/lib/catalog/settings";
import { describeDirectives, parseDirectives } from "@/lib/catalog/instructions";
import { FirstInvoiceNote } from "./FirstInvoiceNote";
import { Steps } from "./Steps";
import { NextStep } from "./NextStep";
import { UploadPanel } from "./UploadPanel";
import { InstructionChat } from "./InstructionChat";
import { BuildCheck } from "./BuildCheck";
import { reviewedSinceBuilt } from "@/lib/catalog/batch-agent";
import { ranOutOfTime } from "@/lib/catalog/extract/ai";
import { BatchSettingsForm } from "./BatchSettingsForm";
import { BuildProductsButton, DeleteFileButton, DeleteBatchButton, RetryExtractionButton } from "./BatchButtons";
import { ExtractedRows } from "./ExtractedRows";
import { LinksPanel } from "./review/LinksPanel";
import { PackagesPanel } from "./review/PackagesPanel";
import { packageSkisOf } from "@/lib/catalog/trades/snow/package-skis";
import { colourLinksOf, coloursOfProduct } from "@/lib/catalog/page-types";
import { pictureRows } from "@/lib/catalog/picture-links";
import { BuildList } from "./BuildList";
import { TypeList } from "./TypeList";
import { guarded } from "@/app/(catalog)/page-failed";
import { homeCurrency } from "@/lib/catalog/shop-profile";

/**
 * The build check, the chat's rebuilds and the page reads are each a long model call, and a
 * Server Action called from a page takes the page's maxDuration. Without this it takes the
 * platform default — ten or fifteen seconds — and is cut off mid-way. See bulk/page.tsx.
 */
export const maxDuration = 300;

/**
 * A read still marked as running long after it could be. Reading happens after the upload has
 * answered, with five minutes to run; a file still "reading…" well past that is one the host cut off,
 * and nothing else ever says so. The stamp is the read's own start, set when it began.
 */
const STALL_MS = 330_000;
const startedAt = (f: { createdAt: Date; readStartedAt: Date | null }) => (f.readStartedAt ?? f.createdAt).getTime();
const stalled = (f: { extractionStatus: string; createdAt: Date; readStartedAt: Date | null }) => f.extractionStatus === "PENDING" && Date.now() - startedAt(f) > STALL_MS;

export default async function BatchPage(props: PageProps<"/batches/[id]">) {
  return guarded(() => renderBatchPage(props));
}

async function renderBatchPage(props: PageProps<"/batches/[id]">) {
  const { id } = await props.params;
  const batch = await prisma.importBatch.findUnique({ where: { id }, include: { supplier: true, files: { orderBy: { createdAt: "asc" } }, instructions: { orderBy: { createdAt: "asc" } }, _count: { select: { products: true } } } });
  if (!batch) notFound();
  const [suppliers, settings, reviewed] = await Promise.all([prisma.supplier.findMany({ orderBy: { name: "asc" } }), getSettings(), reviewedSinceBuilt(id)]);
  const locked = ["EXPORTED", "PUSHED"].includes(batch.status);
  const extracted = batch.files.filter((f) => f.extractionStatus === "DONE");
  const directives = parseDirectives(batch.directives);
  const allNew = directives.allNew;
  // The products, for their page links: asked for here, right after the build, where the person
  // is — the review page asks too, but a step on another page was a step nobody saw.
  const products = batch._count.products > 0
    ? await prisma.product.findMany({ where: { batchId: id }, select: { id: true, title: true, handle: true, productType: true, tags: true, lookupStatus: true, lookupSource: true, colourLinks: true, option1Name: true, option2Name: true, option3Name: true, variants: { select: { id: true, option1Value: true, option2Value: true, option3Value: true }, orderBy: { sortOrder: "asc" } }, images: { select: { id: true, url: true, source: true, validated: true, variantId: true }, orderBy: { position: "asc" } } }, orderBy: { sortOrder: "asc" } })
    : [];
  // A product the shop already lists keeps the page it has — unless every product here is new,
  // which the person has said, and a handle that happens to match is not a listing.
  const inShop = allNew || products.length === 0
    ? new Set<string>()
    : new Set((await prisma.shopListing.findMany({ where: { handle: { in: products.map((p) => p.handle) } }, select: { handle: true } })).map((l) => l.handle));
  // Each new ski's package bindings, picked here as well as on the review page: right after the
  // build is where the person is (asked 2026-10-20). See package-skis.ts.
  const packaging = products.length > 0 ? await packageSkisOf(id, products) : { skis: [], bindings: [] };

  const hasProducts = products.length > 0;
  const troubled = batch.files.some((f) => f.extractionStatus === "FAILED" || stalled(f) || Boolean(f.extractionError));
  const read = batch.files.filter((f) => f.extractionStatus === "DONE").length;
  // What was read: the files, each with how its reading went, and the rows taken from it. Folded,
  // open only when a file needs a person (asked 2026-12-20: drop the file, see the products).
  const filesTable = batch.files.length > 0 && (
    <>
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-[var(--ink-soft)]"><tr><th className="py-1">File</th><th>What it is</th><th>Reading</th><th className="text-right">Lines</th><th /></tr></thead>
        <tbody>
          {batch.files.map((f) => {
            const rows = parseJson<unknown[]>(f.rawRows, []).length;
            return (
              <tr key={f.id} className="border-t border-[var(--line-soft)] align-top">
                <td className="py-2"><div className="font-medium">{f.filename}</div><div className="text-xs text-[var(--ink-soft)]">{(f.sizeBytes / 1024).toFixed(0)} KB · {fmtDate(f.createdAt)}</div></td>
                <td>{f.kind.replace("_", " ").toLowerCase()}</td>
                <td>
                  <Badge tone={f.extractionStatus === "DONE" ? "success" : f.extractionStatus === "FAILED" || stalled(f) ? "danger" : "warning"}>{f.extractionStatus === "PENDING" ? (stalled(f) ? "ran out of time" : "reading…") : f.extractionStatus === "DONE" ? "read" : f.extractionStatus.toLowerCase()}</Badge>
                  {stalled(f) && <div className="mt-1 max-w-md whitespace-normal text-xs text-amber-800">The reading was cut off before it finished. Read again gives it another go.</div>}
                  {f.extractionError && <div className="mt-1 max-w-md whitespace-normal text-xs text-amber-800">{f.extractionError}</div>}
                </td>
                <td className="text-right">{rows}</td>
                <td className="text-right"><div className="flex items-center justify-end gap-2">{(f.extractionStatus === "FAILED" || stalled(f)) && !locked && <RetryExtractionButton fileId={f.id} />}{!locked && <DeleteFileButton fileId={f.id} />}</div></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {batch.files.filter((f) => f.extractionStatus === "DONE").map((f) => (
        <ExtractedRows
          key={f.id}
          filename={f.filename}
          headers={parseJson<string[]>(f.headers, [])}
          rows={parseJson<Record<string, string>[]>(f.rawRows, [])}
        />
      ))}
    </>
  );
  const uploader = locked ? <Empty>These products have been sent; the files are kept as they were.</Empty> : <UploadPanel batchId={id} maxBytes={process.env.VERCEL ? undefined : 2 * 1024 * 1024 * 1024} aiEnabled={settings ? aiAvailable() : false} hasProducts={hasProducts} reading={batch.files.filter((f) => f.extractionStatus === "PENDING" && !stalled(f)).length} pendingSince={batch.files.filter((f) => f.extractionStatus === "PENDING" && !stalled(f)).map(startedAt)} allNew={allNew} buildNow={batch._count.products === 0 && !batch.files.some((f) => f.extractionStatus === "PENDING" && !stalled(f)) && batch.files.some((f) => f.extractionStatus === "DONE" && !["SPEC_SHEET", "PRODUCT_PHOTO", "SHOP_EXPORT"].includes(f.detectedKind ?? f.kind))} retryable={batch.files.filter((f) => !locked && (stalled(f) || (f.extractionStatus === "FAILED" && ranOutOfTime(f.extractionError)))).map((f) => ({ id: f.id, filename: f.filename }))} />;
  const chat = (
    <InstructionChat
      batchId={id}
      locked={locked}
      aiEnabled={aiAvailable()}
      directives={describeDirectives(parseDirectives(batch.directives))}
      allNew={allNew}
      initial={batch.instructions.map((m) => ({ id: m.id, role: m.role, body: m.body, createdAt: m.createdAt.toISOString() }))}
    />
  );

  return (
    <>
      <PageHeader
        title={batch.name}
        subtitle={<>{batch.supplier?.name ?? "No supplier"} · <Badge tone={statusTone(batch.status)}>{statusLabel(batch.status)}</Badge></>}
        actions={<>
          {batch._count.products === 0 && extracted.length > 0 && !locked && <BuildProductsButton batchId={id} />}
          <DeleteBatchButton batchId={id} disabled={batch.status === "PUSHED"} />
        </>}
      />
      <Steps batchId={id} current="upload" status={batch.status} />
      <FirstInvoiceNote stage="upload" batchName={batch.name} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6">
          {hasProducts ? (
            <>
              <BuildCheck batchId={id} needed={!reviewed} aiEnabled={aiAvailable()} locked={locked} />
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-[var(--line)] bg-[var(--rubin-tint)] px-5 py-4">
                <div>
                  <div className="text-[15px] font-semibold">{products.length} product{products.length === 1 ? "" : "s"} built from {read === 1 ? "the file" : `${read} files`}.</div>
                  <div className="text-[13px] text-[var(--ink-soft)]">Everything can be changed on the next page.</div>
                </div>
                <LinkButton href={`/batches/${id}/review`} variant="primary">Check the products →</LinkButton>
              </div>
              <LinksPanel
                batchId={id}
                locked={locked}
                products={products.map((p) => ({ id: p.id, title: p.title, handle: p.handle, url: ["LINKED", "RELINKED", "LINK_FAILED", "PAGE", "PAGE_UNSURE"].includes(p.lookupStatus) ? p.lookupSource : "", status: p.lookupStatus, inShop: inShop.has(p.handle), colours: coloursOfProduct(p), colourLinks: colourLinksOf(p.colourLinks), pictures: pictureRows(p, p.images) }))}
              />
              {packaging.skis.length > 0 && <PackagesPanel batchId={id} locked={locked} skis={packaging.skis} bindings={packaging.bindings} />}
              <Details summary="Which products to build" hint={directives.types.length > 0 || directives.skip.length > 0 ? "some left out" : "all of them"}>
                <div className="space-y-6">
                  <TypeList batchId={id} locked={locked} built={products.map((p) => p.productType)} seen={directives.typesSeen} chosen={directives.types} />
                  <BuildList batchId={id} locked={locked} built={products.map((p) => ({ title: p.title, handle: p.handle }))} skipped={directives.skip} />
                </div>
              </Details>
              <Details summary="Anything to say about this invoice?" hint={batch.instructions.length > 0 ? `${batch.instructions.length} note${batch.instructions.length === 1 ? "" : "s"}` : "the brand, a tag, a discount"}>{chat}</Details>
              <Details summary="The files" hint={`${read} read`} open={troubled}>
                <div className="space-y-4">{uploader}{filesTable}</div>
              </Details>
            </>
          ) : (
            <>
              <Card title="The invoice">
                {uploader}
                {filesTable && <Details summary="What was read" hint={`${batch.files.length} file${batch.files.length === 1 ? "" : "s"}`} open={troubled} className="mt-4 !shadow-none">{filesTable}</Details>}
              </Card>
              <Details summary="Anything to say about this invoice?" hint={batch.instructions.length > 0 ? `${batch.instructions.length} note${batch.instructions.length === 1 ? "" : "s"}` : "the brand, a tag, a discount"}>{chat}</Details>
            </>
          )}
        </div>
        <NextStep href={`/batches/${id}/review`} label="Next: Check the products" disabledWhy={products.length === 0 ? "The products are built once the invoice is read." : undefined} />
        <div className="space-y-6">
          <Details summary="Currency, tax and freight" hint={`Only if this invoice is not in plain ${homeCurrency()}.`}>
            <BatchSettingsForm
              batch={{ id: batch.id, supplierId: batch.supplierId, currency: batch.currency, fxRateToHome: batch.fxRateToHome, gstTreatment: batch.gstTreatment, freightTotalHome: batch.freightTotalHome, freightMode: batch.freightMode, splitExportBy: batch.splitExportBy, builtBy: batch.builtBy, notes: batch.notes ?? "" }}
              suppliers={suppliers.map((s) => ({ id: s.id, name: s.name }))}
              disabled={locked}
              home={homeCurrency()}
            />
          </Details>
        </div>
      </div>
    </>
  );
}
