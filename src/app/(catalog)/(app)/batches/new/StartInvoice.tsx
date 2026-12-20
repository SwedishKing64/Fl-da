"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { startBatchAction } from "@/app/(catalog)/actions";
import { filesFromDrop, filesFromPicker } from "@/app/(catalog)/dropped-files";
import { fitsUpload, shrinkAll, tooBig } from "@/app/(catalog)/shrink";
import { Alert, Button, Details, Field, INPUT, cx } from "@/app/(catalog)/ui";
import { CURRENCIES } from "@/lib/catalog/types";

interface SupplierOpt { id: string; name: string; defaultCurrency: string; defaultGstTreatment: string }

/**
 * A batch's name, read off its files: the first file that is not a picture, without its
 * extension, its dashes and underscores as spaces. "Fellside-Outdoor-Supply-invoice-10482.csv"
 * becomes "Fellside Outdoor Supply invoice 10482". Nothing is asked.
 */
export function nameFromFiles(files: Array<{ name: string }>): string {
  const doc = files.find((f) => !/\.(jpe?g|png|heic|heif|webp|gif)$/i.test(f.name)) ?? files[0];
  if (!doc) return "";
  return doc.name.replace(/\.[a-z0-9]{1,5}$/i, "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}

/**
 * Starting an invoice is dropping it (asked 2026-12-20). One drop zone; the batch is made and
 * named from the files, they go up, and the batch page takes over with the reading. The old
 * form's fields, for the invoice that is not in the shop's currency or carries freight, sit in a
 * fold underneath, and are sent along with the drop when opened.
 */
export function StartInvoice({ suppliers, fxRates, home, maxBytes }: { suppliers: SupplierOpt[]; fxRates: Record<string, number>; home: string; maxBytes?: number }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The fold's fields. Empty means the default: the shop's currency, no freight, one file per brand.
  const [name, setName] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [newSupplierName, setNewSupplierName] = useState("");
  const [currency, setCurrency] = useState(home);
  const [gst, setGst] = useState("EXCLUSIVE");
  const [fx, setFx] = useState(1);
  const [freight, setFreight] = useState("0");
  const [freightMode, setFreightMode] = useState("PER_UNIT");

  const pickSupplier = (id: string) => {
    setSupplierId(id);
    const s = suppliers.find((x) => x.id === id);
    if (s) { setCurrency(s.defaultCurrency); setGst(s.defaultGstTreatment); setFx(s.defaultCurrency === home ? 1 : fxRates[s.defaultCurrency] ?? 1); }
  };

  async function start(chosen: FileList | File[]) {
    const picked = Array.from(chosen);
    if (picked.length === 0 || busy) return;
    setError(null);
    setBusy("Getting the files ready…");
    const { files } = await shrinkAll(picked);
    const over = files.find((f) => (maxBytes ? f.size > maxBytes : !fitsUpload(f.size)));
    if (over) { setError(tooBig(over, over.size)); setBusy(null); return; }
    setBusy("Starting…");
    const made = await startBatchAction({ name: name.trim() || nameFromFiles(files), supplierId: supplierId || null, newSupplierName, currency, gstTreatment: gst, fxRateToHome: fx, freightTotalHome: Number(freight) || 0, freightMode, splitExportBy: "BRAND" });
    if (!made.ok) { setError(made.error); setBusy(null); return; }
    const id = made.data!.id;
    setBusy("Sending the files…");
    setProgress(0);
    const form = new FormData();
    form.set("kind", "AUTO");
    form.set("autoMap", "1");
    for (const f of files) form.append("files", f);
    try {
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", `/api/catalog/batches/${id}/upload`);
        xhr.upload.onprogress = (e) => { if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100)); };
        xhr.upload.onload = () => setProgress(100);
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) return resolve();
          let said = `The files could not be sent (HTTP ${xhr.status}).`;
          try { said = JSON.parse(xhr.responseText).error ?? said; } catch { if (xhr.status === 413) said = "The files are too big to send at once. Try them one at a time."; }
          reject(new Error(said));
        };
        xhr.onerror = () => reject(new Error("The connection dropped before the files finished sending."));
        xhr.send(form);
      });
    } catch (err) {
      // The batch exists and is empty; its own page has the drop zone to try again from.
      setError(`${err instanceof Error ? err.message : String(err)} The invoice was started without its files: drop them again on its page.`);
      setBusy(null); setProgress(null);
      router.push(`/batches/${id}`);
      return;
    }
    setBusy("Reading…");
    router.push(`/batches/${id}`);
  }

  return (
    <div className="max-w-2xl space-y-4">
      <div
        className={cx("dropzone", active && "active")}
        onDragOver={(e) => { e.preventDefault(); setActive(true); }}
        onDragLeave={() => setActive(false)}
        onDrop={(e) => { e.preventDefault(); setActive(false); const dt = e.dataTransfer; void filesFromDrop(dt).then((files) => start(files)); }}
      >
        <div className="text-[15px] font-semibold text-[var(--ink)]">{busy ?? "Drop the invoice here"}</div>
        <div className="mt-1 text-xs">A PDF, a spreadsheet or a photo. An order confirmation works too.</div>
        <div className="mt-3">
          <Button size="sm" variant="primary" onClick={() => inputRef.current?.click()} disabled={busy !== null}>Choose the file</Button>
          <Button size="sm" variant="ghost" className="ml-2" onClick={() => folderRef.current?.click()} disabled={busy !== null} title="A supplier's folder: the invoice with its pictures and spec sheets, all at once">Choose a folder</Button>
          <input ref={inputRef} type="file" multiple className="hidden" onChange={(e) => e.target.files && start(e.target.files)} />
          <input ref={folderRef} type="file" className="hidden" {...({ webkitdirectory: "", directory: "" } as Record<string, string>)} onChange={(e) => { const files = filesFromPicker(e.target.files); e.target.value = ""; if (files.length) void start(files); }} />
        </div>
        {progress !== null && (
          <div className="mx-auto mt-4 w-full max-w-sm">
            <div className="h-2 overflow-hidden rounded-full bg-neutral-200"><div className="rubin-gradient h-full rounded-full transition-[width] duration-200 ease-out" style={{ width: `${progress}%` }} /></div>
          </div>
        )}
      </div>
      {error && <Alert tone="danger">{error}</Alert>}
      <Details summary="Not in your currency, or freight to add?" hint="only if the invoice is unusual">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" hint="Otherwise the file's name." className="sm:col-span-2"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Fellside winter order" className={INPUT} /></Field>
          <Field label="Supplier">
            <select value={supplierId} onChange={(e) => pickSupplier(e.target.value)} className={INPUT}>
              <option value="">Read it off the invoice</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </Field>
          {!supplierId && <Field label="Or a new supplier's name"><input value={newSupplierName} onChange={(e) => setNewSupplierName(e.target.value)} className={INPUT} placeholder="e.g. Fellside Outdoor Supply" /></Field>}
          <Field label="The invoice is in">
            <select value={currency} onChange={(e) => { setCurrency(e.target.value); setFx(e.target.value === home ? 1 : fxRates[e.target.value] ?? 1); }} className={INPUT}>
              {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          {currency !== home && <Field label={`One ${currency} is`} hint={`in ${home}`}><input type="number" step="0.0001" min="0.0001" value={fx} onChange={(e) => setFx(Number(e.target.value))} className={INPUT} /></Field>}
          <Field label="Tax on the cost prices">
            <select value={gst} onChange={(e) => setGst(e.target.value)} className={INPUT}>
              <option value="EXCLUSIVE">Added on top</option>
              <option value="INCLUSIVE">Already included</option>
              <option value="NONE">None (overseas supplier)</option>
            </select>
          </Field>
          <Field label={`Freight for the whole order (${home})`}><input type="number" step="0.01" min="0" value={freight} onChange={(e) => setFreight(e.target.value)} className={INPUT} /></Field>
          {Number(freight) > 0 && <Field label="Spread it">
            <select value={freightMode} onChange={(e) => setFreightMode(e.target.value)} className={INPUT}>
              <option value="PER_UNIT">Evenly per item</option>
              <option value="BY_VALUE">By each item&rsquo;s cost</option>
            </select>
          </Field>}
        </div>
        <p className="mt-3 text-xs text-[var(--ink-soft)]">All of this can be changed on the invoice&rsquo;s page later.</p>
      </Details>
    </div>
  );
}
