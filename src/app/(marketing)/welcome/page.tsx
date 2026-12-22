import type { Metadata } from "next";
import { RegisterForm } from "./RegisterForm";
import Image from "next/image";
import Link from "next/link";
import { CountUp, Reveal, Tilt } from "./Motion";
import { Compare, HeroVideo, Hours, Parallax, Pipeline, PlainWords, Words } from "./Live";
import { Calculator } from "./Calculator";
import { Faq } from "../Story";
import { Site } from "../Shell";
import { Story } from "../Story";
import { Screens } from "../Screens";
import { CURRENCY_NOTE, describePlanSize, describeTopUp, FOUNDING_MONTHS, FOUNDING_SEATS, PLANS, per, planOf } from "@/lib/catalog/plans";
import "./welcome.css";

export const metadata: Metadata = {
  title: "Snaben",
  description: "Snaben is a companion tool for Shopify stores. It reads the invoices, order forms and photographed paperwork your suppliers send and turns them into products, stock counts and price changes ready to import into Shopify. You check everything first.",
};

/**
 * The front door. Everything on it is true of the product as it stands today; nothing is
 * promised that is not built. The words are kept plain: a shop owner who has never heard of a
 * CSV should follow every sentence. The motion is in Motion.tsx; the look is in welcome.css.
 */
export default function WelcomePage() {
  return (
    <Site>
        {/* ---------------------------------------------------------------- hero */}
        <section className="hero" aria-labelledby="hero-title">
          <HeroVideo src="/media/hero.mp4" poster="/media/hero.jpg" />
          <div className="mesh" aria-hidden><i /><i /><i /></div>
          <div className="wrap">
            <Reveal className="eyebrow-wrap"><span className="eyebrow"><span className="pulse" />A companion tool for Shopify stores</span></Reveal>
            <Reveal delay={1}><h1 id="hero-title"><Words text="Supplier paperwork in." /><br /><span className="grad"><Words text="Shopify-ready products out." /></span></h1></Reveal>
            <Reveal delay={2} as="p" className="lede">
              Your suppliers send invoices, order forms and photos of paperwork. Snaben reads them and turns them into new products, stock counts and price changes for your Shopify store, set out the way your shop already does it. You check everything on screen before it goes anywhere near your store.
            </Reveal>
            <Reveal delay={3} className="ctas">
              <a href="#register" className="btn btn-meta btn-lg">Start free trial<span aria-hidden>→</span></a>
              <a href="#how" className="btn btn-ghost btn-lg">See how it works</a>
            </Reveal>
            <Reveal delay={4} as="p" className="note">14 days free on any plan. Works alongside your Shopify store, as an app for Windows and Mac or in your browser. A Snaben engineer sets it up with you.</Reveal>

            <Reveal delay={3} className="demo-wrap">
              <Parallax speed={0.08}>
              <Tilt>
                <div className="window hero-shot" aria-label="The review table, with a supplier's order read into it">
                  <div className="chrome"><i /><i /><i /><span className="url">Snaben · Northwind order 1182 · Check the products</span><span className="live"><b /> 7 products · 12 sizes and colours</span></div>
                  <div className="shot"><Image src="/shots/table.jpg" alt="The review table: every product and variant from a supplier's order with barcode, options, stock, cost and price, and the order's totals" width={1800} height={1433} sizes="(min-width: 1100px) 1040px, 100vw" priority /></div>
                </div>
              </Tilt>
              </Parallax>
            </Reveal>
          </div>
        </section>

        {/* -------------------------------------------------------------- facts */}
        <section className="facts" aria-label="In short">
          <div className="wrap">
            <Reveal className="fact" delay={0}><b>Any file your supplier sends</b><span>Spreadsheets, PDFs and photos, handwriting included.</span></Reveal>
            <Reveal className="fact" delay={1}><b>Learns how your shop does things</b><span>Your own Shopify product list teaches it your names, categories and tags.</span></Reveal>
            <Reveal className="fact" delay={2}><b>You stay in control</b><span>Snaben makes the import file. Nothing changes in your store until you import it.</span></Reveal>
            <Reveal className="fact" delay={3}><b>Set up with you</b><span>A Snaben engineer on a call, using your own invoices.</span></Reveal>
          </div>
        </section>

        {/* -------------------------------------------------------------- sends */}
        <section className="brands sends" aria-label="What your suppliers send">
          <div className="brands-label">Works with whatever your suppliers already send</div>
          <div className="marquee" aria-hidden>
            <div className="track">
              {[0, 1].map((k) => ["Spreadsheets", "PDF invoices", "Order confirmations", "Photos of order forms", "Price lists", "Spec sheets", "Barcode lists", "Scans with pen marks", "Your Shopify product list"].map((t) => <span key={`${k}-${t}`}>{t}</span>))}
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------ journey */}
        <section className="journey" aria-labelledby="journey-title">
          <div className="wrap">
            <Reveal className="head center">
              <span className="eyebrow">The journey</span>
              <h2 id="journey-title">From the pile on your desk to your online shop.</h2>
              <p className="lede">Scroll, and watch the paperwork travel. Point at a stop to read what happens there.</p>
            </Reveal>
            <Pipeline />
          </div>
        </section>

        {/* ---------------------------------------------------------------- how */}
        <section id="how" className="band">
          <div className="wrap">
            <Reveal className="head center">
              <span className="eyebrow">How it works</span>
              <h2>Three steps. The last one is you checking.</h2>
              <p className="lede">Snaben does the reading and the matching. You look at the result and press import. Nothing goes into your store on its own.</p>
            </Reveal>
            <Story
              steps={[
                { title: "Drop in what the supplier sent", text: "A spreadsheet, a PDF or a photo from your phone, handwritten notes and all. Snaben reads the printed text and the pen marks: a price written in the margin is the retail price, a percentage is a discount, a year is the season." },
                { title: "Snaben turns it into products", text: "Each line is matched to what you already sell by barcode, code or name. New products get a name, a category, tags and a price the way your shop normally does it, learned from your own Shopify product list." },
                { title: "Check it, then import it", text: "Every product in one table, every change listed. Download the Shopify file and import it yourself, when you are ready." },
              ]}
              panels={[
                <div key="in" className="sp sp-in"><div className="sheet"><span className="pen">×3</span><i /><i /><i /><i /><span className="pen two">YT 27</span></div><div className="cap">The order form, photographed</div></div>,
                <div key="shape" className="sp sp-shape"><div className="rowz"><div className="r h"><span>Product</span><span>Type</span><span>Tags</span><span>Price</span></div><div className="r"><span>Merino Crew Sweater</span><span>Knitwear</span><span>merino · winter</span><span>$139</span></div><div className="r"><span>Trail Runner 2</span><span>Footwear</span><span>trail-running</span><span>$179</span></div><div className="r"><span>Daypack 22L</span><span>Bags</span><span>daypacks · travel</span><span>$129</span></div></div><div className="cap">Named, filed, tagged and priced your way</div></div>,
                <div key="check" className="sp sp-check"><div className="grid"><div className="cell ok">✓ 7 products</div><div className="cell ok">✓ 12 sizes and colours</div><div className="cell warn">! 1 to check</div><div className="cell dl">↓ Shopify file</div></div><div className="cap">You check, you press import</div></div>,
              ]}
            />
          </div>
        </section>

        {/* ------------------------------------------------------------ product */}
        <section id="product" className="band grey">
          <div className="wrap">
            <Reveal className="head">
              <span className="eyebrow">What it does</span>
              <h2>Everything a delivery needs, done in an afternoon.</h2>
            </Reveal>
            <div className="bento">
              <Reveal className="tile big" delay={0}>
                <div className="tile-shot"><Image src="/shots/table.jpg" alt="The review table" width={1800} height={1433} sizes="(min-width: 860px) 560px, 100vw" /></div>
                <h3>New products</h3>
                <p>Turn invoices and order confirmations into products ready to import. Snaben reads the paperwork, adds what the spec sheet and barcode list say, then names, categorises, tags and prices each product, with a description and pictures in the right colour from the brand&rsquo;s own website.</p>
              </Reveal>
              <Reveal className="tile" delay={1}>
                <div className="tile-shot"><Image src="/shots/prices-stock.jpg" alt="Prices and stock" width={1800} height={1138} sizes="(min-width: 860px) 360px, 100vw" /></div>
                <h3>Prices and stock</h3>
                <p>Change what you already sell by saying it in plain words. Put a brand on sale, clear last season, or add a delivery to your stock. Every change is shown before anything moves.</p>
              </Reveal>
              <Reveal className="tile" delay={2}>
                <div className="tile-shot"><Image src="/shots/tidy-photo.jpg" alt="Tidy a document" width={1800} height={1138} sizes="(min-width: 860px) 360px, 100vw" /></div>
                <h3>Tidy a document</h3>
                <p>Turn a photo of marked-up paperwork into a clean table. Anything Snaben is unsure of is flagged for you. Save it as a file the other jobs can use.</p>
              </Reveal>
              <Reveal className="tile" delay={3}>
                <div className="tile-shot"><Image src="/shots/catalogue-setup.jpg" alt="Teach Snaben your catalogue" width={1800} height={1138} sizes="(min-width: 860px) 360px, 100vw" /></div>
                <h3>Learns your shop</h3>
                <p>Snaben starts knowing nothing about you. Your Shopify product list teaches it your categories, your menus, how you spell your tags and what each brand&rsquo;s listings look like.</p>
              </Reveal>
              <Reveal className="tile" delay={4}>
                <div className="tile-ui app-ui"><div className="dock"><span className="win">▣</span><span className="mac">⌘</span></div><span className="lbl">Snaben-Setup.exe · Snaben.dmg</span></div>
                <h3>Runs on your own computer</h3>
                <p>An app for Windows and Mac that keeps its data on your machine. Or use it in your browser if you prefer. Your supplier cost prices stay with you unless you choose otherwise.</p>
              </Reveal>
            </div>
          </div>
        </section>

        {/* ----------------------------------------------------------- screens */}
        <section id="screens" className="band">
          <div className="wrap">
            <Reveal className="head">
              <span className="eyebrow">The product</span>
              <h2>What it looks like with a real order loaded.</h2>
              <p className="lede">These are real screens from Snaben with a supplier&rsquo;s order read in, not drawings. Pick one to see it.</p>
            </Reveal>
            <Reveal delay={1}><Screens /></Reveal>
          </div>
        </section>

        {/* ------------------------------------------------------------ try it */}
        <section id="try" className="band grey">
          <div className="wrap">
            <Reveal className="head">
              <span className="eyebrow">Try it</span>
              <h2>Have a play. Nothing here touches a real shop.</h2>
              <p className="lede">Two small demos of what Snaben does all day: reading messy paperwork, and changing prices when you ask in plain words.</p>
            </Reveal>
            <div className="tryit">
              <Reveal className="try-card" delay={0}>
                <h3>Drag to see the paperwork become a table</h3>
                <Compare />
                <p className="how">The rep&rsquo;s photographed order form on the left. The table Snaben makes of it on the right, pen marks included.</p>
              </Reveal>
              <Reveal className="try-card" delay={1}>
                <h3>Watch a price change, asked for in plain words</h3>
                <PlainWords />
                <p className="how">You say what should change. Snaben shows every cell that moves before you download the file for Shopify.</p>
              </Reveal>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------- saves */}
        <section className="band" aria-labelledby="saves-title">
          <div className="wrap saves">
            <Reveal>
              <div className="big"><CountUp to={10} suffix=" hours" /><small>saved on a 50-product delivery, checking included</small></div>
            </Reveal>
            <Reveal delay={1}>
              <h2 id="saves-title" style={{ fontSize: "clamp(24px, 3vw, 34px)" }}>The same delivery, two ways.</h2>
              <p className="lede" style={{ marginTop: 12, fontSize: 16 }}>Typing 50 products into Shopify by hand takes most of two days. With Snaben it is a couple of hours, and most of that is you checking.</p>
              <Hours hand={12} snaben={2} />
            </Reveal>
          </div>
        </section>

        {/* ----------------------------------------------------------- proof */}
        <section className="band night">
          <div className="glow" aria-hidden />
          <div className="wrap">
            <Reveal className="head">
              <span className="eyebrow dark">Where it came from</span>
              <h2>Started as a side project. Proven on real paperwork.</h2>
              <p className="lede">Snaben began as a side project at university and has since been used in a retailer in Sydney, where a whole buying season went through it line by line: twenty-odd suppliers, every kind of file they send, every rule the catalogue had. That is why the first invoice from any supplier reads well, whatever your shop sells.</p>
            </Reveal>
            <Reveal delay={1} className="quote-card">
              <p className="quote">&ldquo;A product name is the loosest way to match, so Snaben is strictest with it. Whole words only, never part of a word, and if a name could be two different products it asks you rather than guessing.&rdquo;</p>
              <p className="cite">From the engineering notes. The product is built this carefully all the way down.</p>
            </Reveal>
            <div className="proof">
              <Reveal delay={1}><b>Every size and colour gets its own line</b><span>Not squeezed into the product name. Each one gets its own barcode and stock count, the way Shopify expects.</span></Reveal>
              <Reveal delay={2}><b>Name matches are checked with you</b><span>If an invoice has no barcodes, Snaben matches by name and asks whether it is the same product or this year&rsquo;s model.</span></Reveal>
              <Reveal delay={3}><b>Pictures in the colour you ordered</b><span>Taken from the brand&rsquo;s website, matched to the colour on the order, resized and centred.</span></Reveal>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------- who */}
        <section id="who" className="band">
          <div className="wrap">
            <Reveal className="head">
              <span className="eyebrow">Who it&rsquo;s for</span>
              <h2>Shopify stores whose suppliers send paperwork, not data feeds.</h2>
              <p className="lede">Most specialty shops run on order forms and PDFs. If a delivery starts with a pile of them, Snaben is for you. It starts blank and learns your catalogue, so it does not matter what you sell.</p>
            </Reveal>
            <div className="fit four">
              <Reveal className="card" delay={0}><span className="label">Sizes, colours, seasons</span><h3>Outdoor and sports</h3><p>Clothing, footwear, packs and hardware. New model years every season and sizes in two different scales.</p></Reveal>
              <Reveal className="card" delay={1}><span className="label">Colours and size runs</span><h3>Fashion and footwear</h3><p>One style in six colours and eight sizes is one product with 48 sizes and colours, not 48 lines typed by hand.</p></Reveal>
              <Reveal className="card" delay={2}><span className="label">Long catalogues</span><h3>Home and lifestyle</h3><p>Kitchen, gifts, toys, stationery: lots of suppliers, small orders, and a list of tags nobody wants to retype.</p></Reveal>
              <Reveal className="card" delay={3}><span className="label">Starts blank, learns yours</span><h3>Bikes, fishing, anything specialist</h3><p>Tell us which supplier gives you the most grief and that is where setup starts.</p></Reveal>
            </div>
          </div>
        </section>

        {/* -------------------------------------------------------------- data */}
        <section id="data" className="band grey">
          <div className="wrap">
            <Reveal className="head">
              <span className="eyebrow">Your data</span>
              <h2>Your cost prices stay on your computer.</h2>
              <p className="lede">The desktop app keeps its database and every file you upload on your own computer. The only things that leave it are the ones we list, and we list them all.</p>
            </Reveal>
            <div className="data">
              <Reveal className="dcard" delay={0}><span className="ico" aria-hidden>🖥</span><h3>On your computer</h3><p>Your suppliers, prices, imports and staff logins live in Snaben&rsquo;s data folder on your PC or Mac. Uninstall it and the folder is still yours.</p></Reveal>
              <Reveal className="dcard" delay={1}><span className="ico" aria-hidden>🛡</span><h3>Nothing changes in your store on its own</h3><p>Snaben makes a Shopify file. You look at the table, download the file and import it. There is no link that can change a listing without you.</p></Reveal>
              <Reveal className="dcard" delay={2}><span className="ico" aria-hidden>🤖</span><h3>Reading by AI, included</h3><p>Documents are read by Claude, an AI from Anthropic, which does not train on them. Only the document is sent, never your catalogue. <Link href="/privacy">Exactly what leaves your computer.</Link></p></Reveal>
            </div>
          </div>
        </section>

        {/* --------------------------------------------------------- questions */}
        <section id="questions" className="band">
          <div className="wrap qa">
            <Reveal className="head">
              <span className="eyebrow">Questions</span>
              <h2>The ones shop owners ask first.</h2>
              <p className="lede">The rest are on the <Link href="/faq">questions page</Link>, and a person answers the ones that are not.</p>
            </Reveal>
            <Reveal delay={1}>
              <Faq items={[
                { q: "Is Snaben a Shopify app?", a: <p>It is a companion tool that works alongside Shopify, not an app installed inside your store. It learns your catalogue from your Shopify product list and gives you back Shopify files to import, so nothing in your store changes until you import them. Snaben is not affiliated with Shopify.</p> },
                { q: "Do I need my own AI account?", a: <p>No. AI reading is included in every plan. If you would rather have the reading billed to your own Anthropic account, you can paste your own key in Settings.</p> },
                { q: "What happens with the first invoice from a new supplier?", a: <p>Snaben tells you it is a new layout and asks you to check the five things that most often go wrong. What you fix is remembered for that supplier. During setup you can do this for every supplier at once, from one example each.</p> },
                { q: "Does it work for shops that are not outdoor or sports?", a: <p>Yes. Snaben starts blank and learns your categories, menus, tags and naming from your own Shopify product list. It does not matter what you sell.</p> },
                { q: "How does the free trial work?", a: <p>Every plan starts with 14 days free and no card. You pick a plan when you set up, use everything, and a person from Snaben gets in touch before the trial ends. Nothing is charged until you have said which plan you want.</p> },
              ]} />
            </Reveal>
          </div>
        </section>

        {/* ---------------------------------------------------------- pricing */}
        <section id="pricing" className="band grey">
          <div className="wrap">
            <Reveal className="head">
              <span className="eyebrow">Pricing</span>
              <h2>Priced by how much paperwork you do each month. Work out what it saves you.</h2>
              <p className="lede">Listing 100 products by hand takes someone a full day. Snaben reads, matches and prices them in about 15 minutes, and you check the table. Put your own numbers in to see the saving.</p>
            </Reveal>
            <Reveal delay={1}><Calculator /></Reveal>
            <p className="soft" style={{ fontSize: 13, textAlign: "center", margin: "0 0 12px" }}>{CURRENCY_NOTE}</p>
            <div className="plans" aria-label="Plans">
              {PLANS.map((p, i) => (
                <Reveal key={p.id} className={`tier${p.foundingPrice ? " featured" : ""}`} delay={i}>
                  {p.foundingPrice && <span className="tier-tag">Founding price for the first {FOUNDING_SEATS} shops</span>}
                  <h3>{p.name}</h3>
                  <p className="tier-blurb">{p.blurb}</p>
                  <div className="tier-price"><span className="cur" aria-hidden>$</span><span className="amt">{p.foundingPrice ?? p.price}</span><span className="per">{per()}</span></div>
                  {p.foundingPrice && <p className="soft" style={{ fontSize: 13, margin: "-6px 0 10px" }}>Held for {FOUNDING_MONTHS} months, with the code we send you. ${p.price} a month after that.</p>}
                  <ul className="ticks">
                    <li>{describePlanSize(p)}</li>
                    <li>{p.people}</li>
                    <li>{p.reading === "included" ? "AI reading included, nothing else to buy" : "Reading billed to your own Anthropic account"}</li>
                    <li>Set up for you by a Snaben engineer</li>
                    {p.id === "pro" && <li>An engineer on call through your season</li>}
                  </ul>
                  <Link href={`/account/signup?plan=${p.id}`} className={`btn ${p.foundingPrice ? "btn-meta" : "btn-grey"}`}>Start free trial</Link>
                </Reveal>
              ))}
            </div>
            <p className="soft" style={{ fontSize: 13.5, textAlign: "center", margin: "14px 0 0" }}>{describeTopUp()}, on any plan with reading included. Change plan whenever you like.</p>
            <div className="signup">
              <Reveal className="fde" delay={1}>
                <span className="eyebrow">Set up for you</span>
                <h3>A Snaben engineer sets it up with you. Not a help centre.</h3>
                <p>Every plan starts the same way: a Snaben engineer gets on a call with you, loads your Shopify catalogue so Snaben learns how you name and file things, and reads your first invoices with you, supplier by supplier, fixing anything in the wrong column until it reads the way you would. What you settle together is remembered for every invoice after.</p>
                <ul className="ticks">
                  <li>14 days free, no card needed</li>
                  <li>Windows and Mac app, or in your browser</li>
                  <li>Your data stays on your computer</li>
                  <li>Change plan whenever you like; nothing stops if a busy month runs over</li>
                </ul>
              </Reveal>
              <Reveal delay={2} className="form-card">
                <div id="register">
                  <h3>Start your 14-day trial</h3>
                  <RegisterForm />
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        {/* -------------------------------------------------------------- cta */}
        <section className="cta">
          <div className="wrap">
            <Reveal>
              <h2>Your next season&rsquo;s paperwork, read for you.</h2>
              <p className="lede">Two weeks free on any plan, then ${planOf("ownkey").price} a month with your own key or from ${planOf("starter").price} a month with reading included. A Snaben engineer sets it up with you on one of your own supplier invoices.</p>
              <a href="#register" className="btn btn-meta btn-lg">Start free trial<span aria-hidden>→</span></a>
            </Reveal>
          </div>
        </section>
    </Site>
  );
}
