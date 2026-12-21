import type { Metadata } from "next";
import { Site } from "../Shell";
import { Reveal } from "../welcome/Motion";
import "../welcome/welcome.css";
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from "@/lib/catalog/support";

export const metadata: Metadata = { title: "Snaben privacy", description: "Where a shop's data lives, what leaves the machine, and what Snaben keeps." };

export default function PrivacyPage() {
  return (
    <Site>
      <section className="band page-head">
        <div className="wrap">
          <Reveal className="head"><span className="eyebrow">Privacy</span><h1>Where your data lives, and where it goes.</h1><p className="lede">Written for a shop owner, not a lawyer. The short version: a desktop copy keeps everything on your machine, and the only things that leave it are the ones listed here.</p><p className="soft">Last updated 21 December 2026.</p></Reveal>
        </div>
      </section>
      <section className="band grey">
        <div className="wrap prose">
          <Reveal><h2 id="data">What Snaben keeps, and where</h2><p><strong>A desktop copy</strong> keeps its database (your suppliers, imports, products, prices, settings, staff accounts) and every file you upload in Snaben&rsquo;s data folder on your computer. Nothing of this is copied to us. If you uninstall Snaben the folder stays until you delete it.</p><p><strong>A hosted copy</strong> keeps the same things in a database and a file store run for that copy alone, in Sydney, Australia. One shop per copy; no shop&rsquo;s data is ever in another shop&rsquo;s copy.</p><p>Uploaded invoices and the files Snaben makes from them are kept so that only someone signed in to your copy can open them; they never sit at an address anyone else could reach. Your Shopify connection and any reading key you paste are encrypted in the database. Passwords are stored hashed, anyone can change their own, and a sign-in lapses after a fortnight. Admin and staff roles are separate.</p></Reveal>
          <Reveal delay={1}><h2>What leaves your machine</h2><ul><li><strong>A licence check</strong>, about once a day: your licence key, the shop&rsquo;s name, the app&rsquo;s version, which platform it runs on, and how many invoices and products the month has held so far. This is how we know a copy is yours and that its plan fits.</li><li><strong>Reading by AI.</strong> When Snaben reads a document for you, that document goes to Anthropic&rsquo;s API: an invoice or order form with its supplier, product, quantity and cost columns; a photograph or PDF of one; your store export when you teach Snaben how you list; a product&rsquo;s description when you ask for it to be rewritten; the text of a brand page you gave a link to. The section below says exactly what and what not. On a plan with reading included it passes through Snaben&rsquo;s own server on the way; we count what it used and keep nothing of the document. A shop using its own Anthropic key sends it to Anthropic directly.</li><li><strong>Brand pages.</strong> When you give Snaben a link to a product page, it fetches that page and its pictures.</li><li><strong>Feedback you send</strong> from the Feedback button, with your email if you give it, and a line for each of the last few errors your copy hit, so we can see the cause. Never a document.</li><li><strong>Updates.</strong> The app asks GitHub whether a newer version exists. No data of yours is sent with that question.</li></ul></Reveal>
          <Reveal delay={2}><h2 id="ai">Reading by AI</h2><p>Documents are read by Claude, through Anthropic&rsquo;s API. Under Anthropic&rsquo;s commercial terms, API traffic is not used to train their models. Snaben keeps a count of what each reading used and nothing of the document itself.</p><p><strong>What is sent</strong> is the thing being read, whole: a supplier&rsquo;s invoice or order form, so the cost prices, quantities, barcodes and supplier on it go with it; a photograph of one, shrunk; your store export, when you teach Snaben your product types and how you name things; the description of a product you ask to have rewritten, and a few of your existing descriptions so the new one reads like yours; the words on a brand page you pasted a link to. Your shop&rsquo;s name is said, so the reader knows whose listing it is writing.</p><p><strong>What is never sent</strong>: your customers and their orders, which Snaben does not hold at all; your staff accounts; your Shopify connection; your sales figures. A spreadsheet with ordinary columns is read on your own machine and goes nowhere.</p></Reveal>
          <Reveal delay={3}><h2>What we keep about you as a customer</h2><p>Your shop&rsquo;s name, your contact name and email, which plan you are on, your licence key, when your copy last checked in and which version it was, the month&rsquo;s invoice and product counts your copy reported, and what reading through Snaben cost that month. Leads from the website are kept until they become a customer or are dismissed.</p></Reveal>
          <Reveal delay={4}><h2>Ending</h2><p>When you stop, your copy keeps working to the end of the period you paid for, and your data stays on your machine; nothing of it was with us to delete. We remove your customer record and licence key on request. A hosted copy&rsquo;s database and files are deleted thirty days after the plan ends, sooner if you ask.</p></Reveal>
          <Reveal delay={5}><h2>Questions</h2><p>Write to <a href={SUPPORT_MAILTO}>{SUPPORT_EMAIL}</a>. Snaben is made in Sydney, Australia.</p></Reveal>
        </div>
      </section>
    </Site>
  );
}
