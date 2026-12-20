import { NextResponse, type NextRequest } from "next/server";
import { requireApiUser } from "@/lib/catalog/auth";
import { authorizeUrl, CALLBACK_PATH, newState, oauthApp, returnPath, shopDomain, withOutcome } from "@/lib/catalog/shopify-oauth";

export const runtime = "nodejs";

/** The cookie that ties Shopify's reply to the person who asked; read back by the callback. */
const STATE_COOKIE = "floda_shopify_state";

/**
 * The install link: an admin names their store, and is sent to its own admin to approve Snaben.
 * Shopify sends them back to the callback with a code. A copy with Snaben's Shopify app of its
 * own sends them straight there; a copy without one (the desktop app, a shop's hosted copy) asks
 * the vendor for an install ticket and sends them through the vendor, which hands the token back
 * sealed to this copy's licence key. Either way nobody creates a custom app.
 */
export async function GET(req: NextRequest) {
  if (!(await requireApiUser("ADMIN"))) return NextResponse.json({ error: "Only an admin can connect the store." }, { status: 401 });
  const app = oauthApp();
  const origin = app?.appUrl ?? req.nextUrl.origin;
  const next = returnPath(req.nextUrl.searchParams.get("next"));
  const back = (outcome: string) => NextResponse.redirect(new URL(withOutcome(next, outcome), origin));
  const shop = shopDomain(req.nextUrl.searchParams.get("shop") ?? "");
  if (!shop) return back("bad-shop");
  const state = newState();
  let to: string;
  if (app) {
    to = authorizeUrl(app, shop, state);
  } else {
    const { askVendorForInstall } = await import("@/lib/catalog/licence-store");
    let answer: Awaited<ReturnType<typeof askVendorForInstall>>;
    try {
      answer = await askVendorForInstall({ shop, state, back: `${req.nextUrl.origin}${CALLBACK_PATH}` });
    } catch (err) {
      return back(`vendor:${err instanceof Error ? err.message : String(err)}`);
    }
    if ("refused" in answer) return back(`vendor:${answer.refused}`);
    to = answer.url;
  }
  const res = NextResponse.redirect(to);
  res.cookies.set(STATE_COOKIE, `${state}:${shop}:${encodeURIComponent(next)}`, { httpOnly: true, secure: origin.startsWith("https://"), sameSite: "lax", path: "/api/shopify", maxAge: 600 });
  return res;
}
