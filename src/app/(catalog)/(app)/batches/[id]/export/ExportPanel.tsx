"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { downloadCsvAction, exportBatchAction, pushBatchAction, reconcileAction, rollbackAction } from "@/app/(catalog)/actions";
import { Alert, Button, Card, Details, fmtDate } from "@/app/(catalog)/ui";
import { csvFilename } from "@/lib/catalog/csv";
import { groupIssues } from "@/lib/catalog/issue-groups";

/** One kind of note, as a short list: each thing wrong once, with how many products it is on. */
function IssueList({ tone, title, lines, review }: { tone: "warning" | "info"; title: string; lines: string[]; review?: string }) {
  if (lines.length === 0) return null;
  const groups = groupIssues(lines);
  return (
    <Alert tone={tone} className="mt-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="font-semibold">{title}</div>
        {review && <a href={review} className="text-xs font-semibold underline">Back to the products →</a>}
      </div>
      <ul className="mt-1.5 space-y-1 text-[13px]">
        {groups.map((g) => (
          <li key={g.message}>
            {g.products.length > 0 ? (
              <details>
                <summary className="cursor-pointer">
                  {g.message} <span className="text-[var(--ink-soft)]">· {g.products.length} product{g.products.length === 1 ? "" : "s"}{g.count > g.products.length ? `, ${g.count} variants` : ""}</span>
                </summary>
                <ul className="mt-1 max-h-40 list-disc overflow-auto pl-5 text-xs">{g.products.map((p) => <li key={p}>{p}</li>)}</ul>
              </details>
            ) : g.message}
          </li>
        ))}
      </ul>
    </Alert>
  );
}

interface ExportFileRow { id: string; filename: string; rowCount: number; sizeBytes: number; partIndex: number; partCount: number; createdAt: string }

/**
 * The last page of an invoice, as one button (asked 2026-12-20).
 *
 * Store connected: "Send to my store as drafts". The check against the shop runs first by itself
 * when it has not, the one question is a confirm dialog, and the file is a fold for the rare day
 * the store is down. No store: "Download the file for Shopify", and the three words of what to do
 * with it. The words export, CSV, push, gate and API are gone from the screen.
 */
export function ExportPanel(props: { batchId: string; status: string; hard: string[]; errors: string[]; warnings: string[]; productCount: number; shopifyConfigured: boolean; reconciled: number; counts: { new: number; variantAdd: number; update: number; ambiguous: number }; isAdmin: boolean; files: ExportFileRow[] }) {
  const { batchId, hard, errors, warnings } = props;
  const router = useRouter();
  const [pending, start] = useTransition();
  // The download gets its own flag. Sharing one `pending` meant any other transition on the page
  // greyed the Download button out and left it reading "Saving…".
  const [downloading, setDownloading] = useState<string | null>(null);
  const [result, setResult] = useState<{ tone: "success" | "danger" | "warning" | "info"; text: string; list?: string[] } | null>(null);
  // What Shopify would reject is repaired on the way out (see repair.ts). What stops the button is
  // having nothing to send. What the file cannot repair is named above the button instead.
  const blocked = props.productCount === 0;
  const toReview = warnings.length + hard.length;
  const sent = props.status === "PUSHED";
  const n = props.productCount;
  const products = `${n} product${n === 1 ? "" : "s"}`;

  /** Save the file from the page, so a failure is on screen rather than a download that does nothing. */
  const doDownload = async (fileId: string, filename: string) => {
    setDownloading(fileId);
    try {
      const r = await downloadCsvAction(fileId);
      if (!r.ok) {
        setResult({ tone: "danger", text: `Could not save ${filename}.`, list: [r.error, "If this keeps happening, use Open next to the file."] });
        return;
      }
      const url = URL.createObjectURL(new Blob([r.data!.text], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = csvFilename(r.data!.filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      // Revoked on the next tick: Safari needs the URL to outlive the click.
      setTimeout(() => URL.revokeObjectURL(url), 0);
      setResult({ tone: "success", text: `Saved ${r.data!.filename}. In Shopify: Products → Import → choose this file.` });
    } catch (err) {
      setResult({ tone: "danger", text: `Could not save ${filename}.`, list: [err instanceof Error ? err.message : String(err), "Use Open next to the file."] });
    } finally {
      setDownloading(null);
    }
  };

  /** Make the file, and when it is one file, save it in the same press. */
  const doExport = () =>
    start(async () => {
      const r = await exportBatchAction(batchId);
      if (r.ok) {
        setResult({
          tone: "success",
          text: `${r.files.length === 1 ? "The file is ready" : `${r.files.length} files are ready`}. In Shopify: Products → Import → choose the file.${r.repairs.length ? ` ${r.repairs.length} small thing${r.repairs.length === 1 ? " was" : "s were"} tidied on the way out:` : ""}`,
          list: r.repairs.slice(0, 30).map((x) => `${x.handle}: ${x.what}`),
        });
        if (r.files.length === 1) void doDownload(r.files[0].id, r.files[0].filename);
      } else setResult({ tone: "danger", text: "The file could not be made:", list: r.errors });
      router.refresh();
    });

  /** The one press: check against the shop if that has not run, ask once, send. */
  const doSend = () =>
    start(async () => {
      let counts = props.counts;
      if (props.reconciled < n) {
        const c = await reconcileAction(batchId);
        if (!c.ok) { setResult({ tone: "danger", text: "Could not check the store first.", list: [c.error] }); return; }
        counts = c.data!;
      }
      const existing = counts.update + counts.variantAdd;
      const lines = [`Send ${products} to your store as drafts?`];
      if (existing > 0) lines.push(`${existing} already exist in the store. Their prices and details are replaced with what is here.`);
      if (counts.ambiguous > 0) lines.push(`${counts.ambiguous} could be one of several store products. They are sent as new ones.`);
      if (toReview > 0) lines.push(`${toReview} thing${toReview === 1 ? " is" : "s are"} left empty, to fill in later.`);
      if (!confirm(lines.join("\n\n"))) return;
      const r = await pushBatchAction(batchId, { confirm: true, overrideWarnings: true });
      setResult(r.ok ? { tone: "success", text: `Sent. ${r.created} new in the store, ${r.updated} updated. They are drafts until you publish them in Shopify.` } : { tone: "danger", text: "Some did not go through:", list: r.errors });
      router.refresh();
    });

  const doRollback = () => {
    if (!confirm("Undo the send? Products it created are deleted from the store and prices it changed are put back.")) return;
    start(async () => {
      const r = await rollbackAction(batchId);
      setResult(r.ok ? { tone: r.data!.errors.length ? "warning" : "success", text: `Undone: ${r.data!.deleted} products removed, ${r.data!.restored} prices put back.`, list: r.data!.errors } : { tone: "danger", text: r.error });
      router.refresh();
    });
  };

  const fileList = props.files.length > 0 && (
    <ul className="divide-y divide-[var(--line-soft)] text-sm">
      {props.files.map((f) => (
        <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
          <div><span className="font-medium">{f.filename}</span><div className="text-xs text-[var(--ink-soft)]">{f.partCount > 1 ? `Part ${f.partIndex} of ${f.partCount} · ` : ""}{f.rowCount} lines · {(f.sizeBytes / 1024).toFixed(0)} KB · {fmtDate(f.createdAt)}</div></div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant={props.shopifyConfigured ? "secondary" : "primary"} icon="⬇️" disabled={downloading === f.id} onClick={() => doDownload(f.id, f.filename)}>{downloading === f.id ? "Saving…" : "Save"}</Button>
            <a href={`/api/catalog/exports/${f.id}`} title="Open the file directly, if Save will not" className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--line)] bg-white px-2.5 py-1 text-xs font-medium underline decoration-[var(--line)] underline-offset-4 transition-all duration-200 hover:bg-neutral-50 hover:decoration-[var(--ink)]">Open</a>
          </div>
        </li>
      ))}
    </ul>
  );

  const fileButton = (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant={props.shopifyConfigured ? "secondary" : "primary"} icon="📄" disabled={pending || blocked} onClick={doExport}>{pending ? "Working…" : props.files.length ? "Make the file again" : "Download the file for Shopify"}</Button>
      {props.files.length > 1 && <span className="text-xs text-[var(--ink-soft)]">One file per brand. Import each one.</span>}
    </div>
  );

  return (
    <div className="space-y-6">
      <Card title={props.shopifyConfigured ? "Send to your store" : "The file for Shopify"}>
        {blocked && <Alert tone="warning">Nothing to send yet.</Alert>}
        {!blocked && toReview + errors.length === 0 && !sent && <Alert tone="success">Everything is ready.</Alert>}
        {sent && <Alert tone="success">Sent to the store. The products are drafts there until you publish them.</Alert>}
        <IssueList tone="warning" title="Have a look at these first" lines={hard} review={`/batches/${batchId}/review`} />
        <IssueList tone="info" title="Tidied for you" lines={errors} />
        <IssueList tone="info" title="Left empty, to fill in later" lines={warnings} />
        {result && <Alert tone={result.tone} className="mt-3"><div>{result.text}</div>{result.list && <ul className="mt-1 list-disc pl-5 text-xs">{result.list.slice(0, 30).map((l, i) => <li key={i}>{l}</li>)}</ul>}</Alert>}

        {props.shopifyConfigured ? (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" icon="🛍️" disabled={pending || blocked || sent} onClick={doSend}>{pending ? "Sending…" : `Send ${products} to my store as drafts`}</Button>
              {sent && props.isAdmin && <Button disabled={pending} onClick={doRollback}>Undo the send</Button>}
            </div>
            {!sent && <p className="text-xs text-[var(--ink-soft)]">Snaben checks the store first, so products already there are updated rather than added twice.</p>}
            <Details summary="Or download a file instead" hint="to import in Shopify yourself">
              <div className="space-y-3">{fileButton}{fileList}</div>
            </Details>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {fileButton}
            {fileList}
            <p className="text-sm">Then in Shopify: <strong>Products → Import</strong> → choose the file. The products arrive as drafts.</p>
            <p className="text-xs text-[var(--ink-soft)]">Connect your store in Settings and this page becomes one button.</p>
          </div>
        )}
      </Card>
    </div>
  );
}
