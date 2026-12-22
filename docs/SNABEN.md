# Snaben — the product

Snaben is the product made from Rubin, the internal tool built for Alpsport, a Sydney ski and
snowboard retailer. Rubin stays with Alpsport in its own repository (`RubinAlp/Rubin`) and keeps
running their shop; nothing here touches it. Snaben is a copy of the same code, with the same
history, turned into something any specialty retailer can install and use. Read `HANDOVER.md`
for what Rubin does and the rules it carries; this file is about what Snaben is.

## The principle

Nothing about a shop lives in code. A fresh Snaben is blank: it learns the shop from the shop's
own Shopify export, and the rules Rubin was built with are a pack a shop switches on if it sells
snow and outdoor gear. The code holds only what is the same at every retailer — how documents are
read, how lines are matched to listings, how a change is checked before it goes to the store —
and the supplier knowledge every shop that onboards improves for all.

## What is in place (2026-10-14)

**The shop's conventions are data.** `taxonomy.ts` is a replaceable vocabulary: the snow-and-
outdoor menu is one rules pack; a blank vocabulary is the other; what was learned from the shop's
export is added to either. `learn.ts` reads that export — the kinds of product, the menu tags that
run across kinds, how each shelf tag is spelled — and `shop-profile.ts` keeps it with the shop's
profile (name, country, currency, tax, what it sells, pack, marker tag) and puts it in force on
every request. The marker tag ("123abc-zb" at Alpsport) is the shop's own or none. The prompts
describe the retailer from its profile. The snow rules are seeded when that pack is chosen and
taken out again when it is not. The tests run against Alpsport's conventions (`src/test-setup.ts`).

**Setup is a walk-through.** `/setup`: the admin account; the shop; its catalogue (one or several
exports, read in the browser, and the vocabulary, the templates per brand and kind, and the
listings are kept); how the shop writes a listing (below); the API key that reads PDFs and photos
(kept in the copy's own database when the host sets none, tried before it is kept); and a page
saying how to work. Home carries a getting-started checklist until it is all done; Settings has
the same cards, so any of it can be redone.

**How the shop writes a listing is data too** (`house.ts`, kept under `shop.house`, in force with
the rest of the conventions): whether the brand leads the title, whether the year goes after the
name, whether a supplier's capitals are cased back; what goes in the SKU column and whether a
barcode is kept, required or never written; weight as nothing, a band per kind, or one figure;
tag rules the export cannot show ("when the brand says Burton, add snowboard"), kept as
`TagRule` rows named `house: …`; how a description is laid out and written, with the heading over
the details list and one real description as the shape to match; and anything else in the shop's
words, which goes to the reader with the house rules. `titles.ts`, the build in `pipeline.ts`,
`validate.ts` and `seo.ts` read it. A body taken from a brand page, the web lookup or the build
goes through `description-style.ts`: the manufacturer's words and details, laid out by the model
in the shop's format, which may not add a fact, and the plain layout (`houseBody`) whenever that
cannot run. A brand page's pictures are looked at against the colours ordered
(`colour-match.ts`): the ones of another colour are left out, and where several colours were
ordered each kept picture is matched to the colour it shows and put on that colour's first
variant (`page-link.ts`); the CSV gives the other sizes of that colour the same picture
(`pipeline-pure.ts`). The first invoice from a supplier opens the review page with the five things a new
layout gets wrong; after that the page says how the supplier's paperwork has read, from what
people changed after the build (`supplier-record.ts`, `supplier-score.ts`).

**Feedback.** A Feedback button on every page of the app. On the vendor's deployment the note
lands on the Clients page; an installed copy sends it to `FLODA_LICENCE_SERVER/api/feedback`
with the shop, page and version on it, and keeps it in its own database if the vendor cannot be
reached.

**Clients and licences.** The vendor's own deployment runs with `FLODA_VENDOR=1`: it keeps the
`Client` table, shows `/clients` (every shop, plan, standing, key, last check-in and version;
leads from the landing page become clients on a 14-day trial), and answers `/api/licence`. Every
other copy is built with `FLODA_LICENCE_SERVER` pointing at the vendor; the shop enters its key
in Settings, the copy checks in about daily, keeps working for a month if it cannot reach the
vendor, and shows a banner — never a lockout — when the vendor says the licence is paused, ended
or unknown. `licence.ts` is the pure half, `licence-store.ts` the copy's side. The plan, the days
left on a trial and the month's use against the plan sit in the sidebar for everyone, amber when
the trial is three days from ending or the month is past the plan, with a banner for the former,
so neither is a surprise on the way to the paywall. A copy asks for its licence at the first
address that can be reached (`reachVendor` in `licence.ts`): the one a person set under Settings
→ Licence ("Can't reach Snaben? Its address", kept in `AppSetting`), then the one the build baked
in (`FLODA_LICENCE_SERVER`, fl-da.vercel.app, the deployment's own address), then the fallbacks
(`LICENCE_FALLBACKS`: fl-da.vercel.app, then floda.ai for the day that name exists). An address that cannot be reached is passed over, and when none can be the
error says why for each (no DNS record, nothing answering, certificate refused, no answer in 15
seconds) rather than "fetch failed". The trial step shows the address form when the trial could
not be started for that reason.

**Accounts on the website.** A shop makes its account at `/account/signup` on the vendor
(`account.ts`: the `Client` row gets a password, sessions in `ClientSession` under the
`floda_account` cookie, separate from the vendor's own staff login). Making one starts the
14-day trial and mints the key; an email that already has a licence but no password claims it.
`/account` shows the plan and standing, the licence key, the month's reading against the
allowance (`AllowanceBar`), and the billing buttons (checkout and portal, direct from the site).
A copy is licensed by signing in with the same email and password (`SignInStep` in setup, the
paywall's "none" state; `POST /api/licence/signin` hands over the key), or by typing the key;
starting a trial from inside the app is refused and names the signup page. **The allowance
bar**: the copy asks the vendor for its month's reading (`/api/licence/usage`,
`readingUsage()` cached two minutes and forgotten after each reading through the relay) and
shows the bar under the plan in the sidebar and on the Licence card; the account page shows the
same from the row itself. When the month's reading is spent the relay refuses with
`limitReachedMessage`: "You have reached this month's limit…" and the date it starts again,
never a key or a balance; a money refusal from the reading service itself is worded as Snaben
being unavailable on a plan, and as the shop's own Anthropic credit on the Own key plan.

**Paying for a plan.** Stripe, on the vendor (`stripe.ts`): the copy's paywall and the Licence
card on Settings carry a button per plan that asks the vendor for a checkout page
(`POST /api/licence/checkout`, the licence key and the plan) and opens it in the browser; a copy
that has paid gets "Card, plan and invoices" instead, Stripe's customer portal
(`/api/licence/portal`). Stripe reports back on `POST /api/billing/webhook`: the signature is
checked by hand (`verifyWebhook`, HMAC over `t.body`, five minutes' tolerance), then
`checkout.session.completed` makes the client ACTIVE on the plan paid for and keeps the Stripe
customer and subscription ids on the `Client` row, and `customer.subscription.*` keeps the
standing current (`standingFromSubscription`: paid is active, a failed renewal pauses, a
cancellation runs to the end of the period paid for, then ends; the Clients page shows Stripe's
word). The copy learns of a change the next time it checks its key; the pages Stripe sends the
person back to (`/billing/paid`, `/billing/cancelled`, `/billing/topped-up`,
`/billing/portal-done`) say to press "Check the key". Stripe is reached with plain fetch, no SDK.
On the vendor: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (the endpoint is
`https://<vendor>/api/billing/webhook`, events `checkout.session.completed` and
`customer.subscription.*`) and a monthly recurring price id per plan in `STRIPE_PRICE_OWNKEY`,
`STRIPE_PRICE_STARTER`, `STRIPE_PRICE_SHOP`, `STRIPE_PRICE_PRO`; with any of them missing the
buttons say paying online is not set up and name the support address instead. A one-off price in
`STRIPE_PRICE_TOPUP` ($45) sells a top-up: `createTopUpCheckout` opens a payment-mode checkout with
`metadata.topup=1`, and the same webhook, on a paid session with that mark, adds `TOP_UP.readingCents`
to the row's `aiTopUpCents` for the current month (`topUpPatch` in `ai-usage.ts`: a stale month is
started fresh; the event id is kept in `lastTopUpEvent` so a redelivery adds nothing twice). The
founding price on the Shop plan is a Stripe promotion code ($14 off for 12 months, ten
redemptions), handed to a shop by the vendor and typed at the checkout, which already takes codes. **The support
address** is one constant (`support.ts`, `NEXT_PUBLIC_FLODA_SUPPORT_EMAIL`, sales@snaben.com until
it is set; the desktop workflow passes `vars.FLODA_SUPPORT_EMAIL`), used by every page, notice
and refusal. **The terms** are at `/terms`, in the same voice as the privacy page.

**The desktop app.** `desktop/main.cjs` (Electron) opens a window on the same Next.js server,
started on this machine on a free port with a SQLite database and a files folder in the user's
app-data directory (`desktop/launch.cjs`). `scripts/desktop-build.mjs` builds the server as a
standalone folder with an empty template database; `electron-builder.yml` wraps it;
`.github/workflows/desktop.yml` builds the Windows installer on a Windows runner and the Mac
disk image on a Mac runner whenever a `v*` tag is pushed, and attaches them to the release.

**Columns placed without a step.** `autoApplyMappings` builds every layout whose headings and
values place the product's name; one they cannot goes to the light model with five rows
(`mapping-ai.ts`: `aiMapping`, validated against the fields in force, `fillMapping` filling only
the gaps), and what neither can place is the one case the mapping screen is still opened for,
from the file's own warning. **Training reads are free.** `asTraining` in `anthropic.ts` runs a
piece of work with a mark every relay call carries (`x-floda-purpose: training`); the relay
(`/api/ai`) neither meters nor refuses such a call. A "Setup: " batch's files and the description
style reader run inside it.

**Support hand-off.** A shop sends a copy of its database to Snaben from Settings → Backups
(`sendBackupToSupportAction`): the copy asks the vendor's `/api/support` to begin, is given a
client token for one path in the vendor's Blob store, puts the file there in parts
(`@vercel/blob/client`), and tells the vendor it is done; the vendor lists it on the Clients page
(`support-box.ts`) with a download that streams a private blob or redirects to a public one. The
founder adds the file as a shop on a desktop copy (`importShop`: the file becomes `floda.db` in a
new shop folder), fixes what is wrong, downloads that shop's rules from Teach Snaben
(`exportRulesAction`, `rules-file.ts`) and sends the file; the shop loads it (`importRulesAction`:
each section the file carries replaces what is there, after a backup).

**Folders.** `dropped-files.ts` walks a dropped folder's entries so every drop zone takes a
supplier's whole folder, and a Choose a folder picker (`webkitdirectory`) does the same by click.

**Tags that mirror the variants.** Shopify filter apps tag a product with each of its sizes and
colours ("Size_54", "Colour_Black", "size-m", or the bare value). `option-tags.ts` (pure) learns
the shape each option's tags take from the export's listings, which now carry their options
(`Listing.options`): one pattern per option where most of its values appear in that shape
(`learned.optionTags`). The learner sets those tags aside (never a kind's tag, never a menu), and
the build writes them from each new product's variants (`optionTagsFor` in `pipeline.ts` and
`delivery.ts`), through the tag gate as the shop's own.

**Blank slate.** A new copy of Snaben carries nothing of any one shop: no binding list, no
default packages, no mounting charges, no seeded tag rules, no brand list outside a trade pack. A
trade pack ticked at setup is a starting point (a menu, tag spellings, reading rules, the trade's
brands); a shop that ticks none starts from its own export, website and paperwork alone. The
things a ski shop needs that the pack cannot know are its own, set on Settings → Bindings for ski
packages: the bindings it packages skis with (name, RRP, wholesale), what it charges to mount
(`settings.packages.drillMountFee` / `systemMountFee`) and how it words the two fittings. A ski is
packaged only with the bindings picked for it on the review page or named in an instruction.

**Teach Snaben.** One page (`/training`, admins) for everything Snaben is taught. At the top,
three source tiles (`Sources.tsx`): the catalogue export (`LearnPanel`, with the store
connection folded under it), the website, and a supplier's paperwork (`SuppliersStep` standing
alone, with the remembered layouts listed); each says what it has taught so far and opens to
teach more. Under them, everything Snaben now believes about how the shop lists, in seven areas
(`teaching.ts`, pure: `buildAreas` gives types, tags and categories; titles; descriptions;
variants; pricing; SEO; suppliers' invoices), every belief one sentence badged with where it
came from — the export, the website, the shop, a supplier's paperwork, or Snaben's own default —
and carrying the one editor that changes it (`Edit`: a choice, a text, a kind's field, a tag
rule, a template, a pricing rule, a setting, a supplier's defaults). `Teach.tsx` renders the
areas, opens the editor under the sentence, and ends each area with Add a rule: a tag rule, a
type's title shape, a standing instruction, what a type is sold by, a pricing rule, a rule for
the writer. The JSON actions behind it (`patchHouseAction`, `saveKindAction`,
`saveTagRuleAction`, `savePricingRuleJsonAction`, `saveTemplateAction`,
`saveSupplierDefaultsAction`, and the switch and delete actions) change one thing and leave the
rest. The export now also teaches (`learn-more.ts`, pure, read in the browser): the SEO title
pattern most products follow (`settings.seoTitlePattern`, placeholders `{title} {brand} {type}
{shop}`, used by `seoTitleFrom` and told to the writer), each brand's margin where enough
products agree (a pricing rule named "From your export: <brand>", only where the brand has none),
and, with a key, the way its descriptions are laid out (`describeStyleAction` reads a few middling
bodies and fills `house.descriptions` where the shop has set nothing).
Settings keeps the shop's name and tax, the reading key, staff, backups and the deployment's
health. **The website is the list of kinds of product** (`website.ts`): a Shopify store is read
from `/collections.json`, page by page; any other site from the links in its menus; promotions,
brands, gift cards and pages about the shop are left out (`isKindOfProduct`). The person ticks
what to keep, can add a category the reader missed, and the list is kept under `shop.website`
and folded into the vocabulary (`Conventions.website` in `taxonomy.ts`): every category is a
Type. Once the shop has any kinds of product at all (`typesAreKnown`), a Type outside them is
`UNKNOWN_TYPE`, an error named at the export, and the review grid's Type cell and bulk
action pick from the list rather than take typing. Nothing a reader proposes is ever written as
a Type the site does not have.

**One file at a time, and the kinds named.** Setup's suppliers step and the export step both take
one file at a time. A supplier's file is read as soon as the supplier is named (`SuppliersStep`:
choose, name, read, check the columns, "That's right, remember it", "Add another supplier's
file"). A Shopify export is read one product group at a time (`LearnPanel`): each file's
vocabulary is merged into what earlier files taught (`mergeVocabulary`), its templates replace
only its own earlier ones, and the kinds its rows showed (`kindsFromListings`: the Type, the
tags on most of its rows, a middling title) are laid out in `KindsEditor` for the shop to say
what each is called, the tags every one gets and how its titles read. Those are kept as
`house.kinds` (`KindRule`, `cleanKinds`), told to the reader in `houseGuidance`, and
materialised as tag rules named `kind: …` (`materialiseKindRules` in actions.ts) so the build
writes the shop's name for the kind and its tags on every product of it.

**What reading costs, and how it is kept down.** Three models, by how hard the work is
(`anthropic.ts`): the reading model (`CATALOG_AI_MODEL`, Opus) for a supplier's document and the
check of a whole batch; the working model (`CATALOG_AI_WORKING_MODEL`, Sonnet, half the price)
for web research, a brand's page, an instruction, a plan over an export, product copy, colour
verdicts and joining order lines to a reference sheet; the light model
(`CATALOG_AI_LIGHT_MODEL`, Haiku, a fortieth) for turning research notes into fields and screening
a sheet of instructions. The long fixed prompts (reading a document, planning an adjustment,
splitting an instruction sheet, reading instructions, checking a batch) are marked for the
service's prompt cache through `cachedSystem`, with what differs by shop (its name, what it calls
its tax) in a second block after the fixed one, so every shop reading through the relay shares
one cached prefix and pays a twentieth for it. **A supplier whose paperwork reads clean** —
`readsKnown` in `supplier-record.ts`: at least one finished import and no more than a fifth of
its products changed after reading — has its documents read on the working model
(`ReadOptions.known`, decided per file in `ingestFile` from the batch's supplier); the record keeps
watching, so a supplier that starts reading badly goes back to the reading model by itself, and
the review page says which rate a supplier is on. Spreadsheets with a remembered layout never
reach a model at all. **The relay prices each call at the rate of the model it asked for**
(`rateFor`, `requestedModel` in `ai-usage.ts`; `Client.aiCents` adds up what the month's
calls cost), so the allowance goes as far as the lighter models let it; a model it does not know
is priced as the dearest. A row metered only in tokens, from before calls were priced, is still
priced at the old single Opus rate.

**The rulebook.** The sentences on Teach Snaben come from `rulebook.ts` (pure: `buildRulebook` takes the house conventions, tag rules, templates, pricing
rules, supplier layouts and defaults, supplier records, the website, the export's vocabulary and
the settings, and gives eight stages — reading, naming, filing, pricing, copy, pictures, checks,
export — each a list of `RuleEntry` sentences with where to change it). `describeTagRule`,
`describePricingRule` and `describeLayout` are the sentences. A rule the shop set links to its
form (anchors `#website`, `#suppliers`, `#export`, `#house` on the page, `/pricing`, `/settings`);
Snaben's own rules are listed and badged as Snaben's so the shop knows them. A tag rule can be
switched off, deleted or tried from the rulebook (`setTagRuleActiveAction`, `deleteTagRuleAction`,
`ruleReachAction`: how many products of the latest open batch the rule touches, with a few by
name, nothing changed). A kind's tag rules are said once, under the kind, not again as rules.
`buildRulebook`'s eight stages are no longer shown; Teach Snaben shows the same beliefs by area
(`teaching.ts`), where each can be changed in place. The next steps are turning a correction on
the review grid into a rule, and a rulebook file that exports, imports and rolls back.

**One confidence score per field.** `confidence.ts` (pure) scores a product's title, tags,
picture and price from where each came from, and the product is the lowest of the four: a title
is checked word by word against the order lines it came from (`titleSupport`), a tag against the
shop's vocabulary, a picture by whether it was looked at against the colour, a price by whether
it came from the paperwork, a rule, the brand's site or nowhere, and whether it is under cost or
the floor. A field a person set by hand is right by definition. Above `BAR` (80) a product needs
nobody's eyes; below it, the weakest field's sentence is what a person is shown. `loadReview`
works it out from the products, their line items and the batch's edit log, puts it on each
`ReviewProduct` and tallies `ready` / `needLook` into the summary; the review grid shows the
tally as a strip and the score as a pill on each row. The push will read the same score.

**Tags are matched, never invented.** `tag-gate.ts`: the shop's vocabulary of tags is its
listings, its tag rules and templates, its kinds, the tags the rules work out per product
(`isRuleGenerated`) and the tags it has approved; a shop with none of those yet has an open
gate. The build (`applyMappings`) and the batch check (`batch-agent.ts`) pass every product's
tags through it: a tag the shop has never used is taken off and recorded once as a `TagProposal`
with the product it was meant for; a tag the batch instructions asked for always stays; a tag a
person types on the grid is approved as written (`approveTypedTags`). Teach Snaben lists
the proposals with Approve (a tag of the shop's from then on) and Reject (never proposed again).

**The quick look.** The review opens on the products that need a person, one card each, worst first: the field that pulled each down, its sentence, and that field's fix on the card (the title to retype, the tags to fix, the pictures to open, the retail to set per variant), with "Looks right" as the other answer, which scores the field as if the person had typed it. What is ready is counted and listed on request. The full table is one click away and the choice is remembered per browser; the errors pill opens the table on the rows with errors.

**Pages found, not pasted.** The links people paste are the memory: from each brand's links the shape of its addresses is worked out (its template with the product's slug in it), a new product's name is put into that shape, and the address is fetched and checked against the product's name before it is believed. A brand nobody has linked yet, or a guess that does not hold, goes to one short web search, checked the same way. A page is kept only when it is titled like the product; a wrong page is worse than none. "Find the pages" on the review does the batch; "Find its page" on a card does one product and reads it.

**The store, read rather than told.** With the store connected (Teach Snaben → Your catalogue export → Or connect the store: a domain and an Admin API token, proved by asking the store its name), what an export used to teach is read off the store itself: its listings, its vocabulary (kinds, tags, spelling), the conventions per brand and kind (templates filed under "store", replaced on each read), and the catalogue the batch check matches against. The store is read again before a build when the last read is a day old, and on demand. An export file still works for a shop that would rather not connect; what it taught stays and is joined.

**Pushing without the person, tiered.** With the store connected and the shop opted in (Your store → "Push what is ready on its own"), a build ends with what has earned it going to the store as drafts: a product with every field above the bar, nothing wrong on it and no question of which listing it is, when its supplier has a clean record. Three tiers: auto (everything goes, nothing to do), exceptions (the ready ones go, the rest are the quick look), full (a supplier with no record or a broadly unsure batch: nothing goes on its own). Opted in or not, the quick look carries one button that sends what is ready; a batch is pushed once every product of it is in the store. Drafts only, and a push can be rolled back.

**The open copy.** A desktop build made with `FLODA_OPEN=1` (`electron-builder.open.yml`, the
"open" box on the Desktop app workflow) has no sign-in and no licence: `/open` signs whoever opens
the window in as the copy's owner, an admin called "Shop owner" made the first time
(`src/lib/catalog/open.ts`), the proxy sends anyone without a session there, and `licenceServer()`
is empty so there is no trial, paywall or plan step. The build can carry an Anthropic key of its
own (`FLODA_ANTHROPIC_API_KEY` at build time, the repository secret of the same name on the
workflow), written to `floda.json` and handed to the server as `ANTHROPIC_API_KEY`; it is
readable by whoever has the installer, so it should be a key made for that build, with a spending
limit. The open copy installs beside the ordinary app under its own name and data folder, goes to
a pre-release of its own (`v1.2.3-open`, no `latest.yml`) and never updates itself. Only a desktop
copy should run open: the server listens on the machine alone.

**Keeping a copy current.** `desktop/update.cjs` (electron-updater) asks this repository's
releases for a newer version twenty seconds after the app starts and every four hours after
that, reading the `latest.yml` / `latest-mac.yml` electron-builder writes beside the installers
(`publish` in `electron-builder.yml`; the workflow attaches the yml, zip and blockmap files to the
release with the installers). On Windows the new installer is downloaded in the background and
the person is asked to restart now or later; it installs on quit either way. On a Mac an unsigned
app cannot install over itself, so until there is an Apple Developer identity the copy only says
a newer version exists and opens the releases page. Nothing is checked in development. The Help
menu shows the version the copy is.

**Nothing stops an export.** The shop asked that nothing does, so nothing does: the only thing
that disables the button is a batch with no products. Most of what Shopify would reject has one
right answer and is repaired on the way out (`repair.ts`); a picture at an address Shopify cannot
fetch (a desktop copy's own 127.0.0.1) is left off and said, never a reason to fail the file.
What has no right answer a program can pick is named, by name, above the button and at the top
of the warnings (`hardErrors` in `validate.ts`, `HARD_CODES` in `types.ts`): a barcode that
fails its own check digit (`gtin.ts`: EAN-8, UPC-A, EAN-13, GTIN-14), a SKU column holding good
barcodes while the barcode column does not (the two columns swapped), a price under the landed
cost, a product that could be one of several, a Type the shop does not have. The CSV goes out
regardless, as drafts; those and the warnings still need the "I have reviewed" tick before a push
to the live store. A margin under the floor (20% to start, on the Pricing page) is a warning;
there is no ceiling, since a shop's margins are its own business. A barcode of an odd length is a
warning. The sample invoices carry barcodes with real check digits. Every batch page has a Next
button fixed bottom right (`NextStep.tsx`): upload → review and price → export → the next batch.

**Where a copy's pictures live.** Every picture on a listing is framed on a square and kept in
this app's storage (`pictures.ts`), and Shopify fetches it from there, so it needs a public
address. The website keeps pictures in Vercel Blob. A desktop copy's own address is 127.0.0.1,
which `publicFileUrl` now treats as no address at all, so framed copies are never written with it;
instead a licensed copy on any plan sends each picture to its vendor (`POST /api/licence/picture`,
the licence key as bearer, the bytes as the body), which keeps it in Snaben's Blob store under the
client's id and answers with the public address (`setPictureHost` in `storage.ts`, set from the
licence standing in `shop-profile.ts`). The open copy has no licence, so it carries the store's
token itself (`FLODA_BLOB_TOKEN` at build time, the repository secret of the same name or
`BLOB_READ_WRITE_TOKEN`), written to `floda.json` like its reading key. A copy with neither keeps
the brand's own addresses on the listing, unframed, rather than an address Shopify cannot reach.

**A product that could be one of several.** A batch is checked against what the shop already
sells (`reconcileBatch` in `shopify.ts`): the store's own catalogue when one is connected, read
again when the copy of it is a day old, otherwise the listings learned from the shop's export
(handles and barcodes). Each built product is placed by barcode, SKU and handle
(`match-candidates.ts`). One match is taken and the handle becomes the shop's, since that is what
the CSV updates by; none is a new product; more than one is never guessed at: the product is
`AMBIGUOUS`, an error named at the export, and the drawer on the review grid lists
what it could be so a person says which, or that it is new. That decision is kept across checks.
The check runs again right before a CSV is made, and from the "Check against the shop" button.
**A supplier's layout changes.** A remembered mapping is keyed by the file's headings, and a
file whose headings differ in any way (a column added, dropped, renamed or reordered) used to be
read from scratch without a word, losing what the shop had chosen. Now `mappingState` finds the
nearest remembered layout (`nearestTemplate` in `mapping.ts`: the most headings in common, at
least two), carries its choices over for the columns that still exist (`trimToHeaders`), and
reports the difference (`HeaderGroup.drift`). Such a file is not built unasked: the build says
what changed, the mapping screen shows it, and applying it there remembers the new layout beside
the old. A file that shares fewer than two headings with any remembered layout is a different
document and is read as before.

**The review grid's first columns stay put** (the box, the arrow, the dots, the picture, the SKU,
and a product row's title) while the rest scrolls; the offsets are measured off the header cells.
The dots are explained above the grid, and the errors pill filters the grid to the rows with
errors. Product pages take several links pasted at once, placed by name or in order. On the shop's
first two batches the review page names a Snaben engineer to write to. The home checklist is
named the way the setup steps are. The "How you list" step shows what a title comes out as.
**Backups.** A copy on a file (every desktop copy) is copied with SQLite's `VACUUM INTO` into
a `backups` folder beside the database (`backup.ts`): once a night while the app is open (checked
after each page, `nightlyIfDue`), from "Back up now" on Settings, and before a restore. The newest
fourteen are kept; each can be downloaded from Settings (admins) and the desktop File menu opens
the folder. Restore puts a copy in place after backing up what is there, and asks for a restart.
A hosted copy on Postgres has none of this: its host keeps the backups.

**A delivery applied twice.** On Prices and stock, adding a delivery's stock twice makes six of
three. The page asked before doing that, but only within one page load and only by filename. A
delivery is now remembered by what is on it (`applied-memory.ts`: a fingerprint of the lines),
in the browser's storage, so the question is asked after a reload or a re-saved file too, with
when it was applied; undoing the delivery forgets it.

**Gone from Snaben:** Bills for QuickBooks, the copy-from-the-old-site migration, and every seed
that belonged to one shop.

## Where each copy runs

| Copy | How | Database and files | Licence |
| --- | --- | --- | --- |
| The vendor (fl-da.vercel.app; floda.ai once that name exists) | Vercel, `FLODA_VENDOR=1` | Neon Postgres, Vercel Blob | issues them |
| A shop's desktop app | the installer from a release | SQLite and a folder in app-data | checks `FLODA_LICENCE_SERVER` |
| A shop's own hosted copy | Vercel from this repo | Neon, Blob | same, when the variable is set |
| Development | `npm run demo` | `prisma/dev.db`, `./storage` | none (`FLODA_LICENCE_SERVER` unset) |

### Where the data and the secrets live (decided 2026-12-21)

**Database.** The vendor and any hosted copy stay on Neon Postgres, attached through the Vercel
marketplace (Storage → Neon) so `DATABASE_URL` is set on the project by Neon itself. It is
serverless, scales to zero, sits in the same region as the functions, and keeps point-in-time
restore for the retention the plan gives (seven days on the free tier, thirty on Launch). Nothing
in the schema needs more than that: one deployment serves one shop, the tables are small, and
`prisma migrate deploy` runs on build. The desktop app keeps SQLite beside its files; a shop's data
never leaves its machine unless it sends a backup. Vercel Postgres is Neon under another name and
has been folded into the marketplace, so there is no second choice to weigh. Files (invoices,
pictures, exports, backups) go to Vercel Blob on the vendor and hosted copies, with
`BLOB_READ_WRITE_TOKEN` set by the store, and to a folder on the desktop.

**The Blob store of a hosted copy must be private** (Storage → Create → Blob → *Private*; decided
2026-12-21). Invoices and exports carry the shop's costs, so Snaben writes them with private access
only and refuses to keep them on a store that would make them public; Settings says so in red, and
an upload says so in words. Pictures are served from the private store by the app itself, at an
address Shopify can fetch. The vendor's own store holds pictures and support backups and may stay
public; a vendor deployment that also reads invoices needs a private store like any other copy.

**Secrets never go in the repository.** Not in a file, not in a workflow, not in a commit message
or a pull request. Each lives in exactly one place and the code reads it from the environment:

| Secret | Where it is set | Read by |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` (the vendor's reading key) | Vercel → Project → Settings → Environment Variables, marked *Sensitive*, Production only; and GitHub → repo Settings → Secrets and variables → Actions, for the nightly "Reading eval" | `api/ai` relay; `scripts/corpus.ts` |
| `SNABEN_SECRET_KEY` (64 hex characters; `openssl rand -hex 32`) | Vercel, Sensitive | `sealed.ts` |
| `DATABASE_URL` | set by the Neon integration | Prisma |
| `BLOB_READ_WRITE_TOKEN` | set by the Blob store | `blob-token.ts` |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Vercel, Sensitive | `stripe.ts` |
| `STRIPE_PRICE_OWNKEY`, `STRIPE_PRICE_STARTER`, `STRIPE_PRICE_SHOP`, `STRIPE_PRICE_PRO`, `STRIPE_PRICE_TOPUP` (price ids, not secrets) | Vercel | `stripe.ts` |
| `RESEND_API_KEY` | Vercel, Sensitive | `mail.ts` |
| `SHOPIFY_CLIENT_ID`, `SHOPIFY_CLIENT_SECRET` | Vercel, Sensitive | `shopify-oauth.ts` |
| Code-signing certificates and passwords | GitHub Actions secrets only | `desktop.yml` |

A *Sensitive* variable on Vercel cannot be read back from the dashboard once saved, only replaced;
that is what we want. A key that has ever been pasted into a chat, an issue or a log is rotated
(made anew at the provider, the old one revoked) rather than kept. A shop's own Anthropic key, when
it pastes one in Settings, is sealed in its own database under `SNABEN_SECRET_KEY` and never
leaves that copy.

**Writing the photo and PDF baselines** needs the vendor's key where the sandbox has none:
1. Add `ANTHROPIC_API_KEY` under the repository's Settings → Secrets and variables → Actions.
2. Actions → "Reading eval" → Run workflow, with *write_baseline* ticked.
3. When it finishes, download the `reading-eval` artifact, take `baseline.new.json` out of it and
   commit it as `samples/corpus/baseline.json`.
From then on the nightly run compares every reader, photo and PDF included, against that file.

## Known limits

- Security, as of 2026-12-20: sign-in and the public routes are throttled per account and per
  address (`throttle.ts`); the store's tokens and the pasted reading key are sealed in the database
  under `SNABEN_SECRET_KEY` (`sealed.ts`; a desktop copy makes its own `secret.key`; the web
  deployment shows a Settings alert until the variable is set); every address a person pastes is
  resolved and refused if it points inside a private network, and every redirect is checked again
  (`safe-fetch.ts`); an uploaded file is judged by its first bytes (`sniff.ts`); every reader is
  told the document is data, not instructions (`extract/untrusted.ts`); the app sends a content
  security policy and the usual headers (`next.config.ts`); a failed action is recorded as an
  `error` audit row and a Feedback note carries the last fifteen. One deployment serves one shop.
  A second pair of eyes read the hardening on 2026-12-21 (see the handover entry); what it found
  is fixed, and the two that need a person are listed under "What is next". Not yet: signed
  installers, and the photo and PDF reading baselines, which the nightly "Reading eval" writes on
  its first keyed run (steps above).

- Pictures on the desktop app: a copy whose shop has connected its Shopify store keeps every picture
  in that store's own Shopify Files (`shopify-files.ts`: staged upload, `fileCreate`, the
  cdn.shopify.com address), and pictures saved before it was connected are sent the same way just
  before a batch is exported or pushed (`picture-publish.ts`). That needs the `read_files` and
  `write_files` scopes: the install link asks for them, and a custom-app token must be given them.
  A copy with no store connected and no licence (the local build) still keeps pictures on the
  machine, which Shopify cannot fetch; pictures taken from brand pages are remote URLs and work.
- Pricing is still modelled as one home currency with one sales tax; the column names say AUD and
  GST. The profile's currency and tax name are used in prompts and labels, and the tax rate is
  the one used in pricing, but a shop in two currencies is not supported.
- The desktop installers are unsigned until there is a Windows code-signing certificate and an
  Apple Developer account. Windows shows a SmartScreen notice. The Mac app is ad-hoc signed under
  the hardened runtime with Electron's entitlements (`desktop/after-pack.cjs`,
  `entitlements.mac.plist`), so macOS says it "could not verify" the app and System Settings →
  Privacy & Security → Open Anyway gets past it (right-click → Open no longer does on macOS 15+).
  Without a signature Apple silicon reports the app as "damaged", and without the JIT
  entitlement macOS 26 stops Electron as it starts (a trap in V8 before any of Snaben's code
  runs). The bundle is `Snaben.app` on disk and "Snaben" everywhere a person sees it: the plist's
  CFBundleName must stay `Snaben`, because Electron finds its helper apps by that name and stops
  at launch ("Unable to find helper app", a trap 110 ms in) when `Snaben Helper.app` is not what
  it looks for; the shown name comes from `InfoPlist.strings`, written in after-pack, and
  `app.setName("Snaben")` in `main.cjs`. If a copy from an earlier build says damaged:
  `xattr -dr com.apple.quarantine /Applications/Snaben.app`.
- Several shops per desktop install, one open at a time (`desktop/shops.cjs`, `shops.ts`): each is
  its own database and files folder, the first in the app-data folder as before, the rest under
  `shops/<id>`. Settings → Shops on this computer, or the Shop menu, adds and opens them; opening
  one restarts the server on its folder and shows its sign-in. A hosted deployment is still one
  shop: the conventions are process-wide state.
- Connecting the store needs the vendor's Shopify app to be set up (`SHOPIFY_CLIENT_ID`,
  `SHOPIFY_CLIENT_SECRET`, `FLODA_APP_URL` on the Vercel deployment, the callback listed as the
  app's redirect). With it, every licensed copy, the desktop app included, connects with one
  click through the vendor (`shopify-relay.ts`; the token comes back sealed to the copy's licence
  key). Without it, a copy with no app of its own falls back to a pasted Admin API token from a
  custom app, which is the worst moment of setup.
- Shopify only. Snaben reads a Shopify export and writes Shopify's CSV or pushes through its API.
  Other platforms wait until the Shopify launch has paying shops (decided 2026-10-27; WooCommerce
  was the first candidate).

## Setup, as a shop meets it (2026-12-20)

Four steps, in the order a shop can answer them: its account (one form; on a copy that checks a
licence the website account signs the copy in and becomes the admin's sign-in), its store (read
as soon as it is connected, with what was found shown back; the Shopify export in a fold for a
shop with no store), what it sells, and the first invoice, read together, with a made-up
supplier's sample for a shop that wants to see it work first. "Reading documents" is a step only
on a copy that needs a key of its own. Everything else a shop was once asked in setup is learned
from its first invoices or taught on Teach Snaben, and reachable by its old `?step=` address.

Beside every Connect form a step-by-step guide follows Shopify's own screens (where the store's
name is, which login may install apps, what the approval shows, the token path click by click),
and a Help page in the menu holds the first ten minutes, that guide, where pages and pictures
go, and what Snaben never does. On the batch page each new product has a box for its page on
the brand's website and a box for each picture the shop wants, one link each, with a colour to
mark it as (2026-12-20).

Every sentence a shop reads is short and in its own words (2026-12-20): an *access code*, not a
token; *reading*, not an API key; a *code*, not a licence key; never a scope, a variable name or
a timing. Expert detail sits behind a fold or in the handover, not on the screen.

The working pages follow the same rule (2026-12-20). A new invoice starts from one drop zone,
with the name read off the file and currency, tax and freight behind a fold. Once the products
are built the page takes the shop straight to them; the invoice page keeps its files, chat and
settings folded. The last page is one button: *Send N products to my store as drafts* with the
store connected (the check against the store runs first by itself, one dialog asks), or
*Download the file for Shopify* and the three words of what to do in Shopify without one. The
review toolbar keeps two buttons and a *More* menu; the drawer says *Description*, *Staff note*,
*The variants differ by*, *Extra fields*. History and the invoice's activity are sentences
(`plain-actions.ts`), never action codes or JSON. The menu shows Home, New products, Prices and
stock, Tidy a document and Help; Price calculator, History, Teach Snaben and Settings sit under
*More*. Prices and stock, Tidy and Teach Snaben say *product file* for an export and *send* for
a push, and lost their paragraphs.

## What is next

1. Two first-run walkthroughs by people outside the shop, on a clean Windows machine and a clean
   Mac, timed, with the script in `docs/FIRST-RUN-TEST.md`. Then the first outside shop on the
   desktop app, with their own export and their own paperwork. What breaks first decides the
   next step.
2. The vendor's keys on Vercel (the table under "Where the data and the secrets live") and the
   photo and PDF baselines, which take one run of "Reading eval" once the key is in Actions.
3. Signing certificates for the installers: a Windows code-signing certificate, and an Apple
   Developer identity, which also lets a Mac copy install an update itself. The workflow signs
   and notarises as soon as they are in the repository's secrets (2026-12-20).
4. Billing. Stripe checkout, the portal and the webhook are written; the vendor's Settings page
   says whether the keys are set. Set them, and Resend's for the reset emails, before the first
   paying shop. Resend matters sooner than it did: since 2026-12-21 an email address Snaben
   already knows (a licence made by hand or from a lead) gets its first password through the
   reset link, which is an email.
5. Email confirmation on signup, so a trial key is handed out only to an address that is read.
   Until then a trial's reading is capped at $20 whatever plan was picked (`TRIAL_CAP_CENTS`),
   and five accounts an hour from one address.

## Planned: shared product memory, and a catalogue check (2026-11-02)

Two features decided on 2026-11-02, not yet built. Both spend what Snaben already holds: the
shop's taught rules, the store read off Shopify, the supplier layouts shared between shops, and
the pictures kept on Snaben's deployment.

### Shared product memory

**What it is.** Once one shop has read a supplier's delivery, found the manufacturer's page,
taken its copy and specifications and kept its pictures, the next shop that receives the same
product gets all of that at once, without a page fetch or a reading. The key is the barcode.

**What exists.** `shared-layouts.ts` and its store share a file's column layout between shops
through the licence route (`layout-share`, `layout-find`), under the licence key, never a value
and never which shop. The same route already keeps pictures for copies (`picture`) on Snaben's
blob store. A product records where its copy came from (`lookupSource`, `lookupStatus`), each
picture records its source, and `gtin.ts` says whether a barcode is one. The web lookup
(`enrich.ts`) and the page finder are where the time and the reading go today.

**What is shared, and what never is.** Shared: the barcode, the brand, the supplier's own name
for the product, the manufacturer's page address, the copy and specifications taken from that
page, the option names and values (sizes, colours) and the hosted pictures with the colour each
shows. Never: a cost, a retail price, a margin, a quantity, a shop's own tags, title or rewritten
description, or which shop contributed. Only fields that came from the lookup leave a shop (a
product whose `lookupStatus` is FOUND and whose text is unchanged since); anything a person typed
stays. A shop can stop contributing in Settings beside the layouts switch and still receive.

**Data.** On Snaben's deployment, one table `SharedProduct`: a product key (brand + the
supplier's name, lower-cased), the source page, the copy, the specifications as JSON, the
pictures as JSON `[{url, colour}]`, the options, the barcodes it is known under, how many shops
confirmed it, and when it was last confirmed. A second table `SharedBarcode` maps each barcode
to a product key, so a lookup by any variant's barcode finds the product. A later reading of the
same product with a different copy is kept as a variant and the most-confirmed wins, as the
layout variants do.

**Flow.** When a batch is built and its line items carry barcodes, the copy asks `product-find`
with the batch's barcodes, in one request, before the web lookup. A hit fills the title (as the
supplier names it; the shop's title rules still apply), the product type where the shop's own
types do not already decide it, the copy and specifications, the pictures and the colour links,
and marks the product `lookupStatus: SHARED` with the source page. Misses go to the web lookup as
today. When the shop exports or pushes the batch, the copy offers `product-share` for the
products whose lookup found something, with the fields above and nothing else. Neither call ever
holds up a batch: a deployment that cannot be reached is a miss.

**Quality.** A shop that corrects a shared description in review corrects its own copy only;
"This is wrong" on the review grid sends a mark, and a product marked wrong by two shops is
taken out until a third reading confirms it. The barcode's check digit is verified before it is
used as a key. A barcode seen with two different brands is not trusted as a key for either.

**Phases.** (1) The two tables, the two route actions, the find on build, and the Teach Snaben
belief line "what other shops have found": a week. (2) Contribute after export, the settings
switch, the wrong mark: three days. (3) Counts on the Clients page: hits, pictures served,
readings saved. (4) A second key, brand + model code, for suppliers whose files carry no
barcodes; riskier, so later and gated on the brand matching too.

**Cost and terms.** Each hit saves a page fetch and about a reading's worth of the model (10c a
product on the relay). The deployment pays the blob egress for pictures served. What is shared is
information the manufacturer publishes; the terms should say so, and a brand that asks to have
its copy removed is removed by product key.

### Catalogue check

**What it is.** A standing audit of the shop's live catalogue against the shop's own rules, read
off the connected store: what is missing, what drifts from the pattern the shop taught, and for
each finding the fix those rules would produce, applied back to Shopify a group at a time.

**What exists.** The store is read in full (`store-sync.ts` `readStore`, with title, vendor,
type, tags, body, SEO, options, collections and variants); the shop's rules are the house
conventions, the learned vocabulary, tag rules, pricing rules, templates and the SEO title
pattern; the checks the export already runs (`validate.ts`, `gtin.ts`, `tag-gate.ts`,
`option-tags.ts`, `tag-spelling.ts`, `size-order.ts`, `title-colour.ts`) are pure and reusable;
findings are grouped by message (`issue-groups.ts`); `pushBatch` writes products with
`productSet`. The page called "Tidy a document" is the photo transcriber and stays as it is; this
is a new page, **Catalogue check**.

**The checks**, each a pure function over the store's products and the rules, returning
findings `{kind, product, detail, fix?}`:

- Descriptions: none, shorter than the shop's own are, or without the sections the shop's format
  names. Fix: the copy writer in the shop's style, only on request, with the reading count shown
  before it runs.
- Titles: brand placed against the shop's rule, a model year where the kind takes none or none
  where it does, a colour in the title against the rule, the shop's own name in a title.
  Fix: the title the pipeline would build.
- Tags: two spellings of one tag; tags that mirror an option (Size_54); a tag the type's rule
  adds that is missing; a type not among the shop's learned or website types; a vendor spelled
  two ways. Fix: the rules' tags.
- Pictures: none, or fewer than the minimum. Fix: shared product memory by barcode first, then
  the page finder, then nothing automatic.
- Variants: option names that drift ("Size" and "Sizes"), sizes out of order, a barcode that
  fails its check digit, a SKU used twice, a compare-at price below the price.
- SEO: no SEO title or description, or a title off the shop's pattern. Fix: the pattern.

**Applying a fix.** Findings show grouped, as the export page groups its notes, with the
before and after for each product, ticked by default and untickable. Apply writes with
`productUpdate` (title, tags, type, SEO, body) and `productCreateMedia` (pictures), records each
change with its before value, and offers Undo for thirty days from the same page. Nothing is
written without the person pressing Apply, and each finding kind is applied separately.

**Standing.** The check runs after each store read (daily, and on demand) and keeps a score per
area; the Home page shows the counts and Teach Snaben shows where the catalogue disagrees with
what the shop taught, which is also where a wrong rule shows itself.

**Phases.** (1) The checks as pure functions with tests, the page as a read-only report, no
model reading: four days. (2) Apply with undo for titles, tags, types and SEO: three days.
(3) Descriptions written and pictures found, counted against the plan: three days.
(4) Daily run, score and the Home widget: two days.

**Open.** Whether sharing product data is on by default like layouts, or asked in setup. What the
page is called to a shop. Whether the catalogue check is in every plan or from the Shop plan up.

## Customisation: the shop's own voice and touch (2026-11-19)

Decided 2026-11-19: a shop should never fill in a form to describe itself. It shows an example,
corrects a result, or says it in a sentence, and Snaben turns that into a rule it can see on
Teach Snaben and undo. Everything below is that principle applied, in the order it is being
built. Phase 1 shipped on 2026-11-19; the rest is the plan.

### Phase 1, shipped: voice, talking, correcting

- **The shop's voice** (`voice.ts`, kept under `shop.voice`, in force like the house
  conventions): who it writes for; words it uses and never uses; spellings (from → to, per brand
  or all); up to ten of its own listings as the writer's examples, chosen by product type and
  brand for each new product; sections of the shop's own ("Fitted in store", "Our warranty")
  added after every copy they apply to; fit, care and origin notes per brand; tags never
  written. The writer hears all of it on every call (`seo.ts`), the build spells titles the
  shop's way and drops the never-tags (`delivery.ts` `toProduct`), and the sections and brand
  notes are appended to the copy at build and whenever the writer writes a body. The rules file
  carries it. Teach Snaben shows each piece as a belief under Descriptions and edits it on the
  Your voice card.
- **Conversational teaching** (`teach-chat.ts`, the Tell Snaben how you list card): the shop
  says it in words; the model answers with proposals in the shapes a rule can take (tag rule,
  pricing rule, house convention, a type's tags, a template's notes, the voice, a section, a
  brand note, a setting), each as a sentence with Accept beside it. Nothing is written until
  accepted; `acceptChangeAction` calls the same save each belief's editor calls. Reading here
  is marked as training and not counted against the plan.
- **Learning from every edit** (`lessons.ts`, kept under `shop.lessons`): a word replaced in a
  title, a tag added or taken off on the review grid, counted per brand. At three it is asked
  on Teach Snaben: "You replace 'Jacket' with 'Shell' in titles on Arc'teryx products, 3 times.
  Always?" Yes makes a spelling, a tag rule or a never-tag; no puts it away for good.
  corrections.ts keeps doing the two changes that have no wrong answer (a renamed option, a
  changed Type) without asking.
- **Teaching by correction** (`rewrite.ts`, `word-diff.ts`, the Rewriter on the voice card): a
  supplier's paragraph written in the shop's voice beside the original; the person edits the
  result and each word they swapped is offered as a spelling.
- **Per-brand and per-type voice**: examples carry a type and a brand and the closest are
  chosen; sections and brand notes are scoped; template notes per brand or type remain the
  place for instructions to the writer.

### Phase 2: the review page, suppliers, and safety (about two weeks)

Shipped 2026-11-20: **Ask about this batch** (`batch-chat.ts`, the panel above the review
grid): the batch goes to the model one product per line; a question comes back as the products
it is about, a request as steps in a closed set of shapes (retag, file as, set brand, set
status, rename, drop, find pages), each a sentence with Apply beside it and the products it
touches named. Apply goes through the same actions the grid uses and is logged as
`batch.asked`; the grid reads the change in without a reload. **Supplier recipes and trust**
(`recipes.ts`, kept under `supplier.recipes` by supplier id, the section at the foot of the
supplier tile on Teach Snaben): the shop's instructions for reading a supplier's documents go
to the reader ahead of every document from that supplier, marked as the shop's and with the
document itself never an instruction; fields to always check become a `SUPPLIER_CHECK` warning
on every product of that supplier; descriptions kept as written are not rewritten. "Try it on
the last document" reads the supplier's latest document again with and without the recipe,
writes nothing, and shows what changed. Each recipe is a belief under Suppliers.

Shipped 2026-11-20, second round: **staff notes** (`staff-note.ts`, two fields in the product
details on the review page; kept on the product and quoted after the copy at export and at
push, signed with the first name where one is given); **what blocks and what warns**
(`checks.ts`, `settings.checks`, the Before a push area on Teach Snaben): ten checks each set
to stop a push or only warn, with Snaben's defaults until the shop says otherwise, applied as
the flags' severity in `validate.ts` (a check made a warning can be pushed over; one made a
block cannot be dismissed), while a duplicate handle, duplicate options, a missing title and an
ambiguous match always block; **undo** (`rules-history.ts`, Undo a change on Teach Snaben):
the rules as they stood before each of the last ten changes are kept under `rules.history`
(every rule-changing action calls `snapshotRules` first), and Back to this restores one through
the same path a rules file loads by, keeping today's rules first so that too can be undone. The
rules file now carries the recipes and the checks.

Shipped 2026-11-20, third round, which closes the phase: **a new product's status**
(`listing.ts`, `settings.newProductStatus`, a belief under Before a push): a draft or live,
applied at build and sent on the push; **what the batch check may change** (`agent-scope.ts`,
`settings.agentMay`, a belief under Before a push with a tick per field): a field the shop
keeps for a person is skipped by the check with a reason and the check is told to ask instead;
**preview before commit** (`preview.ts`, Preview beside Accept in the chat and beside Yes on a
lesson): the change run over the latest batch's products without writing, saying how many it
touches and showing three before and after. Publishing on a date is not built: Shopify's
product-set input takes a status, not a date, and the scheduling route needs the third agent
prompt below answered first.

What was planned for this phase and is now done: Ask the batch, supplier recipes and trust,
staff notes, blocks versus warnings, default status, the batch check's scope, preview before
commit, undo.


### Phase 3: naming, filing and merchandising (about two weeks)

Shipped 2026-11-20: **titles by example** (`title-grammar.ts`, Add a rule under Titles): three
titles typed as the shop wants them are read for the conventions they share (brand in front,
year at the end, Men's or Women's first, the supplier's capitals) and said back as a sentence;
Keep writes the naming conventions, the example title and, where all are one type, that type's
title shape. **Shelves** (`shelves.ts`, kept under `shop.shelves`, the Your shelves and seasons
card): each tag or collection as the export has it, with what it is now called or merged into,
what it sits under (carried by every product on it, all the way up) and whether it is seasonal;
applied at build to every product's tags and collections. **Seasons** (`seasons.ts`, kept under
`shop.seasons`, the same card): the shop's season names and start days, with a tag pattern
({season} {year} or {yy}); the current season follows the calendar, wrapping into the previous
year's last season, and its tag goes on every product filed on a seasonal shelf. Each shows as
beliefs under Types, tags and categories, travels in the rules file, and is kept by undo.

Still to do in this phase:

- **Shop-specific shelves** no supplier knows (Rental fleet, Ex-demo, Staff favourites, Gift
  under $100, Last season) by price, age, tag or hand-pick.
- **Metafields the shop defines**: custom fields per type with a source each (supplier, page,
  rule, typed once), written to the export and the push.
- **Export shape**: extra CSV columns, the metafields the theme needs, per-channel variants.
- **The shop's words in the interface**: a dictionary for the app itself ("drops" for
  deliveries, "listing" for product).

### Phase 4: money, pictures, roles, and scoring (about two weeks)

- **Pricing**: rounding and ending by price band; landed-cost rules per supplier (freight and
  duty); compare-at policy per brand; bundle pricing for packages; the margin floor said in
  words.
- **Pictures**: background, padding and order by example; which angle leads; a house badge
  for sale and new; how many is enough per type.
- **Sold with**: the binding list generalised to any pairing (pedals, fins, footprints).
- **Who may do what**: owner approves pricing, staff build and tag.
- **Scoring on their own history**: a changed rule run against the shop's past batches with
  the simulator's scorer, and what it would have changed said in a sentence.
- **Reset per area** to Snaben's default.

### Phase 5: Snaben as an MCP server

The same tools the review chat uses, exposed over the Model Context Protocol with a per-shop
token, so a shop's own Claude or ChatGPT can drive Snaben; and Snaben consuming Shopify's own
MCP servers where they replace hand-written calls.

### Prompts for your agents

Each is self-contained; give it to an agent with web access and the repository.

1. **MCP server in Next 16.** "Snaben is a Next.js 16 App Router app (server actions, route
   handlers, Prisma; desktop copies run the same server in Electron on 127.0.0.1, the hosted
   copy on Vercel). Design an MCP server inside it: which transport the TypeScript MCP SDK
   offers for a stateless route handler (Streamable HTTP), how to authenticate a per-shop token
   on the hosted copy and a local-only check on the desktop, how Claude Desktop and ChatGPT
   connect to each, and the tool list for: list batches, describe a batch, list products with
   filters, retag, set status, drop a product, find a page, list beliefs, propose and accept a
   rule. Deliver a route file skeleton, the SDK version to pin, and the auth design, with the
   SDK's own docs cited."
2. **Shopify's MCP servers.** "List the MCP servers Shopify publishes (Dev MCP, Storefront MCP,
   any Admin or Catalog server), what each exposes, how a custom app authenticates to them,
   and which of Snaben's hand-written Admin GraphQL calls (productSet, productUpdate,
   fileCreate, inventory) they could replace. Say what cannot be replaced and why."
3. **Catalogue check writes with undo.** "For a Shopify Admin GraphQL integration that edits
   existing products (title, tags, type, SEO, body, media) a group at a time and must offer
   Undo for thirty days: which mutations to use (productUpdate vs productSet), how to read
   the before-state cheaply, rate limits at 2,000 products, and the metafield definitions API
   for shop-defined fields. Deliver mutation shapes and a before/after record design."
4. **Supplier recipes with evaluation.** "Design how a plain-English procedure per supplier
   ('the size is the last two characters of the SKU') is applied in a reader that uses both
   heuristics and a model, and how to score a recipe against that supplier's previous files
   before it takes effect (line counts, fields filled, variants, against the last confirmed
   build). Include the prompt shape and the guard against instructions found inside a supplier
   document being obeyed."
5. **OCR sidecar for the desktop app.** "Compare PaddleOCR, Tesseract and docTR for reading
   photographed invoices offline on Windows and macOS, bundled with an Electron app: accuracy on
   printed tables with handwriting, bundle size, start time, licence (must not be AGPL), and how
   to package a Python sidecar with electron-builder. Recommend one and give the packaging
   steps."
6. **Local embeddings for matching.** "For matching supplier product names to a shop's
   catalogue titles on the shop's own computer with no API cost: evaluate Transformers.js with a
   small sentence-embedding model plus sqlite-vec (desktop) and pgvector (hosted). Give model
   choice, size, speed on a laptop CPU for 5,000 titles, and a schema."
7. **Invoices by email.** "Design inbound email for supplier invoices: Postmark or Mailgun
   inbound webhooks versus the Gmail and Microsoft Graph APIs; a per-shop address; how the
   hosted app hands the attachment to a desktop copy that is offline; spam and spoofing
   defences. Recommend one path with costs."
8. **Xero and MYOB bills.** "For pushing a confirmed supplier invoice with matched cost prices
   as a bill: the Xero Bills (Invoices type ACCPAY) API and MYOB AccountRight equivalent, OAuth
   flows for a desktop app, attachment of the PDF, and idempotency. Deliver the request shapes."
9. **Vercel project failing every build.** "A Vercel project (Next.js 16) has failed every
   deployment within three seconds since 21 October, on every branch, while the same commits
   build locally. List the project-level causes that fail before the build starts (root
   directory, framework preset, Node version, environment variable or secret references,
   build command override, Git integration) and how to read the inspect log for each."
10. **Signing the installers.** "Give the steps and current costs to sign and notarise an
    electron-builder app for macOS (Apple Developer identity, notarytool in GitHub Actions)
    and to sign the Windows NSIS installer (OV/EV certificate or Azure Trusted Signing),
    including the GitHub Actions secrets needed and what electron-updater requires for a Mac
    copy to self-update."
11. **Desktop to cloud sync.** "Compare PowerSync and ElectricSQL for syncing a desktop SQLite
    database (Prisma schema, about 40 tables) to Postgres, for a shop using the app on two
    computers: conflict handling, schema migrations, offline writes, licence, cost. Recommend."
12. **Season vocabulary.** "Survey how Australian and New Zealand outdoor, snow, surf and bike
    retailers on Shopify tag and title seasons (model year, 'Winter 2026', SS/AW, Northern
    supplier years), and propose a per-shop season vocabulary with turnover dates that titles
    and tags can follow."

## Working on Snaben

Everything in `HANDOVER.md` under "Working on it" applies. In addition:

- **Shops Snaben has never seen, by the hundred.** `npm run eval:shops` makes up shops in five
  trades (bike, outdoor, snow, surf, general — `src/lib/catalog/sim/world.ts`, the snow one in
  `trades/snow/sim-world.ts`), each with brands, a range, an export of what it already lists, and
  a season of deliveries rendered the ways suppliers send them (`sim/documents.ts`: three flat
  CSV vocabularies, a barcode-led one, a size grid, a workbook under a letterhead with totals
  below, a sectioned order form, a price list with a few boxes filled in, a distributor's
  multi-brand invoice, and with `--ai` a printed page as text, as a PDF and as a photo). Every
  document comes with the truth it was rendered from, so the reading is scored exactly
  (`corpus.ts`) and so is the build (`sim/score-build.ts`: a product per model, its variants and
  options, a Type the shop has, priced at RRP and above cost, barcodes kept, a CSV and a push
  input Shopify would take). Scores are by trade and by layout; `--write-baseline` records them
  and `--baseline` fails when a trade gets worse; `--out <dir>` writes every shop's export and
  invoices so they can be loaded into the app by hand or by a script. The same seed is always the
  same shops. It found eight reader and build bugs on its first run (HANDOVER, 2026-10-28). It
  is a floor, not a ceiling: real suppliers' files are stranger than any of these.
- Alpsport's Rubin and Snaben share history up to the split. A fix to a supplier reader or to the
  document reading is worth carrying to both; a change to a convention is Snaben's alone.
- `npm run desktop:build` then `npm run desktop:check` runs the built server under plain Node
  against a throwaway data folder and hits three pages. Packaging runs the same check against
  the packaged copy (`desktop/after-pack.cjs`), because electron-builder leaves out the top-level
  `node_modules` of any folder it copies as an extra resource — the server is therefore copied
  from `.next` with a `standalone/**` pattern, not from `.next/standalone`. A build that ships
  without its `next` package fails there, not on a customer's machine (as v0.1.3 did).
- Leads from the landing page are kept in `AppSetting` under `floda.leads` until they become
  clients.
- Setup has a "Your suppliers" step (`SuppliersStep.tsx`): one example of each supplier's
  paperwork is read on the spot into a batch of its own (`createExampleBatchAction`), every
  column is shown against what it was taken for (`exampleStateAction` over `mappingState`), the
  person corrects anything in the wrong place, and "remember it" saves the layout as that
  supplier's `MappingTemplate` and builds the products so they can be looked over. A PDF or photo
  read by AI has no columns; its lines go to the review grid, where corrections count on the
  supplier's record. The step can be skipped and comes back on the Home checklist.
- The public site (`src/app/(marketing)/`): `Shell.tsx` is the frame every public page sits in
  (the bar with Product and Company menus, Pricing and Download, a mobile menu, a progress line,
  the footer); `Story.tsx` holds the scroll story on the landing page (a pinned panel that
  changes with the step in view) and the FAQ accordion. Pages: `/welcome` (landing), `/about`,
  `/faq`, `/privacy`, `/download` (the newest release's installers, asked of GitHub's API and
  remembered for ten minutes, with the releases page as the fallback). `src/proxy.ts` lists them
  as public. The landing page uses real screens (`public/shots/`, captured from a copy with a
  made-up supplier order read into it: "Northwind order 1182", seven products and twelve variants
  across apparel, footwear, bags and homewares, after a small made-up Shopify export taught the
  shop six product types; how to retake them is in HANDOVER.md under 2026-12-22) in the hero, the
  "What it does" tiles and the "The product" gallery (`Screens.tsx`); every header page has a
  menu. The public site calls Snaben a companion tool for Shopify stores and is written in plain
  words; its origin is told as a university side project since used in a retailer in Sydney, and
  no shop is named on it. The mark is a plain S on the blue tile (`Logo.tsx`, `icon.svg`, `favicon.ico`, `desktop/icon.png`, all the same drawing). The landing page moves: a looping clip behind the hero (`public/media/hero.mp4`), a journey line that draws itself as the page scrolls, a before-and-after slider and a typing demo (`welcome/Live.tsx`).
- A copy that checks a licence begins setup with its plan (`TrialStep.tsx`): the admin picks a
  plan and starts the 14-day trial from inside the app, or enters a key. The vendor answers
  `POST /api/licence/trial` by making the client and the key (one trial per email address) and
  the copy keeps the key at once (`beginTrial` in `licence-store.ts`). When a copy may not run
  (`licenceState` is `none` or `lapsed`: no key, the trial over, paused, ended, or the vendor
  unreachable for a month) `(app)/layout.tsx` shows `Paywall.tsx` instead of every page: what
  happened, the plans, a Subscribe button that writes to sales@snaben.com with the key, and a field
  for a new key. Nothing is charged by the app; a person turns the key back on. Staff see who to
  ask. The vendor's own deployment and development (no `FLODA_LICENCE_SERVER`) have no gate.
- Plans (`src/lib/catalog/plans.ts`), all billed and sized by the calendar month (`PERIOD`):
  the **Own key** plan is $29 a month, the software alone, with reading on the shop's own
  Anthropic key (`reading: "own-key"`: the relay refuses its clients, the copy never points its
  reader at the relay, so the key under Settings → Reading documents is the only way it reads).
  Starter $49 (no invoice count, one person, $25 of reading, described as "about 50 invoices of 5
  products" from `READING_CENTS_PER_PRODUCT`, a deliberately high 10c a product), Shop $109 (20
  invoices, about 1000 products, everyone, $60 of reading; `foundingPrice` $95 for the first ten
  shops, held twelve months, a Stripe promotion code), Pro $259 (no counts, $150 of reading).
  Prices are set to the margin rule: a month that spends its whole allowance still leaves thirty
  percent of the price after GST (one eleventh) and the card fee (1.75% + 30c): `worstCaseMargin`,
  `MARGIN_FLOOR`, held by a plans test (the founding price keeps a quarter). The ids used before (`founding`,
  `standard`, `trial`) mean the Shop plan and `unlimited` means Pro (`planOf`). The trial reads
  $10 (`TRIAL_CAP_CENTS`). A **top-up** (`TOP_UP`: $45 for $25 of reading) adds to the month's
  allowance and lapses with it; the limit message, the account page and the landing page offer
  it. The month is the UTC calendar month (`periodKey` "2026-12", `periodStart`, `periodEnd` in
  `ai-usage.ts`, kept in the `Client` columns `aiMonth` and `useMonth`; rows from the fortnights
  before carry keys like "F25" and count as an earlier period), so the copy and the vendor agree
  on where one ends. A copy reports its month's invoices and products at check-in (the
  `monthBatches` wire names are kept); the Clients page shows them against the plan, the copy's
  Settings and a banner say when a month has gone past it, and nothing stops: the reading
  allowance (set from the plan, editable per client, plus top-ups) is the only hard limit. The
  landing page sells a 14-day trial on any plan, and promises that a forward-deployed
  engineer sets every shop up on a call, on its own invoices. The sums on it come from the shop
  it was built in: a 50-product order is about 12 hours and $350 of staff time by hand, 2 hours
  and $60 through Snaben, checking included. The pricing section now carries a savings calculator
  (`Calculator.tsx`): hourly wage, products a month, hours per 100 products by hand and the
  shop's own checking time are sliders; Snaben's own time is about 15 minutes per 100
  products with a 5-minute floor and economies of scale (`15 × (n/100)^0.75`, never under 5); the plan is suggested from the volume and the month's saving is net of its price.
- Reading through Snaben (`src/app/api/ai/[...path]/route.ts`, `src/lib/catalog/ai-usage.ts`): a
  copy on a plan with no key of its own has its SDK pointed at the vendor's `/api/ai` with the
  licence key as bearer token (`anthropic.ts` `setRelay`, put in force by `shop-profile.ts` from
  the licence row). The vendor checks the key's standing and the month's allowance, forwards
  `v1/messages` (and `count_tokens`, nothing else) with its own `ANTHROPIC_API_KEY`, streams the
  answer back, and counts the tokens on the `Client` row (`aiMonth`, `aiInput`…, `aiCapCents`,
  default $60 a month; 0 is no limit). A paused or ended client, or a spent allowance, is refused
  with a `floda_error` whose sentence `api-errors.ts` shows as it is. A key the shop pastes in
  Settings, or one on the host, is used instead of the relay. The documents being read pass
  through floda.ai on their way to Anthropic and are not kept there. Two limits of the vendor's
  host: a request body over Vercel's limit (4.5 MB) cannot pass, and a reading longer than the
  route's `maxDuration` is cut off.
