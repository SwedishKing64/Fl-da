/**
 * Everything a shop has put into Snaben, as one zip to download: the database as it stands,
 * every invoice and photo it read, every export it made, every Prices and stock and Bills
 * file, and the rules file that Teach Snaben would download. A shop that leaves, or that only
 * wants a copy of its own, never has to ask anyone for its data.
 *
 * The database goes in whole on a copy that keeps it in a file (SQLite, the desktop app): a
 * consistent copy made with VACUUM INTO into a temporary file that is removed as soon as it is
 * read. A hosted copy on Postgres has no file to give; the README says so, and the rules file
 * and the documents are what it holds.
 *
 * Pictures a brand page gave are left out: they are the brand's, they are big, and the ones a
 * shop kept are on its Shopify store.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import JSZip from "jszip";
import { prisma } from "./db";
import { sqliteFile } from "./backup";
import { readFile } from "./storage";
import { readExportFile } from "./pipeline";
import { buildRulesFile } from "./rules-build";
import { shopName } from "./shop-profile";

export interface Everything {
  filename: string;
  zip: Buffer;
  /** How many files went in, and the ones that could not be read, by the path they would have had. */
  files: number;
  missing: string[];
}

/** A path piece safe in a zip and on every desktop: no separators, no control characters, no leading dots, not too long. */
export function safeSegment(text: string, fallback = "file"): string {
  const cleaned = text
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+/, "")
    .slice(0, 80)
    .trim();
  return cleaned || fallback;
}

/** `2026-12-22` for a date, in local time: the day the shop saw it as. */
export function dayOf(when: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${when.getFullYear()}-${pad(when.getMonth() + 1)}-${pad(when.getDate())}`;
}

/** `invoices/2026-12-22 Winter order/order.pdf`: one folder per batch, dated so they sort. */
export function zipPath(folder: string, when: Date, group: string, filename: string): string {
  return `${folder}/${dayOf(when)} ${safeSegment(group, "batch")}/${safeSegment(filename)}`;
}

/** The zip's own name. */
export function everythingFilename(shop: string, when = new Date()): string {
  return `snaben-everything-${safeSegment(shop, "shop").replace(/\s+/g, "-").toLowerCase()}-${dayOf(when)}.zip`;
}

/** The whole database, copied consistently while the app runs, or null on a copy whose database is a server. */
async function databaseCopy(): Promise<Buffer | null> {
  if (!sqliteFile()) return null;
  const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "snaben-everything-")), "floda.db");
  try {
    await prisma.$executeRawUnsafe(`VACUUM INTO '${tmp.replace(/'/g, "''")}'`);
    return fs.readFileSync(tmp);
  } finally {
    fs.rmSync(path.dirname(tmp), { recursive: true, force: true });
  }
}

/** What the zip holds, for the shop and for whoever opens it years later. */
export function readme(opts: { shop: string; when: Date; database: boolean; files: number; missing: string[] }): string {
  const lines = [
    `Everything ${opts.shop || "this shop"} put into Snaben, downloaded ${opts.when.toLocaleString("en-AU", { dateStyle: "long", timeStyle: "short" })}.`,
    "",
    opts.database
      ? "database/floda.db     The whole database as it stood: every batch, product, supplier layout, rule and setting. Snaben opens it (Settings > Backups > Restore), and any SQLite tool reads it. Passwords are hashed; the store connection is sealed to the computer it was made on."
      : "database/             Not included: this copy keeps its database on a server, which the host backs up. The rules file below carries what the shop taught Snaben.",
    "rules/snaben-rules.json  Everything the shop taught Snaben, as the file Teach Snaben downloads. Load it on another copy to carry the teaching over.",
    "invoices/             Every document read, one folder per batch, dated.",
    "exports/              Every export made for the store, one folder per batch, dated.",
    "prices-and-stock/     Every updated export saved by Prices and stock.",
    "bills/                Every bills sheet made for QuickBooks.",
    "",
    `${opts.files} file${opts.files === 1 ? "" : "s"} in all. Pictures from brands' pages are not here: the ones the shop kept are on its store.`,
  ];
  if (opts.missing.length) {
    lines.push("", "These could not be read when the zip was made and are not in it:", ...opts.missing.map((m) => `  ${m}`));
  }
  return lines.join("\n") + "\n";
}

/** The zip, built in memory. Admins only, at the route. */
export async function buildEverything(when = new Date()): Promise<Everything> {
  const zip = new JSZip();
  const missing: string[] = [];
  let files = 0;
  const shop = shopName();

  const db = await databaseCopy();
  if (db) {
    zip.file("database/floda.db", db);
    files++;
  }

  const rules = await buildRulesFile();
  zip.file("rules/snaben-rules.json", JSON.stringify(rules, null, 2));
  files++;

  const sources = await prisma.sourceFile.findMany({ include: { batch: { select: { name: true, createdAt: true } } }, orderBy: { createdAt: "asc" } });
  for (const s of sources) {
    const at = zipPath("invoices", s.batch.createdAt, s.batch.name, s.filename);
    try {
      zip.file(at, await readFile(s.storagePath));
      files++;
    } catch {
      missing.push(at);
    }
  }

  const exports = await prisma.exportFile.findMany({ include: { batch: { select: { name: true, createdAt: true } } }, orderBy: { createdAt: "asc" } });
  for (const e of exports) {
    const at = zipPath("exports", e.batch.createdAt, e.batch.name, e.filename);
    const file = await readExportFile(e.id);
    if (file.ok) {
      zip.file(at, file.content);
      files++;
    } else missing.push(at);
  }

  const runFiles = await prisma.workRunFile.findMany({ include: { run: { select: { kind: true, title: true, createdAt: true } } }, orderBy: { createdAt: "asc" } });
  for (const f of runFiles) {
    zip.file(zipPath(f.run.kind === "BILLS" ? "bills" : "prices-and-stock", f.run.createdAt, f.run.title, f.filename), f.content);
    files++;
  }

  zip.file("README.txt", readme({ shop, when, database: Boolean(db), files, missing }));
  const out = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE", compressionOptions: { level: 6 } });
  return { filename: everythingFilename(shop, when), zip: out, files, missing };
}
