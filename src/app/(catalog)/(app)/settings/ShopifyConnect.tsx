"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { disconnectShopifyAction, saveShopifyTokenAction } from "@/app/(catalog)/actions";
import { Alert, Button, Field, INPUT } from "@/app/(catalog)/ui";
import { ShopifyGuide } from "./ShopifyGuide";

/** What came back from Shopify, as the person reads it. */
const OUTCOMES: Record<string, { tone: "success" | "warning"; text: string }> = {
  connected: { tone: "success", text: "Connected. Snaben can now read your store and push drafts to it." },
  "bad-shop": { tone: "warning", text: "That is not a store address. Use the name before .myshopify.com, as it shows in your Shopify admin." },
  expired: { tone: "warning", text: "The approval took too long, or came back for a different store. Start again." },
  unsigned: { tone: "warning", text: "The reply did not carry Shopify's signature, so it was not trusted. Start again." },
  declined: { tone: "warning", text: "The store did not approve Snaben's access." },
  failed: { tone: "warning", text: "Shopify approved, but did not hand over the access token. Start again; if it keeps happening, check the app's client ID and secret." },
  "signed-out": { tone: "warning", text: "You were signed out while on Shopify. Sign in and connect again." },
  "no-licence": { tone: "warning", text: "Sign in with your Snaben account first (Settings → Licence); the install link is given to licensed copies." },
  "bad-shop-name": { tone: "warning", text: "That is not a store address. Use the name before .myshopify.com, as it shows in your Shopify admin." },
  sealed: { tone: "warning", text: "The token came back sealed for a different copy or licence, so it was not kept. Start again." },
};

/** What an outcome from the vendor reads as: its own words, after "vendor:". */
function describeOutcome(outcome: string | undefined): { tone: "success" | "warning"; text: string } | undefined {
  if (!outcome) return undefined;
  if (outcome.startsWith("vendor:")) return { tone: "warning", text: `The connection could not be started: ${outcome.slice(7)}` };
  return OUTCOMES[outcome];
}

/**
 * Connecting the shop's Shopify store. Where this copy has Snaben's Shopify app set up, the owner
 * names the store and approves Snaben on it; otherwise an Admin API token is pasted, as before.
 */
export function ShopifyConnect({ connected, canInstall, outcome, next = "/settings#shopify", intro = true }: { connected: { domain: string; by: "oauth" | "token" } | null; canInstall: boolean | "sign-in-first"; outcome?: string; next?: string; intro?: boolean }) {
  const [shop, setShop] = useState("");
  const [domain, setDomain] = useState("");
  const [token, setToken] = useState("");
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const said = describeOutcome(outcome);

  return (
    <div className="space-y-4">
      {said && <Alert tone={said.tone}>{said.text}</Alert>}
      {connected ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[14px]">Connected to <strong>{connected.domain}</strong>{connected.by === "oauth" ? " through the install link." : " with a pasted token."}</p>
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => { if (confirm("Disconnect the store? Snaben stops reading it and cannot push until it is connected again.")) start(async () => { await disconnectShopifyAction(); router.refresh(); }); }}>Disconnect</Button>
        </div>
      ) : intro ? (
        <p className="text-[14px] text-[var(--ink-soft)]">Connect your store so Snaben can read what you already sell and push new products to it as drafts.</p>
      ) : null}
      {canInstall === true ? (
        <form action="/api/shopify/install" method="get" className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="next" value={next} />
          <Field label="Your store" hint="The name before .myshopify.com, as your Shopify admin shows it.">
            <input id="shopify-shop" name="shop" className={INPUT} value={shop} onChange={(e) => setShop(e.target.value)} placeholder="your-shop" required />
          </Field>
          <Button variant="primary" type="submit">{connected ? "Connect again" : "Connect with Shopify"}</Button>
        </form>
      ) : (
        <div className="space-y-3">
          {canInstall === "sign-in-first" ? (
            <Alert tone="info">Sign in with your Snaben account first, under <a href="/settings#licence" className="font-semibold underline">Settings → Licence</a>. Then connecting is one click: you name your store, approve Snaben on it, and come back connected. No custom app, no token.</Alert>
          ) : (
            <p className="text-[13px] text-[var(--ink-soft)]">This copy connects with an Admin API token from a custom app on your store. Making one takes about five minutes in your Shopify admin; the steps are below the form.</p>
          )}
          <p className="text-[12.5px] text-[var(--ink-soft)]">{canInstall === "sign-in-first" ? "Or, for now, paste an Admin API token from a custom app on your store (Settings → Apps → Develop apps), with the read_products, write_products, read_inventory, write_inventory, read_locations, read_files and write_files scopes." : ""}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Store domain"><input id="shopify-domain" className={INPUT} value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="your-shop.myshopify.com" /></Field>
            <Field label="Admin API access token"><input id="shopify-token" type="password" className={INPUT} value={token} onChange={(e) => setToken(e.target.value)} autoComplete="off" /></Field>
          </div>
          <Button disabled={pending || !domain || !token} onClick={() => start(async () => {
            setNote(null);
            const r = await saveShopifyTokenAction({ domain, token });
            setNote(r.ok ? { ok: true, text: r.message ?? "Connected." } : { ok: false, text: r.error });
            if (r.ok) { setToken(""); router.refresh(); }
          })}>{pending ? "Checking…" : "Connect"}</Button>
          {note && <Alert tone={note.ok ? "success" : "warning"}>{note.text}</Alert>}
        </div>
      )}
      <ShopifyGuide path={canInstall === true ? "install" : canInstall === "sign-in-first" ? "sign-in-first" : "token"} open={!connected && !intro} />
    </div>
  );
}
