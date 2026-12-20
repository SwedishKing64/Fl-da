/**
 * Fetching an address a person pasted: a brand's page, a picture, a shop's website.
 *
 * On a hosted copy the server sits next to things a browser cannot reach — the metadata service,
 * a database, another container — and a pasted address, or a redirect from one, could point at
 * them. So every hop is checked by name and by what the name resolves to: only http(s), no
 * credentials, no odd port, and no private, loopback, link-local or shared address, in IPv4 or
 * IPv6. The body is capped too, so a page cannot be a gigabyte.
 */
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export class BlockedAddress extends Error {}

/** Whether an IP address is somebody's private network rather than the public internet. */
export function isPrivateAddress(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) return privateV4(ip);
  if (v === 6) {
    const low = ip.toLowerCase();
    // IPv4 written inside IPv6: ::ffff:10.0.0.1
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(low);
    if (mapped) return privateV4(mapped[1]);
    if (low === "::" || low === "::1") return true;
    if (/^fe[89ab]/.test(low)) return true; // link-local
    if (/^f[cd]/.test(low)) return true; // unique local
    if (low.startsWith("64:ff9b:")) return true; // NAT64 of anything; be safe
    return false;
  }
  return true; // not an address at all: refuse
}

function privateV4(ip: string): boolean {
  const p = ip.split(".").map(Number);
  if (p.length !== 4 || p.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b] = p;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // carrier-grade NAT
  if (a === 169 && b === 254) return true; // link-local and cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0 && p[2] === 0) return true;
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
  if (a >= 224) return true; // multicast and reserved
  return false;
}

/** The address as a URL that may be fetched, or a reason it may not. Does not touch the network. */
export function checkAddress(raw: string, opts: { httpsOnly?: boolean } = {}): { url: URL } | { error: string } {
  let u: URL;
  try { u = new URL(raw); } catch { return { error: "That is not a web address." }; }
  if (u.protocol !== "https:" && !(u.protocol === "http:" && !opts.httpsOnly)) return { error: "Only web addresses can be read." };
  if (u.username || u.password) return { error: "An address with a password in it cannot be read." };
  if (u.port && u.port !== "443" && u.port !== "80") return { error: "That address is not an ordinary website." };
  const host = u.hostname.toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".arpa")) return { error: "That address is not a public website." };
  const bare = host.replace(/^\[|\]$/g, "");
  if (isIP(bare)) {
    if (isPrivateAddress(bare)) return { error: "That address is not a public website." };
  } else if (!host.includes(".")) return { error: "That address is not a public website." };
  return { url: u };
}

/**
 * Resolve the name and refuse if any of its addresses is private. A name that resolves nowhere is
 * let through: the fetch fails on it the same way, and it can reach nothing private. (The fetch
 * resolves the name again; a name that changes its answer between the two is not caught here.)
 */
export async function assertPublic(url: URL): Promise<void> {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) {
    if (isPrivateAddress(host)) throw new BlockedAddress("That address is not a public website.");
    return;
  }
  let addresses: Array<{ address: string }>;
  try {
    addresses = await lookup(host, { all: true, verbatim: true });
  } catch {
    return;
  }
  if (addresses.some((a) => isPrivateAddress(a.address))) throw new BlockedAddress("That address is not a public website.");
}

export interface SafeFetchOptions {
  /** Most bytes of body to read; the rest is cut. */
  maxBytes?: number;
  /** Redirect hops followed, each checked again. */
  maxRedirects?: number;
  /** Refuse plain http. */
  httpsOnly?: boolean;
  timeoutMs?: number;
  headers?: Record<string, string>;
  method?: "GET" | "HEAD";
  signal?: AbortSignal;
}

export interface SafeResponse {
  status: number;
  ok: boolean;
  url: string;
  headers: Headers;
  /** The body, up to maxBytes. Empty for HEAD. */
  body: Buffer;
  /** Whether the body was cut at maxBytes. */
  truncated: boolean;
}

/**
 * Fetch an address a person gave, checking every hop. Throws BlockedAddress for an address that
 * may not be read, and whatever fetch throws for a site that cannot be reached.
 */
export async function safeFetch(raw: string, opts: SafeFetchOptions = {}, fetcher: typeof fetch = fetch): Promise<SafeResponse> {
  const maxBytes = opts.maxBytes ?? 5 * 1024 * 1024;
  const maxRedirects = opts.maxRedirects ?? 5;
  let current = raw;
  for (let hop = 0; ; hop++) {
    const checked = checkAddress(current, { httpsOnly: opts.httpsOnly });
    if ("error" in checked) throw new BlockedAddress(checked.error);
    await assertPublic(checked.url);
    const res = await fetcher(checked.url.toString(), {
      method: opts.method ?? "GET",
      redirect: "manual",
      headers: opts.headers,
      signal: opts.signal ?? AbortSignal.timeout(opts.timeoutMs ?? 20_000),
    });
    if (res.status >= 300 && res.status < 400) {
      const to = res.headers.get("location");
      if (!to || hop >= maxRedirects) throw new BlockedAddress("The site redirected too many times.");
      current = new URL(to, checked.url).toString();
      await res.body?.cancel().catch(() => undefined);
      continue;
    }
    const { body, truncated } = opts.method === "HEAD" ? { body: Buffer.alloc(0), truncated: false } : await readCapped(res, maxBytes);
    return { status: res.status, ok: res.ok, url: res.url || checked.url.toString(), headers: res.headers, body, truncated };
  }
}

async function readCapped(res: Response, maxBytes: number): Promise<{ body: Buffer; truncated: boolean }> {
  const reader = res.body?.getReader();
  if (!reader) {
    const all = Buffer.from(await res.arrayBuffer());
    return { body: all.subarray(0, maxBytes), truncated: all.length > maxBytes };
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.byteLength;
    if (size > maxBytes) { await reader.cancel().catch(() => undefined); return { body: Buffer.concat(chunks).subarray(0, maxBytes), truncated: true }; }
  }
  return { body: Buffer.concat(chunks), truncated: false };
}
