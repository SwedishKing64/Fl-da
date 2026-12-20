import { Details } from "@/app/(catalog)/ui";

/**
 * How to connect a Shopify store, for a shop that has never done it (asked 2026-12-20). The steps
 * follow the screens Shopify shows, in the order they come, and name the one thing most shops trip
 * on: which of the store's several addresses is the one asked for. Two paths: Snaben's install
 * link (one click, no custom app), and the token from a custom app where this copy has no link.
 */
export const SCOPES = ["read_products", "write_products", "read_inventory", "write_inventory", "read_locations", "read_files", "write_files"] as const;

function StoreName() {
  return (
    <li>
      <strong>Find your store&rsquo;s name.</strong> Open your Shopify admin in a browser and look at the address bar: it reads <code className="rounded bg-[var(--canvas)] px-1">admin.shopify.com/store/<strong>your-shop</strong></code>. The part after <code className="rounded bg-[var(--canvas)] px-1">store/</code> is the name asked for here. It is the same name as in <code className="rounded bg-[var(--canvas)] px-1">your-shop.myshopify.com</code>, which Shopify shows under Settings &rarr; Domains. Your own website address (yourshop.com) is not it.
    </li>
  );
}

export function ShopifyGuide({ path, open = false }: { path: "install" | "token" | "sign-in-first"; open?: boolean }) {
  return (
    <Details summary="How to connect, step by step" hint={path === "install" ? "about two minutes, no custom app" : "about five minutes in your Shopify admin"} className="!shadow-none" open={open}>
      <div className="space-y-4 text-[13.5px]">
        {path !== "token" && (
          <div>
            <div className="mb-1 font-semibold">With the install link{path === "sign-in-first" ? " (once you are signed in)" : ""}</div>
            <ol className="list-decimal space-y-1.5 pl-5">
              <StoreName />
              <li><strong>Type that name in the box and press Connect with Shopify.</strong> You are taken to Shopify; sign in there if it asks. Use the store owner&rsquo;s login or a staff login that is allowed to install apps (Shopify calls that permission &ldquo;Apps and channels&rdquo;; if yours lacks it, the owner can do this step).</li>
              <li><strong>Shopify shows what Snaben asks for and an Install button.</strong> The list is: read and write products, read and write inventory, read locations, read and write files. Press Install.</li>
              <li><strong>You come back here, connected.</strong> Snaben starts reading your store straight away: your product types, tags, brands and prices. A big store takes a minute or two; you can carry on meanwhile.</li>
            </ol>
          </div>
        )}
        {path !== "install" && (
          <div>
            <div className="mb-1 font-semibold">{path === "sign-in-first" ? "Or, for now, with a token from a custom app" : "With a token from a custom app"}</div>
            <ol className="list-decimal space-y-1.5 pl-5">
              <li><strong>In your Shopify admin</strong> go to Settings &rarr; Apps and sales channels &rarr; Develop apps. The first time, press <em>Allow custom app development</em> and confirm.</li>
              <li><strong>Create an app</strong> and call it Snaben. Open its Configuration tab and press <em>Configure</em> beside Admin API integration.</li>
              <li><strong>Tick these seven scopes</strong>, then Save: {SCOPES.map((s, i) => <span key={s}><code className="rounded bg-[var(--canvas)] px-1">{s}</code>{i < SCOPES.length - 1 ? ", " : "."}</span>)} The last two let Snaben keep your pictures in your store&rsquo;s Files, where Shopify can always fetch them.</li>
              <li><strong>Press Install app</strong>, confirm, then under API credentials press <em>Reveal token once</em>. Copy it: Shopify shows it only this once. If it is lost, uninstall the app and install it again for a new one.</li>
              <li><strong>Paste it here</strong> with your store domain (<code className="rounded bg-[var(--canvas)] px-1">your-shop.myshopify.com</code>) and press Connect. Snaben checks it against your store at once.</li>
            </ol>
          </div>
        )}
        <div>
          <div className="mb-1 font-semibold">What Snaben does with the connection</div>
          <p className="text-[var(--ink-soft)]">It reads how you already list, so new products match. It puts new products into your store as <strong>drafts</strong> for you to check, and updates prices and stock only when you ask it to on Prices and stock. It never publishes a product, changes a listing on its own, or touches orders, customers or payments. Disconnect at any time from Settings, or by removing the app in Shopify.</p>
        </div>
        <div>
          <div className="mb-1 font-semibold">If it does not work</div>
          <ul className="list-disc space-y-1 pl-5 text-[var(--ink-soft)]">
            {path !== "install" && <li><em>&ldquo;Develop apps&rdquo; is not there</em>: only the store owner, or a staff login with the Apps permission, sees it; and the first visit needs <em>Allow custom app development</em> pressed.</li>}
            {path !== "install" && <li><em>The token is refused</em>: it was copied short, or from another store. The domain must be the .myshopify.com one, and the token starts with <code className="rounded bg-[var(--canvas)] px-1">shpat_</code>. A missing scope shows up later as &ldquo;access denied&rdquo; on that one thing; add it to the app and install it again.</li>}
            {path === "token" ? null : <><li><em>&ldquo;That is not a store address&rdquo;</em>: the name has an extra piece. Use only what sits after <code className="rounded bg-[var(--canvas)] px-1">store/</code> in the admin&rsquo;s address, with no https, no .com and no slashes.</li>
            <li><em>Shopify asks you to sign in and then shows a store you did not mean</em>: you are signed in to another store in that browser. Sign out of Shopify there, start again from here.</li>
            <li><em>&ldquo;The store did not approve&rdquo;</em>: Cancel was pressed on Shopify&rsquo;s screen, or the login used is not allowed to install apps. Try again with the owner&rsquo;s login.</li>
            <li><em>The approval took too long</em>: the link is good for ten minutes. Press Connect again.</li></>}
          </ul>
        </div>
      </div>
    </Details>
  );
}
