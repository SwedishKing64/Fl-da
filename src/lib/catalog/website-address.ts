/**
 * The shape of what a shop's website gives, and the address it is read at. Kept apart from
 * website.ts so a form in the browser can use them without the fetching code behind it.
 */

export interface WebsiteCategory {
  /** The category as the site names it: this is what goes in the Type column. */
  title: string;
  /** Where it lives on the site, for the person to recognise it. */
  path: string;
  /** How many of the store's products carry it, where it was read off the products themselves. */
  count?: number;
}

export interface WebsiteCategories {
  url: string;
  /** "types": a Shopify store's Product Types; "shopify": its collections; "menu": its menu links. */
  source: "types" | "shopify" | "menu";
  categories: WebsiteCategory[];
  readAt: string;
}

/** `example-shop.com.au`, `https://example-shop.com.au/collections/jackets` → `https://example-shop.com.au`. */
export function siteOrigin(input: string): string | undefined {
  const raw = input.trim();
  if (!raw) return undefined;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
    if (!url.hostname.includes(".")) return undefined;
    return url.origin;
  } catch {
    return undefined;
  }
}
