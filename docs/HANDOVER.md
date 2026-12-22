# Rubin — handover

> This copy of the code is **Snaben**, the product made from Rubin. Alpsport's own Rubin lives in
> the business's repository and is not changed from here. See `SNABEN.md` for what Snaben is and
> what differs. Everything below describes what the shop told us and decided while Rubin was
> built; in Snaben those conventions are the snow-and-outdoor rules pack, and the shop's own are
> learned from its export.

Read this first. It is what a new Claude session (or a new developer) needs to know that is not in
the code: what the shop is, what it asked for, the rules it told us, what was decided, and what is
still open. The code is the source of truth for behaviour; this is the source of truth for *why*.

Rubin is an internal tool for Alpsport, a ski and snowboard retailer in Sydney, run by Justin. It
turns supplier paperwork into Shopify product CSVs, applies price and stock changes to Shopify
exports, and tidies photographed paperwork into tables. The shop imports the CSVs into Shopify by
hand; nothing here talks to the store. (Rubin also writes supplier invoices out as bills for
QuickBooks Online; Snaben does not — that section was taken out of this copy on 2026-10-14.)

## The pages

| Menu | Route | What it does |
| --- | --- | --- |
| Home | `/` | Three job cards, "carry on where you left off", numbers and activity folded away. |
| New products | `/batches` | An import batch: upload invoices, order forms, spec sheets and photos; chat the instructions; build products; review and price; export one CSV per brand or kind. |
| Prices and stock | `/bulk` | Load Shopify exports, say a change in words (a sale, a clearance, a mount charge, a cost change) or add a delivery (order form plus spec sheet plus invoices), check every changed cell, download the updated file, or only some kinds of product from it. |
| Tidy a document | `/tidy` | A photo or PDF of scribbled-on paperwork read into an editable table and saved as a CSV the other pages take. |
| Price calculator | `/pricing` | The markup and margin rules, GST and FX. |
| History | `/history` | The audit log. |
| Settings | `/settings` | Users, API key, rules. |

Theme: Meta blue (`--meta #0866ff`), system font, big plain controls, emoji chips on menu items
and buttons. The owner asked for "extremely easy UI" and buttons "mimicking Meta's".

## How the shop works (rules it told us)

**Signing in when the accounts will not (2026-10-19).** The shop could not sign in with
reception@ and contact@alpsport.com.au. Two changes:
- The database fallback (db.ts `reachableStore`) only moves to another attached store when it
  holds the shop's accounts, and asks the configured database twice first (a sleeping Neon
  database times out on its first answer). It used to move to any store that answered, an empty
  one included, and stay there.
- A recovery sign-in, set in Vercel and nowhere else: `RUBIN_RECOVERY_EMAILS` (comma-separated)
  and `RUBIN_RECOVERY_PASSWORD` (12+ characters). Signing in as a listed email with that password
  makes sure the account exists as an admin with that password. Remove both once in.
A failed sign-in now says when the email has no account, and which database the site is reading
when it is not the configured one.

**One year tag per product (asked 2026-10-19).** A product carries exactly one of its season
(2026, 2027…) or the 2999/2998 markers. A year given in the batch chatbox — as the season or as a
tag — replaces the file's year rather than sitting beside it, and the title and handle carry it
too (`oneYearTag` in product-tags.ts; the chat's year is set as the lines' season in pipeline.ts).

**A new product is titled as the supplier's page titles it (asked 2026-10-16), for search.** When
a product link is read and the page is surely that product, the title becomes the page's own name
(`page-title.ts`): the site's name after a bar or dash dropped, no brand in front (the SEO title
carries it), no gender anywhere in it, and the season year after it as always. Only new products —
one the shop already lists keeps its listed name — and only a model's own product: a binding
package or a wide/low-bridge fit sharing the ski's page keeps its own name. The handle (the URL) is
not changed.

**A rebuild keeps what the products gathered (fixed 2026-10-16).** Column mapping and the chatbox
rebuild every product from the order lines. The link, the description and pictures its page gave,
a web lookup's copy, the page's title and pictures added by hand are noted first and given back to
the product rebuilt in its place, matched by handle or else by name (`rebuild-keep.ts`). The shop
had pasted links, gone back to Column mapping, exported, and lost them all.

**The batch chatbox rebuilds at once (asked 2026-10-15).** An instruction typed on a batch is read
and the products are built again with it in the same request — whether or not they had been
built, and even where they were edited by hand on the review page (the reply says the edits were
replaced). Only a file whose columns still need mapping holds it back, and the reply says which.

**AI answers and the token allowance.** The model thinks before it answers and the thinking comes
out of the same `max_tokens`; small allowances (2,000-8,000) cut answers off mid-JSON, which showed
as "No API key is set, so the build cannot be checked" though a key was set. Every call now
streams with 32,000 (the bill reader 64,000), and the build check says when an answer came back
unreadable rather than blaming the key.

**The Prices and stock preview shows both prices (asked 2026-10-16).** Every line of the change
preview carries the variant's price and compare-at, each as it was → as it becomes
(`Change.prices`, filled in at the end of `applyPlan`), whatever column the line itself is about.
The downloaded change list has the same four columns.

**Which Claude model (chosen 2026-10-15, for cost).** `EXTRACTION_MODEL` is Claude Opus 5.5
($4/$20 per million tokens in/out, cheaper than the Opus 5 it replaced) for everything that reads:
invoices, scans, handwriting, product pages, bills, the Prices and stock chat, the build check.
`LIGHT_MODEL` is Claude Haiku 5.5 (about $0.10/$0.50) for colour checks on pictures, SEO lines and
reading the batch chat. Both can be overridden in Vercel with `CATALOG_AI_MODEL` /
`CATALOG_LIGHT_MODEL`. Neither accepts thinking switched off or a forced tool; set `effort`
explicitly (both default to `medium`). Fast mode for photographed invoices (twice the price) is off
since 2026-10-15 at the shop's choice; `CATALOG_FAST_READS=1` turns it back on. The build check
still runs by itself after every build, also the shop's choice.

**Snow clothing is named by gender (asked 2026-10-19), the one exception to the rule below.** A
snow garment — any Type under Snow Clothing: jackets, pants, midlayers, baselayers, headwear,
socks, streetwear — is built as a men's and a women's product, each titled with it on the front:
"Men's Cyclic GORE-TEX 2L Jacket 2027". Burton's jackets had come through with no gender in the
title. A unisex garment still carries none, and Kids' is unchanged (`gender-title.ts`, used by the
grouping and by a page read).

**A page for each colour (asked 2026-10-19, again 2026-10-20).** On the review page and on Prices
and stock, a new product in more than one colour is asked for a separate page per colour: each
colour's box is shown from the start, saying "paste the Black page here, with Black selected". It
can have its own page as well, for the description. Each colour's page gives that colour its pictures, and the first of them becomes the Variant Image
of every size in that colour; the description comes from the product's own page, or the first
colour's when it has none. Kept on the product as `colourLinks`, and through a rebuild. On Prices
and stock, every line the delivery will build is asked for its page, even one the preview could
not yet group into a product (a Dakine upload that also had quantity updates built a new product
without asking).

**Tents and footprints (Nemo, from Outdoor Agencies, asked 2026-10-22).** "FP" on any invoice is a
footprint ("NEM Dagger 2P FP" is the Dagger 2P Footprint), and a distributor's three- or four-letter
brand code on the front ("NEM") comes off with the brand. The shop lists a tent with two variants,
the tent alone and the tent with its footprint, both on the TENT's barcode; the footprint is its own
product. On Prices and stock a tent's barcode lands on the tent-alone variant (not a clash), and
after the counts go on, every with-footprint variant of a tent that arrived, or whose footprint
arrived, is set to the smaller of its tent-alone count and the footprint's stock: never more than the
tent alone, nothing while there is no footprint (`footprints.ts`). A footprint fits a tent when its
name without "Footprint" is in the tent's ("Dagger 2P" in "Dagger OSMO 2P Tent"); two that fit
equally leave the tent alone, with a note. The option may be written "Tent + Footprint" / "Tent
Only" or as an option named Footprint, Yes / No. A freight, postage or handling line without a
barcode is a charge and is dropped when the invoice is read.

**Large exports on Prices and stock (2026-10-26).** A 2,500-product export with a 73-row sheet made
the browser call the page unresponsive: one change took 1.8s and Apply all ran every change, then
every preview, in one go (about two minutes frozen). Now: `parseCsv` reads in runs instead of a
character at a time (identical output, fuzz-checked); `applyPlan` keeps the last few files it has
read (the file one change writes is what the next reads) and skips writing and re-checking a file it
did not change; previews (`{ preview: true }`) list the changes without writing the file — the file
is written and proved when applied. The page applies one change at a time with a pause between and a
progress bar ("Applying 12 of 73…"), keeps nothing until the last is done, works out previews a row
at a time (Apply all waits for them), and no longer re-reads every export on each redraw (`keptFor`).
73 real changes on a 2,850-product file: 61s before, about 14s now, without freezing.

**History on Prices and stock (asked 2026-10-26).** "A history similar to New Products." (Rubin
keeps one for its Bills page too; Snaben has no Bills page.) Each download of the updated files (whole, or only some kinds) and each download of the
bills sheet is kept as a run (`WorkRun`): who, when, a title, what was done (each change and its
lines; each bill's supplier, number, dates, total and any discrepancy), the documents it came from,
and counts. The files handed over are kept with it (`WorkRunFile`), gzipped in the browser and stored
in the database — not the file store, which can be public, since the exports and the sheet carry the
shop's costs. Only the newest 40 runs of each kind keep their files (older runs keep their summary);
a run whose files come to more than about 7MB compressed is kept without them. The list is at the
foot of each page, files downloadable again from `/api/catalog/runs/<file id>` (signed-in only).
Saving the run never gets in the way of the download: a failure is logged in the browser console.

**A sheet's product group is found among the tags (asked 2026-10-26).** The buyer's sheet says
"gloves", "apres", "snow socks", "ski and board bags"; the export keeps those shelves in tags
("ski-gloves", "apres-boots", "socks", "ski-and-snowboard-bags") with a heading Type ("Ski
Accessories"). `categoryIn` (adjust-plan.ts) resolves the group: a Type of that name; else the ski
shelf "ski <name>" (gloves are the 181 ski-gloves, not the 17 tagged plain "gloves"); else a tag of
that name; else the Type or tag whose words hold every word asked for ("snowboard" holds "board",
not "snow"); else the same without "snow"/"adult"/"other"; and a Type plus a tag ("snow clothing
midlayer" is Snow Clothing's midlayers, "kids snow cloth" Snow Clothing + kids). Nothing near
enough still blocks the row. The planner passes the sheet's own word for the group, never a
broader heading Type.

**The buyer's sale sheet on Prices and stock (2026-10-26).** Nothing was applied from a sale sheet,
for three reasons now fixed. (1) A blank year tag skipped the row; the shop leaves it blank for
shelves whose products carry no year (socks, poles, apres, midlayers), so a blank year is every
year, as "all" is. (2) The sheet dropped beside the export, or in the Order form / Invoices boxes,
went to the invoice reader; `classifyDocumentAction` now tells a sale sheet by its columns and sends
it to the sheet reader wherever it is dropped. (3) Loading an export cleared a sheet already given;
the last sheet is now re-read against the files as they stand (and a sheet given before any export
waits for one). The sheet's changes are still approved on screen ("Apply all").

**An invoice and its order sheet together, on Prices and stock (asked 2026-10-22).** What arrived and
what it cost often differ from what was ordered, so both can be loaded with the exports. The card
has two boxes (asked again 2026-10-22): "Order form" (one; usually the one with the barcodes) and
"Invoices" (any number — an order shipped in parts is one delivery). Either works alone. Which is the invoice is
read off the files (a name with "invoice", a PDF) — `invoiceFirst` in `invoice-merge.ts`. Each
invoice line is paired with its order line by barcode, then item code, then name + size + colour,
never guessed between two. The count and the cost are always the invoice's; the barcode, size,
colour, kind and recommended retail come from the order sheet where the invoice has none, and the
order sheet's name is kept. A line ordered and not invoiced did not arrive and is left out; an
invoice line with no order line is taken as it is. The page lists costs and counts that changed.

**"Regular" is never a width (asked 2026-10-22).** A Burton boot on Prices and stock came out with a
made-up "Regular" Width variant: the order's fit column said Regular, which the import cleared but
the delivery builder did not. `withFit` now drops a default fit on every path; Wide, Low Bridge and
the like still go on the name.

**No brand in a title, wherever the page puts it (2026-10-22).** Burton's pages write "Men's Burton
Cartel X Re:Flex", and the brand was only taken off the very front. `withoutVendor` now takes it off
after a Men's / Women's / Kids', and with its ® or accents (Völkl).

**A colour's page always gives that colour its pictures (2026-10-22).** A White Cartel X link took no
pictures: Burton shows every colour on one page, the product's own link had brought those pictures
in already, and a picture already there was counted as nothing taken. It is now marked as that
colour's and put on its variants. A read whose model picked no picture keeps the page's or the
store's own instead of none.

**No colour in any title, ever (asked 2026-10-20).** Not even when the brand's own page writes one.
The order's colour for the line comes out of its name before grouping, so every colour of a model
is one product; a page's title loses the product's colours, and a colour after a dash, bar, comma
or in brackets on the end ("Boot Backpack 50L - Black"). A colour word inside a model's name
("Black Pearl 88") stays (`title-colour.ts`).

**One size is no size (asked 2026-10-20).** A line any invoice sizes "OS", "O/S", "OSFA" or "One
Size" is not made a Size variant, and the product has no Size option at all (`isOneSize` in
`grouping.ts`).

**Dakine bags are ski accessories (asked 2026-10-20).** Dakine is a snowsport brand: every Dakine
bag or pack, and a boot or ski backpack by anyone ("Boot Backpack 50L" had gone out as a hiking
pack), is Type Ski Accessories with the ski and boot bag tags (`ski-and-boot-bags`, `snow-bags`,
`snowboard-bags`, `ski-and-snowboard-bags`, `ski-accessories`), never on the Outdoor menu
(`isSnowBag` in `packs.ts`).

**Pictures from a page, at full size (asked 2026-10-20).** A page read takes each picture without
the page's cut-down size ("_600x", "?width=533", Cloudinary "w_400", "?sw=500") — `image-url.ts`.
A site that refuses this server is read through the API, which is now told to list the product's
pictures, and given the Shopify store's product data address to fetch them from. When none of a
page's pictures is the colour ordered they are all kept rather than none, with a note to give that
colour its own page.

**No gender in any title (asked 2026-10-15).** "Men's", "Women's", "Ladies", "Unisex" never go in a
product's title, whether the supplier's name carries them or the shop's older listings do
(`withoutGender` in `mapping.ts`, used by the import, the delivery builder and the grouping). The
gender is kept on the line and goes into the tags; where men's and women's of one model share a
name, the handle carries it ("womens-talon-22-2027") so Shopify keeps them as two products.
Kids', Youth and Junior are an age, not a gender, and stay.

**Ski categories from an order form (asked 2026-10-20).** A new ski's riding-style shelf came only
from a terrain column, which Black Crows' form has none of, so none showed. The grid reader now
keeps each ski's section and waist as its terrain ("ALL TERRAIN SKIS, 88mm waist"); "all terrain"
reads as Frontside & All-Mountain, "big mountain" as Freeride & Powder, "touring" as Touring, and
where the words say nothing a waist of 100mm or more is Freeride & Powder, narrower Frontside &
All-Mountain. On Prices and stock a new product given a page is now titled as the page titles it,
with the year after, as on the review page.

**PDF orders with a size grid under each product (Atomic, asked 2026-10-19).** A buy-plan PDF
(Brandscope's: name, SKU:, Style:, W/S:, R/R:, Qty:, then a row of sizes with quantities printed
under them) is read by position with no model (`extract/pdf-grid.ts`): each size's place along its
row comes from where the row starts and how wide it is, and each quantity goes to the size it sits
under. The grid has to add up to the product's Qty: or it is named. "24X" is a half size, 24.5 —
also taught to the AI reader and to every mapped size. Mondo sizes file as Ski Boots, lengths as Ski
Poles when the order speaks of poles and not skis, a name ending " W" is women's, and the brand is
the "Brand Name:" on the order. Used for new products and on Prices and stock. A filename with two
years ("…NOV_2026…-2027-Retail") takes the later one as the season.

**Boot order forms (Dalbello, asked 2026-10-19).** Dalbello's form has item codes but its Mondo
sizes ("225" … "325") sit across the heading row before "Total Qty", and only the first section's
heading says RRP. The code reader now takes a run of sizes wherever it sits, carries the RRP column
down to sections that leave it unheaded, and on a form that says it is ski boots writes the sizes
as the shop does (245 → 24.5) and files the lines as Ski Boots. The Sizes column ("MS 245-305")
gives the gender: MS men's, LS women's, JR kids, UNI unisex. Cost is the Indent figure, as on
Sportrade's other forms. A file whose lines name no brand takes it from the filename
("Dalbello_MAY_2027_Order_.xlsx"), and a boot's 24.5 goes to Size, never a ski's Length.

**Size-grid order forms with no item codes (asked 2026-10-19).** A distributor's order workbook —
the shop's Black Crows / ATK / Roxa / Mountain Flow / Out Of form — prices every model on a row and
leaves a box per size. It is read by `grid-form.ts`, by what is in it: heading rows are the rows of
sizes or price headings, a row of one repeated word is the section ("ALL TERRAIN SKIS", kept as the
line's kind), a product is a row with a name and a price, a quantity is a small whole number in a
size box. "Size 1" … "Size 6" are the model's own lengths in its name, in order: "SATO (167, 173,
179, 185)" with a 1 under Size 2 is one Sato in 173. The name loses the lengths, NEW, UNI (kept as
unisex) and a weight ("- 370 GR"); a colour after it goes in the colour. Pre-order is the cost where
the form gives it, W/S otherwise; EX-STOCK is never read as a quantity. A tab is read this way only
when the code reader found nothing there, or this finds everything it did and more. Known gap: ATK's
spacer section is headed with pole lengths (120–145), so a spacer comes through with a length.

**No reader written for one brand's layout (asked 2026-10-15).** A supplier's file is read by
deducing what each column holds, not by where it sits or how one brand heads it:
`src/lib/catalog/columns.ts` knows a barcode by its check digit, a size (XS-XXL, S/M, WXS/S, O/S,
lengths, Mondo), a colour, a gender, a code, and the product's name as the words that tell
products apart. The order-form reader, the flat invoice reader and the mapping suggestions all
use it, and a heading is only evidence. Do not add "the name is the column beside the code" or any
rule that only holds for one supplier's form; make the deduction better instead.

**Mounting charge and the binding list (2026-10-20).** A drill mount is $59 and a system binding
$49 (`DRILL_MOUNT_FEE`, `SYSTEM_MOUNT_FEE` in packages.ts; mount.ts says which kind). The shop's
binding list — name, RRP, wholesale — is built in (`SHOP_BINDINGS` in binding-list.ts, at the shop's
request) and shown in Settings → Bindings for ski packages, where a newer sheet replaces it. Each new ski's package bindings
are ticked under the ski: on the review page (Ski packages panel, saved per batch and rebuilt) and
on Prices and stock. A package offers every ticked binding as its Binding Option, priced ski RRP +
binding RRP and costed ski cost + binding wholesale; several bindings make "… inc Binding Package",
one names it. Nothing is ticked for a ski by itself (asked 2026-10-20: an order came in with a
binding already chosen for every ski, which the shop does not want): a ski with no binding ticked
has no package until somebody picks one. The old men's Griffon / women's Squire default is gone,
bar a binding named in the batch's instruction chat. The picker is on the upload page under the product
links as well as on the review page (it had been on the review page only), and it lists every flat
ski whatever ski Type it carries ("Mens Skis", "Freeride & Powder Skis") and whether or not the
shop already lists it: an Atomic order's Bent 100 had no picker while its Bent 110 did.

**Bindings.** A ski package has a "Please Mount My Bindings" variant priced over its "Do Not
Mount" twin. The mounting charge differs by binding kind, and the classifier in
`src/lib/catalog/mount.ts` decides. Told by the shop, in this order, and the latest word wins:

- System (on a rail or plate, no drilling): Xpress, XP 10/11, NX 11, NX 12 Konect, anything that
  says Konect, Lowride, Kid 4 / Kid-X, Head PR/PRD/PRW, JRS, Joy SLR, Evo, Freeflex (race plate),
  Atomic M 10/12, MI 12, C 5 GW, L 6 GW, Colt, Salomon Z10–Z13, M11, Fischer RS, TPX/TPC/TP2, Elan
  EL/ELX/EMX/FusionX, Marker FDT 10/12, K2 M3 Quikclik, Völkl vMotion.
- Drill mount (the dear job): every touring binding, Pivot, Griffon, Squire, Strive, Jester,
  Warden, Attack, Comp J, Rockerace, **SPX 10, 11, 12, 13, 15**, **NX 7, NX 10**, **Marker FDT 7 /
  M7.0**, **Freeflex 11**. SPX on a Rossignol or Dynastar whose ski name carries a bare "K"
  (Forza 70 V-Ti K, Hero Elite ST Ti K) is the Konect version and stays system.
- The binding's own option is believed before the package title. Anything unplaced is drill.

**Mount price instruction** ("please mount should be $59 more than do not mount", "all flat drill
mount bindings including Marker FDT 7, M7.0, SPX 15 …"): `setMountPrice` on the Prices and stock
chat. It is always scoped to packages; "flat" there means the binding, not the ski. The charge
lands on the recommended retail in full and on the price by the same share, so a sale stays the
sale it was. Named bindings are honoured whatever the classifier says. A mounted variant on a
different sale from its twin moves by more than the charge; the page warns and lists them.

**Costs.** "Set the cost to $450" is `setCost`; "costs are up 5%" is `changeCost`. Neither
touches the price.

**Kinds of product.** A Burton order carries boards, bindings, boots, outerwear, gloves and bags.
On a batch, the kinds the order holds are tick-pills ("Kinds of product to work with"); unticked
kinds are set aside, kept with the batch, and built back when ticked. On Prices and stock the
same row narrows a delivery ("Kinds of product on this order"), and "Download only some kinds of
product" cuts the updated export down to those products, every row of each, under the same
headings. The chat understands "only the snowboards", "boards and bindings only", "leave out the
gloves".

**Name matches.** An invoice with no barcodes is placed on listings by name. Each such line must be
decided before the delivery applies: same product (stock goes up), new year's model (built), or
not it (left alone). A line whose name is on last year's listing is offered as this year's model.

**Burton.** burton.com is a Shopify store. A product page is read from the store's product data
(description, colour-matched pictures) and, since the site refuses the server's own visit, its
tech specs are fetched through the API. Burton's order form rows carry SKU = `105441CA02RG00M`
style codes and EAN barcodes; the spec sheet's 5-digit model is the SKU's first five characters;
the join is by barcode first. Burton's "Items and Descriptions" list only covers boards.

**Pictures.** Hosted pictures are flattened, trimmed, put on a square canvas (1000–2048px, product
filling 86%) and centred, so they do not look smaller on the shop. The colour ordered is matched
by looking at the pictures (vision), not by caption text, because captions were wrong.

**Tags and Types.** The shop's own exports are the authority on spelling: a heading is
hyphenated (`packs-and-bags`, `ski-accessories`), a sub-link is spaced (`hiking packs`,
`snow jackets`), with the exceptions listed in `src/lib/catalog/tag-spelling.ts`. The Type column
spells the menu's ampersand out ("Packs and Bags", "Climbing and Abseiling"). Packs are filed on
the Outdoor menu by what they are: hiking packs from 40 litres, daypacks under, travel packs,
hydration packs, duffels; a ski, board or boot bag is an accessory, and so is every Dakine bag. When a learned convention
changes a product's Type, the shelf tags move with it. Price bands, sizes and colours are
Shopify's own tags and are never written. Daypacks, hiking packs and travel packs also carry
`backpacks` (the shop asked for it on 2026-10-13); duffels and the hydration shelf, which holds
bare reservoirs, do not.

**Invoices with handwriting.** On a photographed order, "YT 23/24/25/27" headings are seasons, a
three-or-four-digit amount beside a line is the RRP, a percentage is a discount, struck lines are
skipped, and every other remark is kept as a note on the line.

**Outdoor shops (October 2026).** The same platform put into an outdoor shop struggled with
pictures and with invoice layouts it had never read. The causes were the ski shop's assumptions
left in the code: the reader's fields were ski-shaped (length in cm, width as a boot last, a ski
category list), spreadsheet size grids were only recognised with lengths across the top, colour
codes (BLK, 001) went through as colours, pictures were taken only from a page's markup (outdoor
brands' own shop software keeps them in scripts), and only 16 pictures were looked at for the
ordered colour. Each of these is now general: any size words across a grid, a free option for
capacity, volume, length or zip side, the kind of product from the shop's own list, colour
shorthand written out and bare codes not matched, pictures read from a page's scripts, and up to
32 looked at before the 16 kept. Real outdoor invoices and links that read badly are still wanted
as test cases.

**Blank slate, any trade (plan of 22 October 2026).** The plan is the Claude doc "Snaben Blank
Slate: Any Invoice, Any Shop". Trade knowledge now lives in `src/lib/catalog/trades/`, one data
file per trade (snow-and-outdoor, outdoor, none), chosen at setup as "Start from" and laid under
whatever the shop teaches. Reading is measured: `npm run eval:read` scores the reader against
documents with answer keys (a synthetic corpus in `samples/corpus`, the real one outside the
repository via `CORPUS_DIR`), and the synthetic corpus is a test that fails on any trade scoring
below `samples/corpus/baseline.json`. A document read by the AI is checked against the totals it
prints; a miss is re-read once, and one still off is flagged at the top of the review page.
The ski and snowboard rules (snowboard boots and bindings told apart by brand, accessories filed
under Ski or Snowboard Accessories, skis sent mounted named as binding packages) run only for the
snow pack, or for a shop whose own store or export shows it sells skis or snowboards (`snowTrade()`
in taxonomy.ts). The review screen's category choices are the shop's own rules', not a fixed list.
A line keeps every column the mapping had no field for, under the supplier's heading; where two
lines of one product would otherwise be the same variant, the column that tells them apart (a
sleeping bag's "Zip Side") becomes an option of its own (`extraOptions` in categorize.ts).

**Known suppliers, known layouts (phase 2).** Each file keeps its layout: the words of its column
headings (`layout.ts`). The lines of a supplier's exported or pushed batches are kept as examples —
the line as printed and what the shop settled it as — and the nearest few, same layout first, go to
the reader with the supplier's next document (`read-examples.ts`). A known supplier's document in
a layout it has never sent is read on the full model and the batch says so. A document whose lines
do not add up is put to the person on the review page ("Read it again" or "The lines are right");
until settled the export page lists it and a push asks for the override. Export is never stopped.
Reference knowledge per trade comes from `docs/KNOWLEDGE-PROMPT.md`, run by an agent once per trade.

**Industry expansion (memo of 23 October 2026).** Phase 0 de-skied the core: metafields come from
the pack (`ski.*` for the ski shop, `custom.*` for every other), the ski shop's habits are its
pack's starting point and every other shop starts plain, a ski's own fields and rules run only in
the snow trade, ski code lives in `trades/snow/`, and `deski.test.ts` holds the rest to a list
that can only shrink. Costs convert into the shop's home currency (`fxRateToHome` and the like in
code; the database columns keep their AUD names).

**Connecting Shopify.** A hosted copy with Snaben's Shopify app set up connects through an install
link in Settings: set SHOPIFY_CLIENT_ID and SHOPIFY_CLIENT_SECRET from the app in Shopify's Dev
Dashboard, FLODA_APP_URL to where Snaben is served, and list FLODA_APP_URL/api/shopify/callback as
an allowed redirect on the app. Tokens are expiring offline ones (an hour, with a 90-day refresh
token) and are refreshed before they lapse. A copy without the app connects with a pasted token.
Every product of a shop outside the snow trade goes out with its Shopify Standard Product Taxonomy
category (release 2026-08, `data/shopify-taxonomy.ts`, `npx tsx scripts/taxonomy.ts <release>` to
update); the packs place each of their kinds by hand, and other kinds are found by name or left
blank. The ski shop keeps its habit of filling only boards, downhill skis and sleeping bags.

**QuickBooks (Rubin only).** Rubin reads supplier invoices into QuickBooks bill sheets. Snaben
removed that section; the rules the shop gave for it (its one-row-per-bill sheet, supplier names
from its QuickBooks list, batch PDFs split into one bill per invoice, each supplier's payment
terms and the due dates worked from them, PAID stamps) live in Rubin's handover.

## Decisions and history, newest first

- 2026-12-22 **Reading is never priced on a page.** The owner: do not say on the site how much the
  reading is worth in money. Plans and the account page now describe the allowance only as what
  it buys ("reading included, about 50 invoices of 5 products a month"; a top-up "adds about 50
  more invoices"), the allowance bar shows a percentage instead of dollars used of dollars, and
  the Own key answer no longer says what an invoice costs to read. The cents are still the unit
  underneath (`readingCapCents`, `TOP_UP.readingCents`); only the words changed.
- 2026-12-22 **An S for a mark; the front door comes alive; video from Higgsfield.** The owner asked for
  three more things on the website. The mark is now an S (three bars and two uprights, the same
  stepped strokes as before) in `Logo.tsx` and `icon.svg`; `favicon.ico` (16 to 256) and
  `desktop/icon.png` (1024) are exported from that SVG with sharp and Pillow, so the four stay one
  drawing. The landing page keeps its theme and gains motion, all of it in `welcome/Live.tsx` and
  the "alive" block at the end of `welcome.css`: a quiet looping clip behind the hero under a white
  veil, the heading's words arriving one by one, the hero shot drifting slower than the page, a
  marquee of what suppliers send, a journey line (pile, Snaben, you check, your shop) that fills as
  the reader scrolls with little sheets travelling along it and a stop that opens on hover or tap,
  a "Try it" band with a before-and-after slider (the rep's photographed order form against the
  table) and a typing demo (three everyday changes said in plain words, the cells that move
  flashing), and two bars for the same delivery by hand and through Snaben. Everything stops for
  a viewer who asked for less motion and nothing runs off screen. The clip was made with the
  Higgsfield MCP: Seedance 2.0 in `fast` mode (the default Seedance 2.6 needs a Plus plan; the
  Starter plan allows fast), 16:9, five seconds, no audio, 12.5 credits, from the prompt "a stack
  of supplier invoices with pen marks lifts, dissolves into blue particles and reassembles as a
  grid of product cards, white studio, brand blue, no text or people"; the result was fetched from
  Higgsfield's delivery host (allowed on the cloud environment for that), re-encoded silent at
  1280×720 (x264, crf 27, 651 KB) to `public/media/hero.mp4` with its first frame as
  `hero.jpg`. The screenshot files were renamed (`table.jpg`, `first-invoice.jpg`,
  `suppliers-setup.jpg`, `catalogue-setup.jpg`, `home-screen.jpg`, `prices-stock.jpg`,
  `tidy-photo.jpg`, `new-products.jpg`): replacing a picture under its old name left browsers
  and Next's image cache showing the Flöda ones. Another plain-words pass: "variants" is "sizes
  and colours", "margin" is "profit", "API key" is "your own AI account".
- 2026-12-22 **Prices cut to a thirty percent worst-case margin.** The owner asked for a thirty
  percent profit margin on the prices, and chose to keep the reading allowances and lower the
  prices rather than the other way round. The rule is now in code: `worstCaseMargin(price,
  allowance)` is what a month that spends its whole allowance leaves, after GST (one eleventh of
  a price that includes it) and the card fee (1.75% + 30c); `MARGIN_FLOOR` is 0.3 and a plans
  test holds every plan and the top-up to it. Starter $49 ($25 of reading, 37% at worst), Shop
  $109 ($60, 34%), Pro $259 ($150, 31%), top-up $45 for $25 (33%), Own key $29 unchanged. The
  founding price is $95 (26% at worst, the one place under the floor, by design and for ten
  shops). Real months spend well under the allowance, so real margins run higher; the floor is
  the promise, not the forecast. Stripe: the four recurring prices become 29, 49, 109, 259 AUD,
  the top-up 45 AUD, the founding coupon $14 off for 12 months with ten redemptions.

- 2026-12-22 **Monthly plans, a smaller trial, Pro, and a top-up that turns the limit into a
  sale.** The owner asked what each plan can cost against what it earns, then for a new pricing
  plan built on the answer. Every plan is now billed and sized by the calendar month: Own key $29,
  Starter $99 ($25 of reading), Shop $249 ($60 of reading; founding price $179 for the first ten
  shops, held twelve months, given as a Stripe promotion code), Pro $499 ($150 of reading;
  "Unlimited" was capped and said otherwise, so it is renamed; the id `unlimited` on an old row
  means Pro). A test keeps every allowance under a third of its price. The trial reads $10, not
  $20: enough for two or three invoices and a decision. A shop at its limit meets a buy button,
  not a wall: a **top-up** ($40 for $25 more reading this month) is a one-off Stripe payment
  (`STRIPE_PRICE_TOPUP`, `createTopUpCheckout`, mode `payment`, `metadata.topup=1`); the webhook
  adds it to `Client.aiTopUpCents` for the current month and keeps the event id in
  `lastTopUpEvent` so a redelivered event adds nothing twice; `allowanceOf` counts it in
  `capCents` while the row's month is this one and drops it when the month turns. The limit
  message, the account page (a button under the allowance bar) and the landing page offer it.
  The month is the UTC calendar month (`periodKey` "2026-12"); rows and counters from the
  fortnights before simply count as an earlier period. Monthly billing halves the card fees and
  gives a shop a price it can compare with the rest of its software. Stripe set-up for the
  owner: four monthly recurring prices (29, 99, 249, 499 AUD incl. GST) in
  `STRIPE_PRICE_OWNKEY/STARTER/SHOP/PRO`, one one-off price (40 AUD) in `STRIPE_PRICE_TOPUP`, and a
  coupon of 28% off for 12 months with a promotion code and ten redemptions for the founding
  price. Not built: an annual price (two months free); do it in Stripe as a second price per plan
  when wanted, with a toggle on the account page. The words "fortnight" and "Unlimited" are gone
  from the site, the app and the docs.

- 2026-12-22 **The public site: a Shopify companion tool, in plain words; sales@snaben.com; new
  screens.** The owner asked for three things on the website. The support address is now
  sales@snaben.com (`support.ts`, still overridable with `NEXT_PUBLIC_FLODA_SUPPORT_EMAIL`; the
  desktop workflow's `FLODA_SUPPORT_EMAIL` variable should be set to match or left empty). The
  landing page, the About page and the site shell call Snaben **a companion tool for Shopify
  stores** (not an app inside the store; it reads the shop's export and hands back files to
  import; the footer keeps "not affiliated with Shopify"), and the copy was rewritten for someone
  who has never heard of a CSV: "Shopify product list" for the export, "table" for the grid,
  "file" for the CSV, shorter sentences, one FAQ added ("Is Snaben a Shopify app?"). The origin
  story names no shop: Snaben began as a side project at university and has been used in a
  retailer in Sydney; the example shop in form placeholders is "Smith's Shoes, Newtown", not the
  real one. The eight screens in `public/shots/` were retaken from the app as it stands (they
  still said Flöda): a fresh SQLite copy, an admin made with `catalog:seed --admin`, a made-up
  Shopify export of 36 products in six types read on the setup "store" step, the made-up
  "Northwind order 1182" CSV (seven products, twelve variants, valid EAN-13s) read once on the
  suppliers step and once as a real batch and built; captured headless at a 1440×910 viewport
  and 1.25× scale (1800×1138), the review table at a 1696-wide viewport cropped past the sidebar
  to 1800×1433. Home, Prices and stock and Tidy were captured with a placeholder
  `ANTHROPIC_API_KEY` in the server's environment so the "reading not switched on" banners do not
  show (nothing was read); the review pages without one, because a placeholder key makes the
  review page's build check fail visibly. No supplier file with real costs was used.
- 2026-12-22 **A second factor, support backups that expire, and a build that checks itself.**
  Anyone signed in can switch on a second factor from Your account (`/password`): an
  authenticator app scans a QR code (or takes the key typed), the six digits it shows prove the
  secret landed, and from then on signing in is password, then code (`/login/code`; `totp.ts`,
  RFC 6238, six digits, thirty seconds, one step either side, a code good once). The password
  alone opens a *pending* session (`Session.pending`, ten minutes) that `getCurrentUser` does not
  count. The secret is sealed on the row (`User.totpSecret`, `totpEnabledAt`, `totpLastStep`).
  Admins on the vendor's own deployment (`FLODA_VENDOR=1`) must have one: until they do, every
  page shows the setup and nothing else (`SecondFactorGate`), and they cannot turn it off; anyone
  else may. An admin clears a colleague's from Staff accounts (lost phone), which signs them out
  everywhere. The recovery sign-in (`FLODA_RECOVERY_*`) does not wait on a code: it is the
  deployer's door when everything else is lost. Backups sent to support are deleted after thirty
  days, file and row, whenever the Clients page is opened or a new one is about to arrive
  (`support-expiry.ts`); the Backups card says so. The desktop build fails if anything shaped like
  a reading key is in a build that is not the open copy (`scanForKeys` in `desktop-build.mjs`), so
  the vendor's key can never ship in an installer by mistake.

- 2026-12-22 **Everything in one file, and closing the account.** Settings → Backups has
  "Download everything" (`/api/catalog/everything`, admins): one zip with the whole database (a
  consistent copy, on a copy that keeps it in a file), every invoice and photo read, every export,
  every Prices and stock and Bills file, and the rules file, each in a dated folder per batch, with
  a README saying what is there and what could not be read (`everything.ts`); pictures from brand
  pages are left out. A Postgres copy gets the same without the database. On the website, the
  account page has "Close my account" (`closeAccount` in `account.ts`): the password again and a
  box ticked; the Stripe subscription is cancelled at once (`cancelSubscription`, nothing refunded)
  and the customer deleted so the card goes; any backup sent to support is deleted from the store;
  name, email, password, notes and Stripe ids are blanked and every website session ended. The
  licence key is left to run to the end of what was paid for (or the trial), so the shop's copy
  keeps working until then and then says the licence has ended; the row stays as a spent key
  (`closedAt`), which a late Stripe event no longer touches. Nothing changes unless Stripe agrees
  to the cancellation. `/account/closed` says what happened and that Settings → Backups in the
  copy downloads it all. Rule: a shop never has to ask anyone for its own data, and leaving is one
  page, not an email.

- 2026-12-21 **Password change, and the privacy page says what leaves.** Anyone signed in changes
  their own password at `/password` (reached from their name at the bottom of the menu, or the
  palette): the current one, the new one twice, at least eight characters; every other sign-in of
  theirs ends (`changePasswordAction`). An admin sets a new password for a staff member who has
  forgotten theirs from the Staff accounts card ("New password"), which ends all that person's
  sign-ins (`resetUserPasswordAction`). Both are history lines. The privacy page's "Reading by AI"
  now lists exactly what goes to the reading service — the invoice whole with its costs, a
  photograph shrunk, the store export when teaching, a description when rewriting, a brand page's
  words, the shop's name — and what never does (customers and orders, staff accounts, the store
  connection, sales), in place of the sentence that said prices and the catalogue were not sent,
  which was untrue. It also says invoices are kept behind a sign-in and the store connection is
  encrypted. Dated 21 December 2026.

- 2026-12-21 **Confidential pass: invoices private, the review's findings fixed.** A read-only
  review of the whole codebase (seven earlier concerns verified, then a general sweep) came back
  with the list the owner asked to have fixed: *invoices must be held private, fix the timezone
  error, fix the defensive findings, fix the functional bugs.* What changed. **Invoices and
  exports are private, always.** `saveFile` writes them to Blob with private access whatever the
  store is, and a store that will only hold them publicly is refused with words that say what to
  do (`PUBLIC_STORE_MESSAGE`: make a private Blob store in Vercel); Settings shows the same in red
  (`blobStoreAccess`, a tiny private save that is removed again). Pictures still go public where
  the store allows it, since Shopify fetches them. Files already kept at public addresses by an
  earlier release stay where they are; a hosted copy that had one moves them by hand or re-uploads.
  **The timezone message**: the limit-reached line names the day *and the hour* in the shop's zone
  (`SHOP_TIME_ZONE`, Sydney), so it reads the same on a server in any zone; the test runs under
  another zone too. **Defensive findings**: the open desktop build takes only
  `FLODA_ANTHROPIC_API_KEY` (no fallback to the website's key) and no store token at all — an
  installer is public; a CSV cell a spreadsheet would run (`=`, tab, CR, or `+ - @` followed by a
  call, a DDE pipe or a sheet reference) is written with an apostrophe in front, while "-5",
  "+1 Carbon" and "@brand" go through as they are (`looksLikeFormula`); every place a store domain
  is kept goes through `shopDomain()` and `graphql()` itself refuses to post the token anywhere
  but `*.myshopify.com`; the error page's lookup matches the digest exactly and gives the place
  only to an admin; `houseTagRules` needs a sign-in; the sign-in failure names the database state
  only outside production; a password reset answers the same for every address (mail not set up
  is said before the address is looked up; a send that fails is logged, not told); pictures are
  judged by their bytes on both image routes (`imageTypeOf`), and the vendor's picture store,
  support uploads and the landing-page form are throttled (`picturesPerKey`, `supportPerKey`,
  `leadsPerAddress`); a website sign-in with an email on two rows picks the row whose password it
  is; dismissing a support backup deletes the file from the store. **Functional bugs**: the
  rebuild gathers everything slow first and then deletes and recreates in one interactive
  transaction (`REBUILD_TIMEOUT_MS`), so a failed build no longer leaves half a batch;
  `SourceFile.contentHash` (SHA-256) refuses the same file twice in one batch and warns when it
  was read in another, and the Prices and stock page's invoice read returns a `fingerprint` the
  run keeps (`RunSummary.fingerprints`) so a delivery applied before is named when it comes again;
  reading is metered to a hundredth of a cent (`aiCents` is now a Float; `costCents` no longer
  rounds, `dollars` does) and a priced row is believed down to nothing spent, the old single-rate
  fallback applying only to rows with calls and no cents; the cents rounding leaves over on
  freight go back on the lines with the fewest units (`settleFreight`); the package mirror reads
  a stock cell the way Prices and stock does (`heldStock`: empty is zero, a note is refused with
  a warning); and a direct push adds arriving stock onto a product the store already has
  (`inventoryAdjustQuantities`, reason "received") instead of overwriting the shelf count, while
  a new product still gets what arrived. Rollback restores price only, as before. Not done here,
  still for a person: rotate the Anthropic key and the Blob token on the assumption the public
  `-open` builds carried them; the privacy page's sentence about what is sent to the reading
  service; a password change for staff; MFA for the vendor's admins.

- 2026-12-21 **Consumer-ready pass: a second pair of eyes, conventions on Settings, the upgrades.**
  The owner asked for the rest of the list before a stranger uses it, and for advice on the
  database and where the secrets go (answered in `docs/SNABEN.md`, "Where the data and the
  secrets live"). *A security read by someone other than the author*: an independent agent read
  the hardening end to end, found fourteen things and confirmed the rest sound. Fixed, all without
  a schema change: the reading relay now meters every call, a copy's "this is training" header
  only lets a little through once the allowance is used up (`TRAINING_GRACE_CENTS`) instead of
  skipping the meter, and the relay refuses server-side tools and bodies over 4 MB; signing up is
  throttled per address, a trial's reading is capped at $20 whatever plan it picked
  (`TRIAL_CAP_CENTS`; paying sets the plan's own), and an email Snaben already knows (a licence
  made by hand, from a lead, or from the in-app trial) is never claimed by whoever types it: the
  first password comes through the reset link, which now also serves accounts with no password
  yet; the copy's sign-in route counts wrong passwords per account as the website does; the
  Shopify store reader and the page reader both go through `safe-fetch` (the store's `.js` fetch
  followed redirects blind, the page reader never looked the name up); a support backup's path
  carries 128 random bits and the address the copy reports is kept only when it is the Blob
  store's own address for that very path, so an admin is never redirected where a copy chose; the
  install link shows an in-between page naming the store, who asked and where the token will go,
  with a Continue button, instead of redirecting straight to Shopify; a zip's files are judged by
  their first bytes like any upload and the declared size is read before inflating (256 MB a
  file); Feedback is throttled per address; the throttle counter is a compare-and-swap write so a
  parallel burst is counted as the tries it is; a wrong email and a wrong password get the same
  words; the files route normalises a path before deciding whether it is a public image; the
  relay's token IV comes from `randomBytes`; and a recorded error's stack has the home folder cut
  out. Left for a person, in "What is next": email confirmation on signup and Resend. *Learned
  conventions editable on Settings*: a card "What Snaben learned from your store" lists each kind
  of product with where it is filed and the tag the store writes for it, editable, with "Not a
  kind" to strike one; `editLearnedConventionsAction` merges the edits into the learned
  vocabulary and keeps the counts. *Upgrades*: sharp 0.35, @vercel/blob 3 (the Metadata type is
  now a named import), and exceljs stays on 4.4.0 (the newest) with `unzipper` pinned past its
  zip-slip advisory through an `overrides` entry, since the audit's "fix" was a downgrade to 1.7.
  Prisma 7 is its own pull request: driver adapters and native modules in Electron. *Terms* were
  already on the website (`/terms`), linked from the footer; the earlier assessment had missed
  it. *First-run test* script in `docs/FIRST-RUN-TEST.md`. The landing page was built and
  screenshotted from the production build; its mark is still an "F".
- 2026-12-20 **Hardening before strangers use it.** The owner asked what stood between Snaben and
  a shop it had never met, how reliable the reading is, and what security was missing, then said
  "do all". What went in, all without a schema change: *sign-in throttling* (`throttle.ts`: ten
  wrong passwords on an account or sixty from one address shuts the door for a quarter of an hour;
  the licence routes get 120 calls a minute per address and the sign-in and trial routes ten; the
  reading relay 300 a minute per key; counters live in `AppSetting` rows under `throttle:`);
  *secrets sealed at rest* (`sealed.ts`, AES-256-GCM under `SNABEN_SECRET_KEY`; the store's tokens
  in `settings.ts` and the pasted reading key in `shop-profile.ts` are sealed on the way in and
  opened on the way out; a desktop copy makes its own `secret.key` beside the database, readable by
  its user only, in `desktop/launch.cjs`; the web deployment shows a vendor alert on Settings until
  the variable is set, and a backup opened on another machine without the key reads its tokens as
  blank, so the store is reconnected rather than leaked); *security headers* in `next.config.ts`
  (a content security policy, HSTS, nosniff, no framing, a referrer policy, a permissions policy
  that keeps the camera for the app itself); *one guard for every address a person pastes*
  (`safe-fetch.ts`: scheme, credentials, port and name checked, the name resolved and refused if
  any answer is a private or link-local address, every redirect checked again, the body capped; used
  by the website reader, the product-page reader, the picture fetcher and the picture-link check);
  *files judged by their first bytes* (`sniff.ts`: a "PDF" that is really a program is turned back
  at upload with a sentence); *every reader told that the document is data* (`extract/untrusted.ts`
  appended to the five system prompts, so a line in a PDF asking the reader to change prices is
  reported as text, not obeyed); *a double send turned back* (`pushBatch` holds an in-flight set per
  invoice); *errors kept where a note can carry them* (a failed action is recorded as an `error`
  audit row beside the server's own; a Feedback note attaches the last fifteen as a line each,
  shown under the note on the Clients page; the desktop app logs its own uncaught errors to
  `floda.log`); *dependency and CI hygiene* (`dependabot.yml`, a "Checks" workflow running tsc,
  eslint, vitest and `npm audit` on every push, and a nightly "Reading eval"). *Reading reliability*
  is now measured, not asserted: `scripts/corpus-render.cjs` lays each synthetic CSV out as a
  printed invoice and saves it as a text PDF and as a photo of the page at an angle, with the same
  answer key under `kind: pdf` / `kind: photo`; the baseline carries a score per kind as well as per
  trade; the nightly workflow scores PDFs and photos with the repository's `ANTHROPIC_API_KEY`
  and fails on a fall. A keyless run skips them and says so (the pattern-matching fallback a copy
  with no key gets finds 46% of lines on these nine and none of a size grid, which is why every
  plan reads through Snaben). The tests that read the shop's real files now skip when the files
  are absent instead of failing with ENOENT, so a full green run means something. Still open:
  the photo and PDF baselines are written by the first keyed run (dispatch "Reading eval" with
  write_baseline and commit the artifact), the real private corpus (`CORPUS_REPO`) is not yet
  populated, and one deployment serves one shop: the vendor's web copy must never hold two
  shops' stores, since settings are one row. The audit itself: Next moved 16.2.12 → 16.5.3 for
  two critical advisories (one an unauthenticated RCE on Windows-hosted servers, which a desktop
  copy is), and the transitive fixes `npm audit fix` could make were made; the high advisories
  left all need a major upgrade and are the next dependency work: Prisma 7 (`prisma`,
  `@prisma/config`), `@vercel/blob` 3 (carries `zod` and the Vercel OIDC packages), `sharp` 0.35
  (libvips, libheif), `exceljs` (`unzipper`, `archiver`). The Checks workflow fails on critical only
  until those are done.
- 2026-12-20 **Working pages, through a shop's eyes.** The owner asked for a read of Snaben as a
  person with no code or tech knowledge, and then for seven fixes from it. Done in this order:
  *Start* is one drop zone (`StartInvoice.tsx`, `startBatchAction`): the name comes off the
  file, the supplier can be read off the invoice, and currency, tax and freight sit in a fold
  "Not in your currency, or freight to add?" The old form (`NewBatchForm`) is gone. *The invoice
  page* folds everything but the upload until the files are read; the first successful build
  sends the person straight to the products (`UploadPanel` navigates; `BuildCheck` now sits on the
  review page). *The last page* is one button: with a store connected, "Send N products to my
  store as drafts" runs the check against the store first when it has not run, asks once in a
  dialog (what already exists, what is left empty), and sends with the warnings overridden; the
  file is a fold "Or download a file instead". Without a store: "Download the file for Shopify"
  (one file saves in the same press) and "Then in Shopify: Products → Import → choose the file."
  Rollback is "Undo the send". The profit box lost its sigma. *Words*: batch → invoice, export /
  push → send, CSV → file, SKU → code, handle → web address, metafields → extra fields, flags →
  notes, "Description (HTML)" → Description, "Option 1 name" → "The variants differ by", staff
  note hint "shown under the description"; status badges read "to check", "file made", "sent".
  The review toolbar keeps Look up missing details, Check against the shop and Send, and puts
  Apply rules, Match photos, Check images, Write search text and Expand/Collapse under "More".
  *History* and the invoice's "What happened" list are sentences from `plain-actions.ts`
  (`describeAction`: "5 products built", "Looked for 5 products' pages, found 0"); the JSON is
  gone from the screen. *Prices and stock, Tidy, Teach Snaben*: paragraphs cut to a line, "export"
  → "product file", "push" → "send", "Bulk uploads" and "Import batches" (old names) gone,
  "billed to your own key" and the belief counts gone from the subtitle; Teach's section titles
  are "Search text" and "Before sending". *Menu*: Home, New products, Prices and stock, Tidy a
  document, Help; then a "More" label over Price calculator, History, Teach Snaben, Settings
  (an optgroup in the phone-width select). The setup step bar has short labels (Account, Store,
  Shop, Reading, Invoice, Ready) and sits above the header band so its first row is never
  clipped. Rule kept from the plain-words entry: a sentence a shop reads names nothing it would
  have to look up; the one developer word a shop may still meet is "CSV" inside Shopify's own
  menus, quoted as Shopify shows it.
- 2026-12-20 **Plain words.** The owner, looking at screenshots of the setup and batch pages:
  "regular people have no idea what a token is; keep text and confusing words to a minimum;
  think of only what people need to see." So the words a shop reads were cut to one short line
  a screen and the trade terms taken out: *access code* for the Admin API token, *store address*
  for the domain, *reading* for the AI and *reading key* for the Anthropic key, *code* for the
  licence key, *search text* / *title in Google* for SEO fields, *Pictures* for Images; no scope
  names, env-var names (`ANTHROPIC_API_KEY`, `APP_PUBLIC_URL`), "custom app", "metafields" or
  build timings anywhere a shop looks. The Shopify guide is a fold ("How to get an access code",
  five numbered steps; or "How to connect", three) rather than paragraphs. Setup's six screens,
  Home's cards, the batch page's panels, the review page's notes and drawer, Settings (staff,
  backups behind a "Where it is" fold, the health card) and Help were all shortened the same
  way. The vendor-only alerts on Settings (Stripe, the app, mail) keep their variable names:
  they are read by whoever runs the deployment, not a shop. Rule from here: a sentence a shop
  reads names nothing it would have to look up.
- 2026-12-20 **A box for each picture, beside the page's box; a Shopify guide; Help.** Under each
  new product on the batch and review pages there are now two kinds of box (asked 2026-12-20):
  the product's page on the brand's website, labelled as such (and one per colour, as before),
  and *Pictures, one link each*: a picture's own address, kept as soon as it is pasted, another
  empty box always waiting and "Another picture" for more, each box with a colour to mark the
  picture as (tied to that colour's first variant; the export spreads it to the colour's
  variants). The same boxes replace the single "image URL" field in the review drawer; dropped
  files stay there. A page's address pasted in a picture box is refused and sent to the page box
  (`addPictureLinkAction`; `picture-links.ts` cleans the address, keeps a CDN's query, refuses
  files and private hosts). *Prices and stock* still asks pages only: its products are not built
  until the delivery is applied. Beside every Connect form (setup, Settings, Teach Snaben) sits
  "How to connect, step by step" (`ShopifyGuide.tsx`): where the store's name is read off the
  admin's address bar, the login that may install apps, what Shopify's screen shows, what
  happens after; the custom-app token path click by click with the seven scopes; what Snaben does
  with the connection and never does; the usual failures. A `/help` page for every role (the
  first ten minutes, the guide, pages and pictures, what Snaben never does, who to write to) is
  in the menu. Smaller trips: the first screen says what comes next and that it takes about ten
  minutes; the marker tag is explained in plain words; Settings' licence card has an anchor the
  sign-in-first notice links to.

- 2026-12-20 **The front door, the rest of it.** A forgotten website password now gets a
  reset link (`/account/forgot`, `/account/reset?token=`; `reset-token.ts`, `ClientReset` holds
  the token's hash for an hour, used once, every other session ended on reset). Email goes
  through Resend's HTTPS API (`mail.ts`; `RESEND_API_KEY`, `FLODA_MAIL_FROM` on the vendor); with
  neither set the person is told to write to support, and the answer to a reset request never
  says whether the address has an account. Prices on the website, the signup form and the
  account page now say they are in Australian dollars (`CURRENCY_NOTE` in `plans.ts`; the Stripe
  prices decide the real currency, so keep them in AUD or change the note). Settings → How this
  deployment is doing, on the vendor, says whether Stripe, the Shopify app and email are set up,
  so none of the three is a surprise at a customer. The desktop workflow signs the installers
  when the certificates are in the repository's secrets (`WIN_CSC_LINK`, `WIN_CSC_KEY_PASSWORD`;
  `MAC_CSC_LINK`, `MAC_CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`,
  `APPLE_TEAM_ID`; `electron-builder.signed.yml`, `FLODA_SIGNED` tells after-pack not to ad-hoc
  sign over it) and builds exactly as before when they are not. The certificates themselves are
  still to buy: a Windows code-signing certificate and an Apple Developer membership.
- 2026-12-20 **The store connects through Snaben, with no custom app.** A desktop copy, or a
  shop's own hosted copy, has no Shopify app credentials, so until now its owner had to make a
  custom app in their Shopify admin and paste an Admin API token with seven scopes: the worst
  moment of setup. Now such a copy, once licensed, offers the same one-click install link. Its
  `/api/shopify/install` asks the vendor (`POST /api/licence/connect`, with the licence key, the
  store, a one-off state and the copy's own callback address) for an install ticket: the vendor
  signs it with its app secret (`shopify-relay.ts`, ten minutes, naming the client id and never
  the key), and the copy sends the owner to `/api/shopify/relay` on the vendor, which keeps the
  ticket in a cookie and sends them on to their store's approval page. Shopify returns to the
  vendor's callback, which trades the code for the token and sends the owner back to the copy's
  callback with the token sealed to the copy's licence key (AES-256-GCM; `?relayed=`). The copy
  checks its own state cookie, opens the seal with its key, keeps the token as an install-link
  connection and reads the store. Refreshes go the same way (`POST /api/licence/shopify-refresh`),
  because only the vendor holds the secret. The callback address a token may go back to is the
  copy's own `/api/shopify/callback` on 127.0.0.1 or localhost (the desktop app) or on https.
  The whole chain runs inside the desktop window: a server-side redirect is not a navigation the
  window hands to the system browser, so the cookies set on 127.0.0.1 are there on the way back.
  A copy that checks a licence but has none yet is told to sign in first; pasting a token stays as
  the fallback. Needs `SHOPIFY_CLIENT_ID`, `SHOPIFY_CLIENT_SECRET` and `FLODA_APP_URL` on the
  vendor, with `https://fl-da.vercel.app/api/shopify/callback` as the app's allowed redirect;
  without them the vendor answers that the install link is not set up yet.
- 2026-12-20 **Setup in four steps.** A commercial read of Snaben found the friction all at the
  front door: ten setup steps, two of them asking for an account, and three asking decisions a
  new shop cannot make yet. The walk-through is now the account, the store, what you sell and
  the first invoice (`setup/Stepper.tsx`; "Reading documents" appears only on a copy with no
  key of its own, so a shop on a plan never sees it). On a copy that checks a licence the first
  screen is one form (`FirstAccountStep.tsx`, `setupWithAccountAction`): the website account
  signs the copy in, or a key licenses it, and the same email and password become the admin's
  sign-in here. The store step shows what was found as soon as the store is read, with the
  product-type check folded away as optional, and takes the Shopify export in a fold for a shop
  with no store. How you list, the menu and a supplier's layout are no longer steps: they are
  reachable by `?step=`, from the Ready screen's "When you like" list, from Home's checklist
  (which now only waits on the shop, the catalogue, the key where needed, and a first invoice)
  and on Teach Snaben. The first-invoice step also offers a sample (`sample-invoice.ts`): a
  made-up supplier's CSV in a `Setup:` batch, read at once, so a shop sees products built before
  it uploads anything of its own; nothing on it is a real cost. On Teach Snaben the voice and
  shelves cards sit in a "More ways to teach" fold until either is taught.
- 2026-11-20 **Titles by example; shelves; seasons.** Under Titles, Add a rule now takes three
  titles typed the shop's way and reads the conventions they share (`title-grammar.ts`): brand
  in front, year at the end, gender first, capitals; Keep writes `house.naming` and, where the
  titles are all one type, that kind's `titleFormat`. Shelves (`shelves.ts`, `shop.shelves`): a
  tag or collection renamed or merged, placed under a parent that every product on it then
  carries, or marked seasonal; applied in `delivery.ts` at build. Seasons (`seasons.ts`,
  `shop.seasons`): names and MM-DD start days with a tag pattern; the current season is the
  latest start on or before today, wrapping to last year's last season; its tag goes on the
  products of seasonal shelves. Both are edited on the Your shelves and seasons card, shown as
  beliefs under Types, tags and categories, carried by the rules file, kept by undo.
- 2026-11-20 **A new product's status; the batch check's scope; preview before commit.** A new
  product starts as a draft or live (`settings.newProductStatus`, in force through
  `listing.ts`, applied in `delivery.ts` and sent on the push; publishing on a date is not
  built, since the product-set input has no date). The batch check may change only the fields
  the shop allows (`settings.agentMay`, `agent-scope.ts`): anything else it would have fixed is
  skipped as "the shop keeps this for a person" and the check is told to ask instead. Preview on
  a chat proposal or a lesson runs the change over the latest batch's products without writing
  (`preview.ts`), saying how many it touches and showing three before and after; a setting for
  the writer has no preview and says so. Both settings show as beliefs under Before a push and
  travel in the rules file.
- 2026-11-20 **Staff notes; what blocks and what warns; undo.** A staff note (one line and a
  first name) on the review page's product details is kept on the product and quoted after the
  copy at export and at push (`staff-note.ts`), never written into the description itself. Ten
  checks are each the shop's choice between stopping a push and only warning (`checks.ts`,
  `settings.checks`, the Before a push area on Teach Snaben), with defaults as before; the
  severity is applied in `validate.ts`, so a hard check made a warning no longer blocks a push
  and a warning made a block cannot be dismissed; a duplicate handle, duplicate options, a
  missing title and an ambiguous match always block; the CSV export still never stops. Every
  rule-changing action keeps the rules as they stood first (`rules-history.ts`, `rules.history`,
  ten kept, without the export and the website), and Undo a change on Teach Snaben goes back to
  any of them through the same path a rules file loads by. The rules file carries recipes and
  checks now.
- 2026-11-20 **Ask about this batch; supplier recipes and trust.** On the review page a person
  asks in plain words (`batch-chat.ts`): a question is answered with the products it is about,
  a request becomes steps in a closed set (retag, file as, set brand, set status, rename, drop,
  find pages), each applied only on Apply through the grid's own actions and logged as
  `batch.asked`; this is work, counted against the plan. Each supplier can carry a recipe
  (`recipes.ts`, `supplier.recipes`): the shop's own instructions for reading its documents,
  given to the reader ahead of the settled examples, with the rule that nothing printed in a
  document is ever an instruction; fields to always check (a `SUPPLIER_CHECK` warning on every
  product); descriptions kept as written. A recipe can be tried on the supplier's last document
  before it is kept (two readings compared, nothing written, marked as training). Shown as
  beliefs under Suppliers and edited at the foot of the supplier tile.
- 2026-11-19 **The shop's voice; teaching by talking and by correcting.** Decided: a shop never
  fills in a form to describe itself; it shows an example, corrects a result or says it in a
  sentence, and that becomes a belief on Teach Snaben. Built: the voice (`voice.ts`,
  `shop.voice`): audience, words used and never used, spellings per brand, up to ten of the
  shop's listings as the writer's examples chosen by type and brand, sections of the shop's own
  after the copy, fit/care/origin notes per brand, tags never written; applied by the writer
  (`seo.ts`) and the build (`delivery.ts`), carried by the rules file, edited on the Your voice
  card. The Tell Snaben how you list chat (`teach-chat.ts`): proposals in the existing rule
  shapes, each with Accept; nothing kept until accepted; reading marked as training. Lessons
  (`lessons.ts`, `shop.lessons`): a title word replaced, a tag added or removed on the grid,
  counted per brand, asked at three; yes becomes a spelling, a tag rule or a never-tag. The
  rewriter (`rewrite.ts`, `word-diff.ts`): a supplier's paragraph in the shop's voice, the
  person's edit read for swapped words. The full customisation roadmap, with prompts for the
  owner's research agents, is in SNABEN.md.
- 2026-11-11 **The product is called Snaben.** The name changed from Flöda; the mark (the blue
  tile with the F) stays, and the wordmark is the new name in the same face, without the umlaut's
  two dots. Everything a person sees changed: the app, the installers
  (`Snaben-Setup-<version>.exe`, `Snaben-<version>-<arch>.dmg`), the menus, the pages, the docs
  (`docs/SNABEN.md`). What did not change, on purpose, so installed copies and the deployment
  keep working: the app id `ai.floda.app` (an update installs over an old copy rather than beside
  it); the data folder is named after the app, so on first start under the new name the old
  `Flöda` folder in app-data is moved to `Snaben` once (`desktop/main.cjs`); the file names
  `floda.db` and `floda.json`; the audit and settings keys (`floda.*`), the cookies, the
  `x-floda-*` headers, the `floda_error` field, the `FLODA_*` environment variables, the `FL-`
  licence-key prefix and the CSS class names; and the addresses (`floda.ai`, the old hello@floda.ai support address,
  `fl-da.vercel.app`) and the repository name, until a Snaben domain exists. The support email
  shown can be set with `NEXT_PUBLIC_FLODA_SUPPORT_EMAIL` meanwhile.
- 2026-11-02 **No mapping step; training reads are free; a guide on Teach Snaben.** The Column
  mapping button is gone from the batch page. A layout whose headings could not place the
  product's name is put to the light model with a few rows (`mapping-ai.ts`), and its answer fills
  the gaps the heuristics left (`autoApplyMappings`); the mapping screen remains only as the door
  in a file's own warning, for what neither could place. Reading that teaches Snaben (a supplier's
  example in a "Setup: " batch, the shape of the shop's descriptions) runs inside `asTraining`
  (`anthropic.ts`), which marks each relay call with `x-floda-purpose: training`; the relay
  meters nothing for it and lets it through an exhausted allowance. Teach Snaben opens with a
  four-step guide (`TeachGuide.tsx`: export, website, read and correct the beliefs, one invoice
  per supplier), ticked as each is done, folding away when all are or when closed; setup's last
  step and the AI step point at it and say training reads are not counted.
- 2026-10-30 **Folders and support.** A whole folder dropped on any drop zone (batch upload, the
  exports zone and spec sheets on Prices and stock) is walked and every file inside taken, hidden
  housekeeping files left out; a Choose a folder picker sits beside Choose files
  (`dropped-files.ts`). Settings → Backups has Send a copy to Snaben support: the backup goes
  straight into the vendor's Blob store under a one-file token the vendor issues
  (`/api/support`, since the vendor's host takes no request over a few MB), and lands on the
  Clients page under Backups sent to support with a download. The founder adds it as a shop on
  their desktop copy (Settings → Shops on this computer → Add from a backup file, `importShop`),
  looks, fixes, and sends a rules file back: Teach Snaben has Download your rules and Load a
  rules file (`rules-file.ts`: house and kinds, tag, pricing and template rules, what the export
  and website taught, writer settings, bindings; loading replaces each section the file carries,
  after a backup). Vendor env: `FLODA_BLOB_PRIVATE=1` says the Blob store is private, so the
  copy sends with private access and the download streams through the vendor.
- 2026-10-29 **Links read themselves; tags that mirror the variants.** A website address pasted
  on Teach Snaben is read a moment after it lands (no button); a product page pasted on the review
  page is kept and read in the same breath, as is a pasted list of pages. The export now teaches
  which tags mirror a product's own variants, the way filter apps write them ("Size_54",
  "Colour_Black", "size-m", or the bare value): `option-tags.ts` learns one shape per option where
  most values follow it (`learned.optionTags`, from the listings' options, which `listingsFromCsv`
  and the store read now carry). Those tags are set aside from the shelves a kind is offered
  (never in a kind's common or varying tags, never a menu), and the build writes them from each
  new product's variants (pipeline and Prices and stock), past the tag gate. Teach Snaben says so
  under Types, tags and categories.
- 2026-10-29 **Blank slate.** Nothing of the first shop's own is built into a new copy any more:
  the built-in binding list (with its wholesale costs) is gone, so are the default packages (men's
  Griffon, women's Squire), the $59/$49 mount charges and the "Please Mount My Bindings" wording,
  the seeded tag rules, and the brand and distributor lists outside the packs. A shop lists its own
  bindings on Settings → Bindings for ski packages (typed in a row at a time, or a sheet), sets
  its own mounting charges and fitting wording there (`settings.packages`, in force through
  `trades/snow/terms.ts`), and writes its own tag rules on Teach Snaben. A ski is packaged only with
  bindings picked for it or named in an instruction; with no list, every ski is built flat. The
  snow trade's brand knowledge (`trades/snow/brands.ts`) moved into the snow pack as
  `pack.brands`, `pack.distributors` and `pack.snowboardBrands`; a shop on no trade knows only its
  own vendors. The snow pack itself (its menu, tag spellings, reading rules) stays as a starting
  point a shop can tick at setup; the first shop's own database keeps whatever it had. Tests use
  `SNOW_TEST_CONVENTIONS` (was `ALPSPORT_CONVENTIONS`). The Teach Snaben areas now fold shut and
  open on a click.
- 2026-10-29 Training and Rules became **Teach Snaben** (`/training`): three source tiles (export,
  website, a supplier's paperwork) and then what Snaben believes, in seven areas, every belief a
  sentence with a Change beside it and Add a rule under each area (`teaching.ts`, `Teach.tsx`,
  SNABEN.md "Teach Snaben"). The old rulebook-by-stage and the big "How you list" form went from the
  page; setup's form is unchanged. The export now teaches more: the SEO title pattern
  (`settings.seoTitlePattern`), a brand's margin as a pricing rule named "From your export: …"
  (only for a brand with no rule yet; the shop can switch it off or delete it), and the
  description layout where a key is set. The pack's seeded tag rules now read as Snaben's own,
  not the shop's, and in plain words. The desktop installers carry the Snaben mark
  (`desktop/icon.png`, from `src/app/icon.svg`).
- 2026-10-28 A shop simulator (`npm run eval:shops`, SNABEN.md "Working on Snaben"): made-up shops in
  five trades, each with an export and a season of deliveries in nine supplier layouts, read and
  built and scored exactly against the truth they were rendered from. Its first run found, and
  this fixed: a workbook with a short row crashed the no-code grid reader (`grid-form.ts`
  `amount`); a flat invoice under a letterhead was claimed by that reader and lost every column
  (it now declines a first heading row with a code and a quantity column, or a Size column, and
  no sizes across); a strict "Item No." form with letter sizes (XS–XL, S/M), wetsuit sizes (MS,
  MT), surfboard lengths (5'10) or a board's 158W lost them (`isSizeHeading`, `sectionsOf`);
  one tab with a SKIS section and a SKI BOOTS section read every length as a Mondo size (boots
  are now told per section, and a section's label is the line's kind); every size of a grid's
  model shared one SKU and blocked the push (`orderToTable` puts the size, and the colour where
  it takes that too, on the end); a workbook's Subtotal/GST/Total rows became products (a line
  needs a name or a code); a product on a flat invoice with no category column got no Type at
  all (now the supplier's category column, the shop's own listing of the model, then the shop's
  Type the name carries — "Down Jackets" in "Cirrus Down Jacket"); a pack's shelf name was
  written over the shop's own Type for the kind ("Hiking Packs" for a shop that says
  "Backpacks"); a sleeping bag's Length was ordered after its zip side once it was typed
  (`orderByConvention` labels the variant column by its name); and the men's and women's of one
  model, prefix-stripped together, collapsed a whole range into one product (`normaliseCodes`
  groups by gender). After: 100% of lines, fields, models and variants on 87 documents, 98.9%
  exportable; `samples/sim-baseline.json` holds it and `--baseline` fails a trade that drops.
  With `--ai` (run by the owner on 2026-10-29, 30 printed pages as text, PDF and photo): every
  line found, 99.5% of fields right, every batch exportable; the model put a tent's 2P and a
  boardshort's 18" into the variant and so merged two tents into one product (the reader is now
  told those are part of the name), dropped a board's W from 162W (told to keep it), and named
  kinds in its own words ("Jerseys", "2 Person Tents"), which now map to the shop's own type that
  ends in the same word where it has one. Still open from it: a Type is found for only 58% of products with nothing to go on but the
  name (a category column takes it to 98%); an option column the mapping does not know (Scent,
  Capacity) is not a mapped field — the build takes it as an option from the kept columns, on
  every product of the batch with a value under it.
- 2026-10-27 Launch on Shopify only, the platform the owner knows; other platforms (WooCommerce
  first) after there are paying Shopify shops. Desktop pictures go to the shop's Shopify Files once
  its store is connected. One desktop install holds several shops, one open at a time.
- 2026-10-27 The store's changes from 14–26 October brought into Snaben (everything but Bills and
  "Copy from the old site", which this copy does not have). Where a rule was Alpsport's, it is the
  snow pack's default, not every shop's:
  - Uploads go to a private Blob store where the store is private; reading supplier files tells
    every column by what is in it (`columns.ts`); PDF and boot order forms with size grids; size-grid
    forms with no item codes (`grid-form.ts`); freight lines as charges.
  - No gender in titles — the snow pack's `naming.audience` is now "none" — except snow clothing,
    split and named by gender (`trades/snow/gender-title.ts`). No colour, no brand in titles; a new
    product takes the supplier page's title plus the year; one year tag; a page per colour, its
    pictures full size; a rebuild keeps links, page copy and pictures.
  - Ski packages: bindings picked per ski from the shop's binding list (`trades/snow/binding-*`),
    shown only for the snow pack. Tents with footprints (`footprints.ts`).
  - Prices and stock: price and compare-at in the preview; an Order form box and an Invoices box
    (`invoice-merge.ts`, which replaces Snaben's own pairing on that page); the buyer's sale sheet;
    big exports no longer freeze the page; a history of each download (`WorkRun`).
  - Cheaper reading (Opus for documents, the light model for colour matching, SEO and
    instructions), larger `max_tokens`, invoice photos at standard speed unless
    `CATALOG_FAST_READS=1`; recovery sign-in reads `FLODA_RECOVERY_*` (or the store's `RUBIN_*`).
  - A page left open across an update says so and offers a reload (`UpdateBanner`, `/api/version`).
  - Snaben's clothing, footwear and pack size grids headed "Style #"/"SKU" (`isSizeHeading`) are kept
    on top of the store's order-form reader.

- 2026-10-23 First run at Alpsport on the local desktop copy (v0.1.14-local). What the shop said,
  and what changed:
  - The website reader took Alpsport's 2,640 automated collections as kinds of product. A Shopify
    store is now read from `/products.json`: the Product Type each listing carries, with counts.
  - A Burton invoice was read as from Alpsport (the bill-to name), which became every line's
    brand. The shop's own name is never the supplier or a brand (`isOwnShop`).
  - "Product type", Shopify's word, replaces "kind of product" everywhere a person reads it.
  - A type's "tags every one gets" are tags on 95% of its products; tags on some and not others
    (a ski's terrain) are "tags that vary", picked per product.
  - The model year can go on chosen product types or tags only (`naming.season = "chosen"`).
  - Descriptions can have extra sections of the shop's own (Specifications, Features).
  - Links: found automatically when the review grid opens, kept when the page carries the model's
    own name ("Family Tree Alekesam" for "FT Alekesam"), one page per colour where the brand has
    them (`Product.colourLinks`), each colour's pictures on its own variant.
  - A type outside the shop's list is filed under its nearest type (`closestType`), not asked.
  - The export page lists each issue once with its product count.
  - Supplier files of any type: zips unpacked, Word read, unknown files kept; no size cap on the
    desktop.
  - Prices and stock takes an order form and its invoice together: quantities and cost (after
    indent discounts) from the invoice, barcodes and RRP from the order form
    (`order-and-invoice.ts`).
  - The hosted Snaben answered 404 to sign-in, so a `local` desktop build (no licence, own account,
    own key) exists: the release workflow's `local` input.

- 2026-10-22 Supplier layouts are shared between shops (`shared-layouts.ts`,
  `shared-layouts-store.ts`, the `layout-share` and `layout-find` calls on the licence route). When a
  person saves a supplier's column mapping, the file's headings and the field each one is go to
  Snaben's deployment under the shop's licence key. Values, prices, the supplier's name and the
  shop's never go, and which shops taught a layout is never sent back. A file in a layout the shop
  has never seen starts from the reading most other shops agree on ("Taught by N other shops" on
  the mapping screen). Their choices stand where they differ from Snaben's own guess, unless the
  data rules them out. A shop can turn it off under Settings → Licence, which also stops it asking.
  Each build that used one is logged as `layout.shared-used`.

- 2026-10-13 Repository moved to `RubinAlp/Rubin`; the business has its own Vercel project, Neon
  database and Blob store, with the old data copied in. Settings gained "Copy from the old site"
  to bring the old Blob files across. Packs carry `backpacks`. The Burton RRP problem is fixed.
  Bills for QuickBooks writes the shop's own one-row-per-bill sheet instead of the line layout,
  and splits a scanned batch PDF of any size into one bill per invoice.
- 2026-10-14 Bills take the supplier's name from the shop's QuickBooks supplier list.
- 2026-10-15 Columns told by their contents for every supplier (`columns.ts`); the order form's
  lines reach the mapping as Item No., SKU, Barcode, Brand, Description, Gender, Colour, Length,
  Size, RRP, Cost, Qty, already mapped; a "Description" of barcodes is never suggested as the name.
- 2026-10-15 Osprey's forward order form (a row per size, a QTY per delivery month, the name under
  "Description", the UPC beside the product code) was read by the size-grid order reader, which
  took the column beside the code — the UPC — as every product's name and counted only the first
  month. That reader now takes a "Description"/name heading where there is one, never a UPC/EAN
  column, keeps the UPC as the barcode, adds the month QTYs (or takes QTY TOTAL), keeps "S/M"
  sizes, gender and the "… Wholesale Price" cost. A properly headed one-row-per-size form now goes
  to the column mapping as the table it is, from the tab the order is written on, so the mapping
  sees "Description"; Volkl's section-headed size grids are read as before.
- 2026-10-15 The business's Blob store is private, and uploads failed ("Cannot use public access
  on a private store"). Storage now learns the store is private from the first refused save and
  keeps files privately under relative paths, served by `/api/catalog/files/…`: pictures to
  anyone (Shopify fetches them at the site's own address), invoices and exports only when signed
  in. "Copy from the old site" rewrites old public addresses the same way.
- 2026-10-14 The supplier list learns from bills downloaded. A page whose reading came back cut
  off ("Unterminated string in JSON") is fixed: thinking shares `max_tokens` with the answer, so
  the bill reader now allows 64,000 and asks once more with less thinking if an answer still
  will not parse.

- 2026-10-12 Name matches confirmed before a delivery applies; order forms with a size column
  per line read the size. Packs filed on the Outdoor menu; Type spelling; retagging on Type change.
- 2026-10-12 Shopify-store pages read for tech specs (page beside store data, API fetch when the
  site refuses). Bills for QuickBooks page. Kinds-only download, placed where the updated file is
  handed over. Kinds pickers on the batch page and on Prices and stock.
- 2026-10-11 Meta-blue theme, Home built around jobs, emoji buttons. SPX 10–15, NX 7/10, FDT 7,
  M7.0, Freeflex 11 made drill mounts; mount-price chat takes named bindings and is always
  scoped to packages.
- 2026-10-09 Tidy a document page; handwriting read as instructions; build list to tick which
  products to build; `setCost` and `changeCost`; barcode join for Burton order forms.
- 2026-10-08 Mount classifier corrections (Redster J2/C5, Q7, Forza 70 SPX, NX10, Kid 4); the
  bulk preview shows every change; page reads given a budget so a delivery cannot hang; pictures
  matched to the ordered colour, resized and centred; Burton store reader.
- Earlier: the import pipeline, the bulk page and its chat, pricing, rules, templates, shop
  memory, package building, the delivery join, Vercel deployment.

Open at handover:

- The first Burton board page read for specs was not run with a live API key in the development
  environment; check it.

## Working on it

- `npm run demo` starts the app on :3000 with a SQLite database; a fresh database opens on the
  setup walk-through. `npm run catalog:seed -- --admin … --snow` makes an account and switches
  the snow pack on without it. Start it in the background; the first page load is slow.
- `npx vitest run` is the gate before any commit, and every test must pass. The suites that read
  the shop's real files (`invoice`, `volkl-build`, `reconcile`, `adjust`, `extract/workbook`) skip
  themselves when those files are absent and say so; a failure anywhere is a regression.
- `npx tsc --noEmit` and `npx eslint src` must be clean. On a fresh checkout run `npx next typegen`
  first: `PageProps` and `RouteContext` are types Next writes under `.next/types`, and the Checks
  workflow does the same.
- Never commit supplier invoices, order forms or exports that carry wholesale costs. Test fixtures
  are written by hand in the tests.
- Read `node_modules/next/dist/docs/` before touching Next.js APIs; this is a newer Next than
  training data knows.
- Commit messages are written in plain English about what changed for the shop, not the code.

## Where things are

| Area | Files |
| --- | --- |
| Bindings and mount charge | `src/lib/catalog/mount.ts`, `adjust.ts` (`setMountPrice`), `adjust-plan.ts` (the chat's plan) |
| Delivery to an export | `src/lib/catalog/delivery.ts`, `reconcile.ts`, `reference-match.ts`, `specs.ts` |
| Kinds of product | `src/lib/catalog/kinds.ts`, `instructions.ts` (`types`, `typesSeen`), `narrow-export.ts` |
| Pages and pictures | `src/lib/catalog/extract/page.ts`, `shopify-store.ts`, `pictures.ts`, `colour-match.ts`, `picture-links.ts` (a box per picture; `review/PictureBoxes.tsx`) |
| Categorising and tagging | `src/lib/catalog/grouping.ts`, `categorize.ts`, `accessories.ts`, `packs.ts`, `product-tags.ts`, `tagging.ts`, `taxonomy.ts` (the vocabulary in force), `tag-spelling.ts`, `learn.ts` (from the shop's export), `shop-profile.ts` |
| Setup, clients, licences, desktop | `src/app/(catalog)/(setup)/setup/`, `(app)/clients/`, `src/lib/catalog/licence.ts`, `licence-store.ts`, `desktop/`, `scripts/desktop-build.mjs` |
| Supplier layouts | `src/lib/catalog/mapping.ts`, `layout.ts`, `shared-layouts.ts` (shared between shops) |
| Invoice reading | `src/lib/catalog/invoice.ts` (spreadsheets), `extract/ai.ts` (PDF and photo), `extract/transcribe.ts` (Tidy) |
| Prices and stock page | `src/app/(catalog)/(app)/bulk/BulkPanel.tsx` |
| Batch page | `src/app/(catalog)/(app)/batches/[id]/` (`BuildList`, `TypeList`, `LinksPanel`) |
| Theme | `src/app/globals.css`, `src/app/(catalog)/ui.tsx`, `(app)/NavLinks.tsx`, `(app)/page.tsx` |
