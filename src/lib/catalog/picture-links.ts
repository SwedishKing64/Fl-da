// Pictures given as links, one box each, beside a product's page (asked 2026-12-20).
//
// A product's page gives its pictures when it is read; a shop that wants a particular picture, or
// has no page to read, pastes each picture's own address instead. Each box is one picture, and
// a picture can be for one colour: it is then tied to that colour's first variant, and the
// export (pipeline-pure.ts) spreads a variant's picture to every variant of the same colour.

import { sameColour } from "./page-types";

/** A picture as the boxes show it: where it is, where it came from, and which colour it is for. */
export interface PictureRow { id: string; url: string; source: string; validated: boolean; colour: string }

interface VariantLike { id: string; option1Value: string | null; option2Value: string | null; option3Value: string | null }
interface ProductLike { option1Name: string | null; option2Name: string | null; option3Name: string | null; variants: VariantLike[] }

/** Which option is the colour, or -1 when the product has none. */
export function colourOptionAt(p: Pick<ProductLike, "option1Name" | "option2Name" | "option3Name">): number {
  return [p.option1Name, p.option2Name, p.option3Name].findIndex((n) => /colou?r/i.test(n ?? ""));
}

/** The colour a variant is, or "" when the product has no colour option. */
export function colourOfVariant(p: ProductLike, variantId: string | null | undefined): string {
  const at = colourOptionAt(p);
  if (at < 0 || !variantId) return "";
  const v = p.variants.find((x) => x.id === variantId);
  return v ? ([v.option1Value, v.option2Value, v.option3Value][at] ?? "").trim() : "";
}

/** The variant a colour's picture is tied to: the first in that colour; null for the whole product or an unknown colour. */
export function variantForColour(p: ProductLike, colour: string): string | null {
  const at = colourOptionAt(p);
  if (at < 0 || !colour.trim()) return null;
  const v = p.variants.find((x) => sameColour(([x.option1Value, x.option2Value, x.option3Value][at] ?? ""), colour));
  return v ? v.id : null;
}

/** The pictures as rows, each with the colour its variant is. */
export function pictureRows(p: ProductLike, images: Array<{ id: string; url: string; source: string; validated: boolean; variantId: string | null }>): PictureRow[] {
  return images.map((i) => ({ id: i.id, url: i.url, source: i.source, validated: i.validated, colour: colourOfVariant(p, i.variantId) }));
}

/**
 * A picture's address, cleaned: https, a public host, the query kept (a CDN's size and version
 * live in it), the fragment dropped. Shopify's own CDN links are taken as they are.
 */
export function cleanPictureUrl(raw: string): { url: string } | { error: string } {
  let text = raw.trim().replace(/^<|>$/g, "");
  if (!text) return { error: "" };
  if (/^data:/i.test(text)) return { error: "That is the picture itself, not a link to it. Save the picture and drop the file in instead." };
  if (/^file:/i.test(text) || /^[a-z]:\\/i.test(text) || text.startsWith("/") || text.startsWith("\\")) return { error: "That is a file on a computer, not a web address. Drop the file in instead." };
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) text = `https://${text}`;
  let u: URL;
  try { u = new URL(text); } catch { return { error: "That does not look like a web address." }; }
  if (u.protocol === "http:") u.protocol = "https:";
  if (u.protocol !== "https:") return { error: "Only https links can be used; Shopify will not fetch anything else." };
  if (u.username || u.password) return { error: "A link with a password in it cannot be used." };
  const host = u.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || !host.includes(".") || /^[\d.]+$/.test(host) || host.startsWith("[")) return { error: "That address is not a public website, so Shopify could not fetch the picture from it." };
  u.hash = "";
  return { url: u.toString() };
}

/** Whether a link looks like a picture rather than a page, from its address alone; a page link in a picture box is the usual slip. */
export function looksLikePage(url: string): boolean {
  try {
    const u = new URL(url);
    const path = u.pathname.toLowerCase();
    if (/\.(jpe?g|png|webp|gif|avif|heic|svg)$/.test(path)) return false;
    if (/\/cdn\/|\/image\/|\/images\/|\/media\/|\/photos?\/|cdn\.shopify\.com|cloudinary|imgix|scene7/.test(u.href.toLowerCase())) return false;
    return /\/products?\/|\/collections?\/|\/p\/|\/item\//.test(path) || !path.includes(".");
  } catch {
    return false;
  }
}
