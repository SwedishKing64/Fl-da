import { NextResponse, type NextRequest } from "next/server";
import { vendorMode } from "@/lib/catalog/licence";
import { authorizeUrl, oauthApp } from "@/lib/catalog/shopify-oauth";
import { readTicket, RELAY_COOKIE } from "@/lib/catalog/shopify-relay";
import { prisma } from "@/lib/catalog/db";
import { escapeHtml } from "@/lib/catalog/body";

export const runtime = "nodejs";

/**
 * The vendor's end of a copy's install link. The copy sent the shop owner here with the ticket
 * it was given (`/api/licence/connect`); the ticket is checked, kept in a cookie for the callback,
 * and the owner is shown which copy asked, which store and where the store's token will be sent,
 * and goes on to their own store's admin to approve Snaben. The page in between is what stops a
 * link somebody else made from quietly connecting a store to their copy (2026-12-21). Answered
 * only on the vendor.
 */
export async function GET(req: NextRequest) {
  if (!vendorMode()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const app = oauthApp();
  if (!app) return NextResponse.json({ error: "Snaben's install link is not set up on this deployment." }, { status: 400 });
  const signed = req.nextUrl.searchParams.get("t") ?? "";
  const ticket = readTicket(signed, app.clientSecret);
  if (!ticket) return NextResponse.json({ error: "This install link has lapsed. Start again from Snaben: Settings → Your Shopify store." }, { status: 400 });
  const client = await prisma.client.findUnique({ where: { id: ticket.client }, select: { name: true, email: true } });
  if (!client) return NextResponse.json({ error: "This install link is not for a Snaben copy we know. Start again from Snaben: Settings → Your Shopify store." }, { status: 400 });
  const back = new URL(ticket.back);
  const local = back.hostname === "127.0.0.1" || back.hostname === "localhost" || back.hostname === "[::1]";
  const where = local ? "the Snaben on this computer" : `the Snaben at ${back.host}`;
  const who = client.name.trim() ? `${client.name.trim()}${client.email ? ` (${client.email})` : ""}` : client.email || "a Snaben copy";
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Connect a store to Snaben</title>
<style>body{font-family:system-ui,sans-serif;max-width:34rem;margin:10vh auto;padding:0 1.25rem;color:#1c1917;line-height:1.5}h1{font-size:1.4rem}dt{color:#57534e;font-size:.85rem;margin-top:.75rem}dd{margin:0;font-weight:600}a.go{display:inline-block;margin-top:1.5rem;padding:.7rem 1.2rem;background:#1c1917;color:#fff;border-radius:10px;text-decoration:none;font-weight:600}p.small{color:#57534e;font-size:.9rem}</style></head>
<body><h1>Connect your store to Snaben</h1>
<p>Shopify will ask you to approve Snaben for your store. Check that this is what you expect before you go on.</p>
<dl><dt>Store</dt><dd>${escapeHtml(ticket.shop)}</dd><dt>Asked for by</dt><dd>${escapeHtml(who)}</dd><dt>The store's access will go to</dt><dd>${escapeHtml(where)}</dd></dl>
<a class="go" href="${escapeHtml(authorizeUrl(app, ticket.shop, ticket.state))}">Continue to Shopify</a>
<p class="small">Not what you expected? Close this tab; nothing has been connected.</p></body></html>`;
  const res = new NextResponse(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
  res.cookies.set(RELAY_COOKIE, signed, { httpOnly: true, secure: app.appUrl.startsWith("https://"), sameSite: "lax", path: "/api/shopify", maxAge: 600 });
  return res;
}
