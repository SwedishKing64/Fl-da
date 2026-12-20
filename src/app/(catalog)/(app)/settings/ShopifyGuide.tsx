import { Details } from "@/app/(catalog)/ui";

/**
 * How to connect a Shopify store, in as few words as it takes (asked 2026-12-20, cut down the same
 * day: shops do not know what a token or a scope is, and should not have to). The one-click path is
 * three steps. The access-code path, for a copy without the one-click link, names each click in
 * the Shopify admin and nothing else.
 */
export const SCOPES = ["read_products", "write_products", "read_inventory", "write_inventory", "read_locations", "read_files", "write_files"] as const;

const code = "rounded bg-[var(--canvas)] px-1";

export function ShopifyGuide({ path, open = false }: { path: "install" | "token" | "sign-in-first"; open?: boolean }) {
  if (path === "token") {
    return (
      <Details summary="How to get an access code" hint="five minutes in your Shopify admin" className="!shadow-none" open={open}>
        <ol className="list-decimal space-y-1.5 pl-5 text-[13.5px]">
          <li>In Shopify, open <strong>Settings &rarr; Apps and sales channels &rarr; Develop apps</strong>. The first time, press <em>Allow custom app development</em>.</li>
          <li>Press <strong>Create an app</strong>, call it Snaben, then <strong>Configure Admin API scopes</strong>.</li>
          <li>Tick these seven and save: {SCOPES.map((s, i) => <span key={s}><code className={code}>{s}</code>{i < SCOPES.length - 1 ? " " : ""}</span>)}</li>
          <li>Press <strong>Install app</strong>, then <strong>Reveal token once</strong>, and copy it. It shows only once.</li>
          <li>Paste it above with your store address and press Connect.</li>
        </ol>
      </Details>
    );
  }
  return (
    <Details summary="How to connect" hint="two minutes" className="!shadow-none" open={open}>
      <ol className="list-decimal space-y-1.5 pl-5 text-[13.5px]">
        <li><strong>Type your store&rsquo;s name.</strong> It is the part after <code className={code}>store/</code> in your Shopify admin&rsquo;s address: <code className={code}>admin.shopify.com/store/<strong>your-shop</strong></code>.</li>
        <li><strong>Press Connect with Shopify.</strong> Shopify shows what Snaben will do; press <strong>Install</strong>. Use the store owner&rsquo;s login if yours cannot install apps.</li>
        <li><strong>You come back here, connected.</strong> Snaben starts reading your store straight away.</li>
      </ol>
      <p className="mt-3 text-[13px] text-[var(--ink-soft)]">Snaben reads your store and adds new products as drafts for you to check. It never publishes or changes anything on its own, and never touches orders or customers.</p>
    </Details>
  );
}
