"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { disconnectShopifyAction, saveShopifyTokenAction } from "@/app/(catalog)/actions";
import { Alert, Button, Details, Field, INPUT } from "@/app/(catalog)/ui";
import { ShopifyGuide } from "./ShopifyGuide";

/** What came back from Shopify, in the shop's words. */
const OUTCOMES: Record<string, { tone: "success" | "warning"; text: string }> = {
  connected: { tone: "success", text: "Connected." },
  "bad-shop": { tone: "warning", text: "That is not a store name. Use the part after store/ in your Shopify admin's address." },
  "bad-shop-name": { tone: "warning", text: "That is not a store name. Use the part after store/ in your Shopify admin's address." },
  expired: { tone: "warning", text: "That took too long. Press Connect again." },
  unsigned: { tone: "warning", text: "Shopify's reply could not be trusted. Press Connect again." },
  declined: { tone: "warning", text: "Install was not pressed on Shopify's screen, or that login cannot install apps. Try again with the store owner's login." },
  failed: { tone: "warning", text: "Shopify approved but did not finish. Press Connect again." },
  "signed-out": { tone: "warning", text: "You were signed out meanwhile. Sign in and press Connect again." },
  "no-licence": { tone: "warning", text: "Sign in to your Snaben account first, in Settings." },
  sealed: { tone: "warning", text: "That connection was for a different copy. Press Connect again." },
};

function describeOutcome(outcome: string | undefined): { tone: "success" | "warning"; text: string } | undefined {
  if (!outcome) return undefined;
  if (outcome.startsWith("vendor:")) return { tone: "warning", text: `Could not start: ${outcome.slice(7)}` };
  return OUTCOMES[outcome];
}

/**
 * Connecting the shop's Shopify store. With Snaben's one-click link: the store's name and a button.
 * Without it: an access code from the shop's own Shopify admin, behind a fold, with the clicks named.
 */
export function ShopifyConnect({ connected, canInstall, outcome, next = "/settings#shopify", intro = true }: { connected: { domain: string; by: "oauth" | "token" } | null; canInstall: boolean | "sign-in-first"; outcome?: string; next?: string; intro?: boolean }) {
  const [shop, setShop] = useState("");
  const [domain, setDomain] = useState("");
  const [token, setToken] = useState("");
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const said = describeOutcome(outcome);

  const codeForm = (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Store address"><input id="shopify-domain" className={INPUT} value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="your-shop.myshopify.com" /></Field>
        <Field label="Access code"><input id="shopify-token" type="password" className={INPUT} value={token} onChange={(e) => setToken(e.target.value)} autoComplete="off" /></Field>
      </div>
      <Button disabled={pending || !domain || !token} onClick={() => start(async () => {
        setNote(null);
        const r = await saveShopifyTokenAction({ domain, token });
        setNote(r.ok ? { ok: true, text: "Connected." } : { ok: false, text: r.error });
        if (r.ok) { setToken(""); router.refresh(); }
      })}>{pending ? "Checking…" : "Connect"}</Button>
      {note && <Alert tone={note.ok ? "success" : "warning"}>{note.text}</Alert>}
      <ShopifyGuide path="token" />
    </div>
  );

  return (
    <div className="space-y-4">
      {said && <Alert tone={said.tone}>{said.text}</Alert>}
      {connected ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[14px]">Connected to <strong>{connected.domain}</strong>.</p>
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => { if (confirm("Disconnect the store? Snaben stops reading it and cannot send products until it is connected again.")) start(async () => { await disconnectShopifyAction(); router.refresh(); }); }}>Disconnect</Button>
        </div>
      ) : intro ? (
        <p className="text-[14px] text-[var(--ink-soft)]">Connect your store so Snaben can see what you sell and add new products as drafts.</p>
      ) : null}
      {canInstall === true && (
        <>
          <form action="/api/shopify/install" method="get" className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="next" value={next} />
            <Field label="Your store's name" hint="The part after store/ in your Shopify admin's address.">
              <input id="shopify-shop" name="shop" className={INPUT} value={shop} onChange={(e) => setShop(e.target.value)} placeholder="your-shop" required />
            </Field>
            <Button variant="primary" type="submit">{connected ? "Connect again" : "Connect with Shopify"}</Button>
          </form>
          <ShopifyGuide path="install" open={!connected && !intro} />
        </>
      )}
      {canInstall === "sign-in-first" && (
        <>
          <Alert tone="info">Sign in to your Snaben account first, under <a href="/settings#licence" className="font-semibold underline">Settings</a>. Then connecting is one click.</Alert>
          <Details summary="Or connect with an access code" className="!shadow-none">{codeForm}</Details>
        </>
      )}
      {canInstall === false && (
        <>
          <p className="text-[13.5px] text-[var(--ink-soft)]">This copy connects with an access code from your Shopify admin.</p>
          {codeForm}
        </>
      )}
    </div>
  );
}
