/**
 * What a file really is, from its first bytes, against what its name says.
 *
 * A supplier's "invoice.pdf" that is not a PDF is a mistake or an attack; either way the PDF
 * reader should not see it. The check is deliberately loose about text: a CSV is anything that
 * reads as text without NUL bytes.
 */
export type FileClass = "pdf" | "zip" | "image" | "text" | "unknown";

/** The class the bytes say. */
export function classOfBytes(buf: Buffer): FileClass {
  if (buf.length >= 5 && buf.subarray(0, 5).toString("latin1") === "%PDF-") return "pdf";
  if (buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05 || buf[2] === 0x07)) return "zip";
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image"; // JPEG
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image"; // PNG
  if (buf.length >= 6 && /^GIF8[79]a$/.test(buf.subarray(0, 6).toString("latin1"))) return "image";
  if (buf.length >= 12 && buf.subarray(0, 4).toString("latin1") === "RIFF" && buf.subarray(8, 12).toString("latin1") === "WEBP") return "image";
  if (buf.length >= 12 && buf.subarray(4, 8).toString("latin1") === "ftyp") return "image"; // HEIC/HEIF/AVIF
  if (buf.length >= 4 && (buf.subarray(0, 4).toString("latin1") === "II*\0" || buf.subarray(0, 4).toString("latin1") === "MM\0*")) return "image"; // TIFF
  if (buf.length >= 2 && buf[0] === 0x42 && buf[1] === 0x4d) return "image"; // BMP
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))) return "zip"; // old Office (.xls) — read by the same workbook reader
  const head = buf.subarray(0, Math.min(buf.length, 8192));
  if (head.length === 0) return "text";
  let nul = 0;
  for (const b of head) if (b === 0) nul++;
  if (nul === 0) return "text";
  // UTF-16 text has a NUL every other byte, all on the same side; anything else with NULs is binary.
  let even = 0;
  for (let i = 0; i < head.length; i += 2) if (head[i] === 0) even++;
  const oneSide = Math.max(even, nul - even);
  if (nul > head.length / 3 && nul < (head.length * 2) / 3 && oneSide >= nul * 0.95) return "text";
  return "unknown";
}

/** The picture type the bytes are, for the kinds a product listing takes; null for anything else. */
export function imageTypeOf(buf: Buffer): "image/jpeg" | "image/png" | "image/gif" | "image/webp" | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.length >= 6 && /^GIF8[79]a$/.test(buf.subarray(0, 6).toString("latin1"))) return "image/gif";
  if (buf.length >= 12 && buf.subarray(0, 4).toString("latin1") === "RIFF" && buf.subarray(8, 12).toString("latin1") === "WEBP") return "image/webp";
  return null;
}

/** The class the name claims, or null when the name says nothing we check. */
export function classOfName(filename: string): FileClass | null {
  const ext = (filename.toLowerCase().match(/\.([a-z0-9]+)$/) ?? [])[1] ?? "";
  if (ext === "pdf") return "pdf";
  if (["zip", "xlsx", "xlsm", "xls", "numbers", "docx"].includes(ext)) return "zip";
  if (["jpg", "jpeg", "png", "gif", "webp", "heic", "heif", "avif", "tif", "tiff", "bmp"].includes(ext)) return "image";
  if (["csv", "tsv", "txt", "md", "json", "xml", "html", "htm"].includes(ext)) return "text";
  return null;
}

/** Why the file may not be read as what its name says, or null when it may. */
export function mismatch(filename: string, buf: Buffer): string | null {
  const claimed = classOfName(filename);
  if (!claimed) return null;
  const real = classOfBytes(buf);
  if (real === claimed) return null;
  // A spreadsheet saved as .csv but really an .xlsx reads fine by the workbook reader; let it through.
  if (claimed === "text" && real === "zip") return null;
  const said = { pdf: "a PDF", zip: "a spreadsheet or zip", image: "a picture", text: "a text file", unknown: "a file Snaben can read" }[claimed];
  return `${filename} is not ${said} inside, whatever its name says, so it was not read.`;
}
