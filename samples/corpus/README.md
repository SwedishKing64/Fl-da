# Synthetic reading corpus

Made-up suppliers, products and prices in the layouts real suppliers use, each beside an answer
key (`<name>.key.json`) that says what every line should read as. `npm run eval:read` scores the
reader against them by trade and by kind of document; `--baseline baseline.json` fails when any
trade scores worse than the recorded baseline.

The real corpus (supplier invoices, which carry wholesale costs) is kept outside the repository
and pointed at with `CORPUS_DIR`. Nothing with a real cost goes in this folder.

Beside each CSV sit `<name>-pdf.pdf` and `<name>-photo.jpg`, the same invoice laid out as a printed
page and as a phone photo of it, with the key copied under `kind: pdf` / `kind: photo`
(`node scripts/corpus-render.cjs` remakes them; it needs Playwright on the machine). Those two
kinds are read by Claude, so they score only with `ANTHROPIC_API_KEY` set: the nightly "Reading
eval" workflow does that, and `baseline.json` gains a `kind:pdf` and `kind:photo` line the first
time it is run with `write_baseline` and the artifact is committed.
