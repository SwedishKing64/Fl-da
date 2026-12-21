# First-run test: a script for two outside testers

Two people who have never seen Snaben, one on a clean Windows machine and one on a clean Mac,
each installs it and gets one invoice to the point of products on screen, with a stopwatch
running. The point is the numbers and the places they hesitate, not whether they finish. Do not
help while it runs; write down where they stop and what they say.

## Before the tester arrives

- A machine with nothing of Snaben on it. On a Mac, check `~/Library/Application Support` has no
  Snaben folder; on Windows, `%APPDATA%`.
- The installer link for their machine from the latest release page
  (https://github.com/SwedishKing64/Fl-da/releases): the `.exe` for Windows, the `arm64.dmg` for a
  Mac with Apple silicon, the `x64.dmg` for an Intel Mac. Until the installers are signed, both
  systems warn on first open: note how long the tester takes to get past the warning, and whether
  they give up there.
- One supplier invoice they have never seen, as a PDF or a photo, and one as a spreadsheet. The
  made-up ones in `samples/corpus` do if nothing real is to hand (`snow-flat-invoice-pdf.pdf` and
  `snow-flat-invoice.csv` are a fair pair).
- A Shopify development store is not needed for this test. They stop at the products on screen.

## What they are asked to do, in their own words

Give them this and nothing else:

> Install Snaben from this link and open it. Set it up for a shop called "Test Shop" that sells
> whatever the invoice sells. Then put this invoice in and get to the list of products it builds.
> Say out loud whatever you are thinking. Stop when you can see the products, or when you are stuck
> and would normally give up.

## What to time and write down

| Moment | Write down |
| --- | --- |
| Download started → app open on screen | seconds, and anything the system warned about |
| App open → setup finished (the Done step) | seconds, and the number of times they went back a step |
| Setup finished → invoice dropped in | seconds |
| Invoice dropped in → products on screen | seconds, and whether they waited or wandered off |
| Every hesitation longer than ten seconds | the screen, what they were looking at, what they said |
| Every word they asked the meaning of | the word, the screen it was on |
| Where they stopped, if they stopped | the screen, and what they expected to happen next |

Setup is four steps on paper (account, store, shop, first invoice). The number that matters is
the total from download to products, and where in it the time went.

## Afterwards

Ask three questions and write down the answers as said:

1. What did Snaben do with your invoice? (Do they understand that nothing has touched a store?)
2. What would you do next? (Do they find "Send to my store" without being told?)
3. What was the most confusing moment?

Send the two sheets, the version number from the Help page, and any screenshots to
hello@floda.ai with the subject "First-run test". Each hesitation becomes a line in
`docs/HANDOVER.md` under the next pass; the two totals go in the pilot notes (`docs/PILOT.md`).
