import { after, NextResponse, type NextRequest } from "next/server";
import { requireApiUser } from "@/lib/catalog/auth";
import { exchangeCode, oauthApp, returnPath, shopDomain, signedByShopify, withOutcome, type StoreToken } from "@/lib/catalog/shopify-oauth";
import { openSealed, readTicket, RELAY_COOKIE, relayReturn, sealForCopy } from "@/lib/catalog/shopify-relay";
import { getSettings, saveSettings } from "@/lib/catalog/settings";
import { logAudit } from "@/lib/catalog/audit";
import { vendorMode } from "@/lib/catalog/licence";
import { prisma } from "@/lib/catalog/db";

export const runtime = "nodejs";

const STATE_COOKIE = "floda_shopify_state";

/**
 * Where Shopify sends the shop owner back, and where the vendor sends a copy's token back.
 *
 * Three ways in. On the vendor, with a relay ticket in its cookie: the reply is checked as below,
 * the code traded for the store's token, and the token sent on to the copy that asked, sealed to
 * its licence key. On a copy with its own app: the reply must be Shopify's (its signature), must
 * answer the request this browser made (the state in its cookie), and must be for the store that
 * was named; only then is the code traded for the store's token. On a copy that went through the
 * vendor: the sealed token arrives with the same state, and is opened with this copy's licence key.
 */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const relay = req.cookies.get(RELAY_COOKIE)?.value;
  if (relay && vendorMode()) return relayed(req, relay);
  if (q.has("relayed") || q.has("relay-failed")) return sealedBack(req);

  const app = oauthApp();
  if (!app) return NextResponse.json({ error: "This copy of Snaben has no Shopify app set up." }, { status: 400 });
  const [state, asked, nextRaw] = (req.cookies.get(STATE_COOKIE)?.value ?? "").split(":");
  const next = returnPath(decodeURIComponent(nextRaw ?? ""));
  const back = (outcome: string) => {
    const res = NextResponse.redirect(new URL(withOutcome(next, outcome), app.appUrl));
    res.cookies.delete({ name: STATE_COOKIE, path: "/api/shopify" });
    return res;
  };
  const user = await requireApiUser("ADMIN");
  if (!user) return back("signed-out");
  const shop = shopDomain(q.get("shop") ?? "");
  if (!state || q.get("state") !== state || !shop || shop !== asked) return back("expired");
  if (!signedByShopify(q, app.clientSecret)) return back("unsigned");
  const code = q.get("code");
  if (!code) return back("declined");
  try {
    const token = await exchangeCode(app, shop, code);
    await keepToken(shop, token, user.id, "install link");
    return back("connected");
  } catch (err) {
    console.error(`[shopify-oauth] ${shop}: ${err instanceof Error ? err.message : String(err)}`);
    return back("failed");
  }
}

/** The store's token kept, and the store read as soon as it is connected: its kinds, tags and listings. */
async function keepToken(shop: string, token: StoreToken, userId: string, by: string) {
  const current = await getSettings();
  await saveSettings({ shopify: { ...current.shopify, storeDomain: shop, accessToken: token.accessToken, connectedBy: "oauth", refreshToken: token.refreshToken, expiresAt: token.expiresAt, refreshExpiresAt: token.refreshExpiresAt, scope: token.scope } });
  await logAudit("store.connected", { userId, details: { domain: shop, by, scope: token.scope } }).catch(() => undefined);
  after(async () => {
    const { syncStore } = await import("@/lib/catalog/store-sync");
    await syncStore(userId).catch((err) => console.warn(`[shopify-oauth] first read of ${shop}: ${err instanceof Error ? err.message : String(err)}`));
  });
}

/** On the vendor: Shopify's reply to a copy's install ticket, turned into a token sealed for that copy. */
async function relayed(req: NextRequest, signed: string) {
  const app = oauthApp();
  if (!app) return NextResponse.json({ error: "Snaben's install link is not set up on this deployment." }, { status: 400 });
  const ticket = readTicket(signed, app.clientSecret);
  if (!ticket) return NextResponse.json({ error: "This install link has lapsed. Start again from Snaben: Settings → Your Shopify store." }, { status: 400 });
  const q = req.nextUrl.searchParams;
  const send = (to: string) => {
    const res = NextResponse.redirect(to);
    res.cookies.delete({ name: RELAY_COOKIE, path: "/api/shopify" });
    return res;
  };
  const fail = (outcome: string) => send(relayReturn(ticket.back, { failed: outcome }, ticket.state, ticket.shop));
  const shop = shopDomain(q.get("shop") ?? "");
  if (q.get("state") !== ticket.state || !shop || shop !== ticket.shop) return fail("expired");
  if (!signedByShopify(q, app.clientSecret)) return fail("unsigned");
  const code = q.get("code");
  if (!code) return fail("declined");
  const client = await prisma.client.findUnique({ where: { id: ticket.client }, select: { id: true, name: true, licenceKey: true } });
  if (!client) return fail("no-licence");
  try {
    const token = await exchangeCode(app, shop, code);
    await logAudit("store.connected.relayed", { details: { client: client.id, shop } }).catch(() => undefined);
    return send(relayReturn(ticket.back, { relayed: sealForCopy(token, client.licenceKey) }, ticket.state, shop));
  } catch (err) {
    console.error(`[shopify-relay] ${shop} for ${client.id}: ${err instanceof Error ? err.message : String(err)}`);
    return fail("failed");
  }
}

/** On a copy: the token the vendor sent back, opened with this copy's licence key and kept. */
async function sealedBack(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const [state, asked, nextRaw] = (req.cookies.get(STATE_COOKIE)?.value ?? "").split(":");
  const next = returnPath(decodeURIComponent(nextRaw ?? ""));
  const back = (outcome: string) => {
    const res = NextResponse.redirect(new URL(withOutcome(next, outcome), req.nextUrl.origin));
    res.cookies.delete({ name: STATE_COOKIE, path: "/api/shopify" });
    return res;
  };
  const user = await requireApiUser("ADMIN");
  if (!user) return back("signed-out");
  const shop = shopDomain(q.get("shop") ?? "");
  if (!state || q.get("state") !== state || !shop || shop !== asked) return back("expired");
  const failed = q.get("relay-failed");
  if (failed) return back(failed);
  const { getLicence } = await import("@/lib/catalog/licence-store");
  const licence = await getLicence();
  if (!licence) return back("no-licence");
  const token = openSealed<StoreToken>(q.get("relayed") ?? "", licence.key);
  if (!token || typeof token.accessToken !== "string" || !token.accessToken) return back("sealed");
  await keepToken(shop, { accessToken: token.accessToken, scope: String(token.scope ?? ""), expiresAt: Number(token.expiresAt) || 0, refreshToken: String(token.refreshToken ?? ""), refreshExpiresAt: Number(token.refreshExpiresAt) || 0 }, user.id, "install link through Snaben");
  return back("connected");
}
