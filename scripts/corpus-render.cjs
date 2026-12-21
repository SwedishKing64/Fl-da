/**
 * Render the synthetic corpus's CSV invoices as the PDFs and photos suppliers actually send.
 *
 *   node scripts/corpus-render.cjs            # writes <name>-pdf.pdf and <name>-photo.jpg beside each CSV
 *
 * Each CSV in samples/corpus is laid out as a printed invoice (letterhead, table, totals), saved
 * once as a text PDF and once as a picture of the page at a slight angle, the way a phone
 * photographs a sheet on a counter. The answer key is copied with its kind set to "pdf" or
 * "photo", so the eval scores the same lines through the PDF and photo readers. Needs Playwright
 * with Chromium on the machine (it is not a dependency of the app); the files it writes are
 * committed, so nothing here runs in CI.
 */
/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node script, run by hand */
const fs = require("node:fs");
const path = require("node:path");

const DIR = process.argv[2] || path.join(__dirname, "..", "samples", "corpus");

function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const SUPPLIERS = { bike: "Northside Cycle Supply", clothing: "Harbour Apparel Wholesale", general: "Field & Hearth Distribution", outdoor: "Ridgeline Outdoor Co.", snow: "Alpine Ridge Sports", surf: "Southern Swell Wetsuits" };

function invoiceHtml(name, rows, trade, n) {
  const [header, ...body] = rows;
  const numeric = header.map((_, i) => body.every((r) => !r[i] || /^[\d.,\s-]+$/.test(r[i])));
  const supplier = SUPPLIERS[trade] || "Sample Supplier Pty Ltd";
  const cells = (r, tag) => r.map((c, i) => `<${tag} class="${numeric[i] ? "num" : ""}">${esc(c)}</${tag}>`).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  @page { size: A4; margin: 18mm; }
  body { font: 11pt/1.35 Helvetica, Arial, sans-serif; color: #111; margin: 0; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #111; padding-bottom: 8px; margin-bottom: 14px; }
  .head h1 { font-size: 18pt; margin: 0 0 2px; letter-spacing: 0.5px; }
  .head .meta { text-align: right; font-size: 10pt; }
  .head .meta b { display: block; font-size: 14pt; }
  table { border-collapse: collapse; width: 100%; font-size: 10pt; }
  th { text-align: left; border-bottom: 1px solid #111; padding: 4px 6px; font-weight: 600; white-space: nowrap; }
  td { border-bottom: 1px solid #ddd; padding: 4px 6px; vertical-align: top; }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
  .foot { margin-top: 14px; font-size: 9pt; color: #444; }
  </style></head><body>
  <div class="head"><div><h1>${esc(supplier)}</h1><div>12 Example Street, Sample Town NSW 2000 · ABN 12 345 678 901</div><div>Ship to: Sample Shop, 4 Main Road, Hilltop</div></div>
  <div class="meta"><b>TAX INVOICE</b>No. INV-${String(2600 + n).padStart(5, "0")}<br>Date: 20 Dec 2026<br>Terms: 30 days</div></div>
  <table><thead><tr>${cells(header, "th")}</tr></thead><tbody>${body.map((r) => `<tr>${cells(r, "td")}</tr>`).join("")}</tbody></table>
  <div class="foot">Prices are wholesale, excluding GST. RRP is the recommended retail price including GST. Please quote the invoice number on payment. ${esc(name)}</div>
  </body></html>`;
}

async function main() {
  const { chromium } = require("playwright");
  const browser = await chromium.launch({ args: ["--no-proxy-server"] });
  const page = await browser.newPage({ viewport: { width: 1240, height: 1754 }, deviceScaleFactor: 1 });
  const csvs = fs.readdirSync(DIR).filter((f) => f.endsWith(".csv")).sort();
  let n = 0;
  for (const f of csvs) {
    const base = path.basename(f, ".csv");
    const keyPath = path.join(DIR, `${base}.key.json`);
    if (!fs.existsSync(keyPath)) continue;
    const key = JSON.parse(fs.readFileSync(keyPath, "utf8"));
    const rows = parseCsv(fs.readFileSync(path.join(DIR, f), "utf8"));
    const html = invoiceHtml(f, rows, key.trade, ++n);
    await page.setContent(html, { waitUntil: "load" });
    await page.pdf({ path: path.join(DIR, `${base}-pdf.pdf`), format: "A4", printBackground: true });
    fs.writeFileSync(path.join(DIR, `${base}-pdf.key.json`), JSON.stringify({ ...key, kind: "pdf" }, null, 2) + "\n");
    // The photo: the same page on a counter, a little off square, warm light, a soft shadow.
    await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
      html, body { margin: 0; background: #b9ae9c; }
      .table { width: 1240px; height: 1754px; background: radial-gradient(ellipse at 30% 20%, #cfc5b3, #9d917e); display: flex; align-items: center; justify-content: center; }
      .sheet { width: 960px; height: 1360px; background: #fbfaf6; box-shadow: 0 18px 40px rgba(0,0,0,0.35); transform: rotate(-2.2deg); overflow: hidden; filter: contrast(0.96) brightness(0.98) sepia(0.08); }
      iframe { border: 0; width: 960px; height: 1360px; }
    </style></head><body><div class="table"><div class="sheet"><iframe srcdoc="${esc(html).replace(/"/g, "&quot;")}"></iframe></div></div></body></html>`, { waitUntil: "load" });
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(DIR, `${base}-photo.jpg`), type: "jpeg", quality: 72 });
    fs.writeFileSync(path.join(DIR, `${base}-photo.key.json`), JSON.stringify({ ...key, kind: "photo" }, null, 2) + "\n");
    console.log(`${f} → ${base}-pdf.pdf, ${base}-photo.png`);
  }
  await browser.close();
}

main().catch((err) => { console.error(err); process.exit(1); });
