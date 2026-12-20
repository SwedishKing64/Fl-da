"use client";

import { useEffect, useRef, useState } from "react";
import { addPictureLinkAction, removeImageAction } from "@/app/(catalog)/actions";
import { looksLikePage, type PictureRow } from "@/lib/catalog/picture-links";

/**
 * A box for each picture the shop wants on a product, beside the box for its page (asked
 * 2026-12-20). Paste a picture's link and it is kept at once; another empty box is always there
 * for the next one, and "Another picture" adds more. A product in several colours can have each
 * picture marked as one colour's, so that colour's variants show it. The pictures already on the
 * product, from its page or added here, are listed above the boxes and can be taken off.
 */
interface Box { key: number; text: string; colour: string; said?: { tone: "ok" | "warn" | "bad"; text: string }; busy?: boolean }

/** A picture as a tile; one that will not load here shows a frame instead of a broken image (the error can fire before hydration, so the loaded state is checked too). */
function Thumb({ url }: { url: string }) {
  const ref = useRef<HTMLImageElement>(null);
  const [broken, setBroken] = useState(false);
  useEffect(() => { const el = ref.current; if (el && el.complete && el.naturalWidth === 0) setBroken(true); }, [url]);
  if (broken) return <span className="grid h-14 w-14 place-items-center rounded-md border border-dashed border-[var(--line)] bg-white text-center text-[10px] leading-tight text-[var(--ink-soft)]" title="The picture did not load here; check it opens in a browser">no<br />preview</span>;
  // eslint-disable-next-line @next/next/no-img-element -- brand CDN hosts are arbitrary
  return <img ref={ref} src={url} alt="" onError={() => setBroken(true)} className="h-14 w-14 rounded-md border border-[var(--line-soft)] bg-white object-cover" />;
}

const INPUT = "w-full rounded-lg border border-[var(--line)] bg-white px-3 py-1.5 text-sm outline-none focus:border-[var(--violet)] focus:ring-2 focus:ring-[var(--violet-soft)] disabled:bg-neutral-50";

export function PictureBoxes({ productId, pictures, colours, locked, onChanged, boxes: startBoxes = 1, pageBoxAbove = true }: {
  productId: string;
  pictures: PictureRow[];
  colours: string[];
  locked: boolean;
  /** Told after a picture is added or taken off, for a page that holds the product elsewhere too. */
  onChanged?: () => void | Promise<void>;
  /** How many empty boxes to start with. */
  boxes?: number;
  /** Whether the product's page box sits above these, as on the batch page; the drawer has none. */
  pageBoxAbove?: boolean;
}) {
  const [rows, setRows] = useState<PictureRow[]>(pictures);
  const [boxes, setBoxes] = useState<Box[]>(() => Array.from({ length: Math.max(1, startBoxes) }, (_, i) => ({ key: i, text: "", colour: "" })));
  const [nextKey, setNextKey] = useState(Math.max(1, startBoxes));
  const [removing, setRemoving] = useState<string | null>(null);

  const patch = (key: number, change: Partial<Box>) => setBoxes((b) => b.map((x) => (x.key === key ? { ...x, ...change } : x)));
  const addBox = () => { setBoxes((b) => [...b, { key: nextKey, text: "", colour: "" }]); setNextKey((k) => k + 1); };

  /** The link in a box, kept: the box empties for the next picture, and the picture joins the list. */
  async function keep(box: Box, pasted?: string) {
    const text = (pasted ?? box.text).trim();
    if (!text || box.busy) return;
    patch(box.key, { busy: true, text, said: { tone: "ok", text: "Keeping the picture…" } });
    const r = await addPictureLinkAction(productId, text, box.colour);
    if (!r.ok) { patch(box.key, { busy: false, said: { tone: "bad", text: r.error } }); return; }
    setRows((rs) => [...rs, { id: r.data!.id, url: r.data!.url, source: "MANUAL", validated: r.data!.validated, colour: r.data!.colour }]);
    patch(box.key, {
      busy: false, text: "",
      said: r.data!.validated
        ? { tone: "ok", text: `Kept${r.data!.colour ? `, for ${r.data!.colour}` : ""}.` }
        : { tone: "warn", text: `Kept, but it could not be fetched just now (${r.data!.reason ?? "unreachable"}). Shopify fetches it when the product is sent; check it opens in a browser.` },
    });
    await onChanged?.();
  }

  async function takeOff(id: string) {
    setRemoving(id);
    const r = await removeImageAction(id);
    if (r.ok) setRows((rs) => rs.filter((x) => x.id !== id));
    setRemoving(null);
    await onChanged?.();
  }

  const pastedLink = (e: React.ClipboardEvent) => {
    const text = e.clipboardData.getData("text").trim();
    return /^https?:\/\/\S+$/i.test(text) ? text : null;
  };

  return (
    <div className="mt-2 rounded-lg border border-[var(--line-soft)] bg-[var(--canvas)] p-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-soft)]">Pictures · one link each{rows.length > 0 && <span className="ml-1 font-normal normal-case tracking-normal">· {rows.length} on the product</span>}</div>
        {!locked && <button type="button" className="text-xs font-medium text-[var(--violet)] underline-offset-2 hover:underline" onClick={addBox}>+ Another picture</button>}
      </div>
      {rows.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {rows.map((img) => (
            <li key={img.id} className="group relative" title={`${img.url}${img.colour ? ` · ${img.colour}` : ""}${img.source === "MANUAL" ? " · pasted" : img.source === "SUPPLIER" ? " · from the page or the supplier" : ""}`}>
              <Thumb url={img.url} />
              {img.colour && <span className="absolute inset-x-0 bottom-0 truncate rounded-b-md bg-black/55 px-1 text-[10px] leading-4 text-white">{img.colour}</span>}
              {!img.validated && <span className="absolute left-0.5 top-0.5 rounded bg-amber-500 px-1 text-[9px] font-semibold leading-3 text-white" title="Could not be fetched when checked">?</span>}
              {!locked && <button type="button" aria-label="Take this picture off" disabled={removing === img.id} onClick={() => void takeOff(img.id)} className="absolute -right-1.5 -top-1.5 hidden h-5 w-5 place-items-center rounded-full bg-white text-[11px] text-red-700 shadow group-hover:grid group-focus-within:grid">✕</button>}
            </li>
          ))}
        </ul>
      )}
      {!locked && (
        <ul className="mt-2 space-y-1.5">
          {boxes.map((box) => (
            <li key={box.key}>
              <div className="flex gap-1.5">
                <input
                  id={`picture-${productId}-${box.key}`}
                  type="url"
                  inputMode="url"
                  value={box.text}
                  disabled={box.busy}
                  placeholder={rows.length === 0 && box.key === 0 ? "A picture's link, ending in .jpg, .png or .webp" : "Another picture's link"}
                  onChange={(e) => patch(box.key, { text: e.target.value, said: undefined })}
                  onPaste={(e) => { const link = pastedLink(e); if (!link) return; e.preventDefault(); void keep(box, link); }}
                  onBlur={() => void keep(box)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void keep(box); } }}
                  className={INPUT}
                />
                {colours.length > 0 && (
                  <select aria-label="Which colour this picture shows" value={box.colour} disabled={box.busy} onChange={(e) => patch(box.key, { colour: e.target.value })} className="shrink-0 rounded-lg border border-[var(--line)] bg-white px-2 py-1.5 text-xs">
                    <option value="">All colours</option>
                    {colours.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                )}
              </div>
              {box.said && <div className={box.said.tone === "bad" ? "mt-0.5 text-xs text-red-700" : box.said.tone === "warn" ? "mt-0.5 text-xs text-amber-800" : "mt-0.5 text-xs text-[var(--ink-soft)]"}>{box.said.text}</div>}
              {!box.said && box.text.trim() && looksLikePage(box.text.trim()) && <div className="mt-0.5 text-xs text-amber-800">That looks like a page rather than a picture. {pageBoxAbove ? "Pages go in the box above." : "Pages go in the Product pages panel on the batch page."}</div>}
            </li>
          ))}
        </ul>
      )}
      {!locked && rows.length === 0 && boxes.every((b) => !b.text) && (
        <p className="mt-1.5 text-[11.5px] text-[var(--ink-soft)]">Right-click a picture on the brand&rsquo;s website and choose &ldquo;Copy image address&rdquo;, then paste it here. {pageBoxAbove ? "The page's own link above brings its pictures in by itself; these are for the ones you choose." : "The product's page, on the batch page, brings its pictures in by itself; these are for the ones you choose."}</p>
      )}
    </div>
  );
}
