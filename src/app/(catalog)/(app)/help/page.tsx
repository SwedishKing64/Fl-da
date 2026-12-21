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
      <PageHeader title="Help" subtitle="Snaben, in the order you meet it." />
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <Card title="The first ten minutes">
          <ol className="list-decimal space-y-1.5 pl-5 text-[14px]">
            <li><strong>Sign in</strong> with your Snaben account.</li>
            <li><strong>Connect your store.</strong> Snaben learns how you already list.</li>
            <li><strong>Say what you sell</strong>, in a few words.</li>
            <li><strong>Drop in an invoice.</strong> Snaben builds the products; you check them.</li>
          </ol>
          <p className="mt-3 text-[13px] text-[var(--ink-soft)]">Any step can wait. <Link href="/setup" className="font-semibold text-[var(--meta)]">Setup</Link> picks up where you stopped.</p>
        </Card>
        <Card title={store.configured ? `Your store: ${store.domain}` : "Connecting your store"}>
          {store.configured && <p className="mb-3 text-[14px] text-[var(--ink-soft)]">Connected. A different store is connected from Settings.</p>}
          <ShopifyGuide path={canInstall === true ? "install" : canInstall === "sign-in-first" ? "sign-in-first" : "token"} open={!store.configured} />
          <p className="mt-3 text-[13px]"><Link href={store.configured ? "/settings#shopify" : "/setup?step=store"} className="font-semibold text-[var(--meta)]">{store.configured ? "Open the store in Settings" : "Connect the store now"} &rarr;</Link></p>
        </Card>
        <Card title="Pages and pictures">
          <ul className="list-disc space-y-1.5 pl-5 text-[14px]">
            <li><strong>The product&rsquo;s page</strong> on the brand&rsquo;s website gives its description and pictures. One box per colour.</li>
            <li><strong>A picture of your own:</strong> right-click it on the brand&rsquo;s website, choose &ldquo;Copy image address&rdquo;, paste it in a picture box.</li>
            <li><strong>Picture files</strong> can be dropped on the product, on the review page.</li>
          </ul>
        </Card>
        <Card title="What Snaben never does">
          <ul className="list-disc space-y-1.5 pl-5 text-[14px]">
            <li>Publish a product. New ones arrive as <strong>drafts</strong>; you publish.</li>
            <li>Change a price or a stock count without you asking.</li>
            <li>Touch orders, customers or payments.</li>
            <li>Share your costs or prices with anyone.</li>
          </ul>
        </Card>
        <Card title="Something is wrong">
          <p className="text-[14px] text-[var(--ink-soft)]">Write to <a href={SUPPORT_MAILTO} className="font-semibold text-[var(--meta)]">{SUPPORT_EMAIL}</a> with a screenshot. Or press <strong>Feedback</strong> in the app: your note goes with the last few errors this copy hit, so there is no need to copy them out. What Snaben keeps and why is on the <Link href="/privacy" className="font-semibold text-[var(--meta)]">privacy page</Link>.</p>
        </Card>
      </div>
    </>
  );
}
