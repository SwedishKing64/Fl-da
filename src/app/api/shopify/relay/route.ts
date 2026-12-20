import { NextResponse, type NextRequest } from "next/server";
import { vendorMode } from "@/lib/catalog/licence";
import { authorizeUrl, oauthApp } from "@/lib/catalog/shopify-oauth";
import { readTicket, RELAY_COOKIE } from "@/lib/catalog/shopify-relay";

export const runtime = "nodejs";

/**
 * The vendor's end of a copy's install link. The copy sent the shop owner here with the ticket
 * it was given (`/api/licence/connect`); the ticket is checked, kept in a cookie for the callback,
 * and the owner goes on to their own store's admin to approve Snaben. Answered only on the vendor.
 */
export async function GET(req: NextRequest) {
  if (!vendorMode()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const app = oauthApp();
  if (!app) return NextResponse.json({ error: "Snaben's install link is not set up on this deployment." }, { status: 400 });
  const signed = req.nextUrl.searchParams.get("t") ?? "";
  const ticket = readTicket(signed, app.clientSecret);
  if (!ticket) return NextResponse.json({ error: "This install link has lapsed. Start again from Snaben: Settings → Your Shopify store." }, { status: 400 });
  const res = NextResponse.redirect(authorizeUrl(app, ticket.shop, ticket.state));
  res.cookies.set(RELAY_COOKIE, signed, { httpOnly: true, secure: app.appUrl.startsWith("https://"), sameSite: "lax", path: "/api/shopify", maxAge: 600 });
  return res;
}
