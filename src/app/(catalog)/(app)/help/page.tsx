import Link from "next/link";
import { Card, PageHeader } from "@/app/(catalog)/ui";
import { ShopifyGuide } from "../settings/ShopifyGuide";
import { installLinkAvailable } from "@/lib/catalog/licence-store";
import { storeState } from "@/lib/catalog/store-sync";
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from "@/lib/catalog/support";

export const dynamic = "force-dynamic";

/**
 * Help, for a shop that has never used Snaben (asked 2026-12-20): the first ten minutes, how to
 * connect Shopify step by step, where pages and pictures go, what Snaben never does, and who to
 * write to. One page, plain words, reachable from the menu on every screen.
 */
export default async function HelpPage() {
  const [canInstall, store] = await Promise.all([installLinkAvailable(), storeState()]);
  return (
    <>
      <PageHeader title="Help" subtitle="How Snaben works, in the order you meet it." />
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <Card title="The first ten minutes">
          <ol className="list-decimal space-y-2 pl-5 text-[14px]">
            <li><strong>Your account.</strong> Sign in with the account from Snaben&rsquo;s website; it becomes your sign-in on this computer too.</li>
            <li><strong>Your store.</strong> Connect Shopify (guide on the right) and Snaben reads how you already list: product types, tags, brands and prices. No store yet? Drop in your Shopify export, or skip it and start from the supplier&rsquo;s paperwork alone.</li>
            <li><strong>Your shop.</strong> Its name, country, currency and what it sells, so the reader knows what to expect.</li>
            <li><strong>Your first invoice.</strong> Drop in a real one, or try the made-up sample. Snaben builds the products and shows each one for checking. Every fix you make is kept for next time.</li>
          </ol>
          <p className="mt-3 text-[13px] text-[var(--ink-soft)]">Each step can be left for later; <Link href="/setup" className="font-semibold text-[var(--meta)]">Setup</Link> picks up where you stopped, and Home shows what is left.</p>
        </Card>
        <Card title={store.configured ? `Your Shopify store (${store.domain})` : "Connecting your Shopify store"}>
          <p className="mb-3 text-[14px] text-[var(--ink-soft)]">{store.configured ? "Connected. To connect a different store, or again after a disconnect, go to Settings. The steps, for reference:" : "From Settings, or the store step of setup. The steps, as Shopify shows them:"}</p>
          <ShopifyGuide path={canInstall === true ? "install" : canInstall === "sign-in-first" ? "sign-in-first" : "token"} open={!store.configured} />
          <p className="mt-3 text-[13px]"><Link href={store.configured ? "/settings#shopify" : "/setup?step=store"} className="font-semibold text-[var(--meta)]">{store.configured ? "Open the store in Settings" : "Connect the store now"} &rarr;</Link></p>
        </Card>
        <Card title="Pages and pictures">
          <p className="text-[14px] text-[var(--ink-soft)]">Once an invoice is read and the products built, each new product has two kinds of box on the batch page:</p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[14px]">
            <li><strong>Its page on the brand&rsquo;s website.</strong> Paste the product&rsquo;s page and Snaben takes its description, details and pictures. A product in several colours has a box per colour: open the brand&rsquo;s page with that colour selected and paste that link, so each colour gets its own pictures. Snaben also looks for the pages itself when the batch opens.</li>
            <li><strong>Its pictures, one link each.</strong> For a picture you choose yourself: right-click it on the brand&rsquo;s website, choose &ldquo;Copy image address&rdquo;, and paste it in a picture box. Another box appears for the next. Mark a picture as one colour&rsquo;s and that colour&rsquo;s variants show it. Picture files can also be dropped in, from the product&rsquo;s drawer on the review page.</li>
          </ul>
          <p className="mt-3 text-[13px] text-[var(--ink-soft)]">A product with neither goes ahead exactly as the invoice described it.</p>
        </Card>
        <Card title="What Snaben never does">
          <ul className="list-disc space-y-1.5 pl-5 text-[14px]">
            <li>Publish a product. New products reach your store as <strong>drafts</strong>, or as a CSV you import, and you publish them in Shopify.</li>
            <li>Change a listing, a price or a stock count on its own. Prices and stock change only when you ask, on Prices and stock, after you have seen every changed cell.</li>
            <li>Touch orders, customers or payments. The connection cannot read them.</li>
            <li>Share your costs, prices, margins or quantities with anyone. Only a supplier&rsquo;s column layout is shared between shops, and only if you leave that on in Settings.</li>
          </ul>
        </Card>
        <Card title="Something is wrong, or unclear">
          <p className="text-[14px] text-[var(--ink-soft)]">Write to <a href={SUPPORT_MAILTO} className="font-semibold text-[var(--meta)]">{SUPPORT_EMAIL}</a>. Say which page you were on and what you expected; a screenshot helps. On the batch page, <strong>Ask about this batch</strong> takes a question or an instruction in plain words, and <Link href="/training" className="font-semibold text-[var(--meta)]">Teach Snaben</Link> shows everything it believes about your shop, each line of it correctable.</p>
        </Card>
      </div>
    </>
  );
}
