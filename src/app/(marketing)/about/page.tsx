import type { Metadata } from "next";
import Link from "next/link";
import { Site } from "../Shell";
import { Reveal } from "../welcome/Motion";
import "../welcome/welcome.css";
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from "@/lib/catalog/support";

export const metadata: Metadata = { title: "About Snaben", description: "Snaben started as a side project at university and has been used in a retailer in Sydney through a full buying season. A companion tool for Shopify stores, set up with you by the people who made it." };

export default function AboutPage() {
  return (
    <Site>
      <section className="band page-head">
        <div className="wrap">
          <Reveal className="head"><span className="eyebrow">About</span><h1>Started at university. Proven in a Sydney shop.</h1><p className="lede">Snaben began as a side project at university: a way to turn a pile of supplier paperwork into Shopify products without typing it all in by hand. It has since been used in a retailer in Sydney through a full buying season, and every rule in it was settled against real files. Every shop that joins is set up by a person who has done it before.</p></Reveal>
        </div>
      </section>
      <section className="band grey">
        <div className="wrap prose">
          <Reveal><h2>Where it came from</h2><p>Snaben started as a side project at university. The problem was easy to describe and slow to do by hand: suppliers send their orders every way imaginable, a spreadsheet from one, a PDF from the next, a photographed order form with the rep&rsquo;s handwriting on it from a third, and someone has to sit with that pile and type it into Shopify.</p><p>Snaben was written to read that pile. It has since been used in a retailer in Sydney, where a whole buying season went through it line by line. Every convention a catalogue has, how a product is named, what gets tagged with a season, which menu something sits under, was measured before it was written down. That is why Snaben starts blank for a new shop and learns from that shop&rsquo;s own product list, rather than guessing.</p></Reveal>
          <Reveal delay={1}><h2>How we work with you</h2><p>We do not send you a help centre. A Snaben engineer gets on a call, loads your Shopify catalogue so Snaben learns how you file and name things, and reads your first invoices with you, supplier by supplier, until each one reads the way you would have done it by hand. What you settle together is remembered for every invoice after. When something new comes up mid-season, the same person is the one you write to.</p></Reveal>
          <Reveal delay={2}><h2>What we believe</h2><ul><li><strong>Nothing changes in your store on our say-so.</strong> Snaben is a companion tool, not an app inside your store: it makes files, you check them and import them.</li><li><strong>Your data is yours and stays with you.</strong> The desktop app keeps everything on your own computer. <Link href="/privacy">Here is exactly where it goes.</Link></li><li><strong>A new layout deserves a closer look.</strong> The first invoice from a supplier is where things go wrong, so Snaben says so and asks you to check.</li><li><strong>Price by the work saved, honestly.</strong> A 50-product order is twelve hours by hand and two through Snaben. The plans are sized by the fortnight&rsquo;s paperwork and <Link href="/welcome#pricing">say so in numbers</Link>.</li></ul></Reveal>
          <Reveal delay={3}><h2>Say hello</h2><p>Snaben is made in Sydney. Write to <a href={SUPPORT_MAILTO}>{SUPPORT_EMAIL}</a> and a person answers, usually the same day.</p></Reveal>
        </div>
      </section>
    </Site>
  );
}
