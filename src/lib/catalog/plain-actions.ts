/**
 * What happened, in a sentence. The audit log records actions as codes ("batch.pages_found") with
 * details beside them; a shop reads History and the activity on an invoice, so each code is said
 * in plain words here, with the one detail that helps where there is one (asked 2026-12-20).
 */
const SAID: Record<string, string> = {
  "batch.created": "Started",
  "batch.files_uploaded": "Files added",
  "file.read": "A file was read",
  "file.reread": "A file was read again",
  "file.totals_settled": "A file's totals were settled",
  "batch.mapped": "Columns matched up",
  "batch.built": "Products built",
  "batch.audited": "The build was checked",
  "batch.reviewed": "Products checked against how you list",
  "batch.pages_found": "Looked for the products' pages",
  "product.page_read": "A product's page was read",
  "batch.lookup": "Missing details looked up",
  "batch.rules_applied": "Your rules applied",
  "batch.seo": "Search text written",
  "batch.reconciled": "Checked against the store",
  "batch.exported": "File made for Shopify",
  "batch.pushed": "Sent to the store",
  "batch.autopushed": "Sent to the store",
  "batch.rolled_back": "Sending undone",
  "batch.deleted": "Deleted",
  "batch.settings": "Currency or freight changed",
  "batch.instruction": "A note about the invoice",
  "batch.instruction.cleared": "Notes cleared",
  "batch.asked": "A question asked",
  "batch.bulk_edit": "Several products changed at once",
  "product.edited": "A product changed",
  "product.checked": "A product checked",
  "product.match_decided": "Decided which listing a product is",
  "variant.edited": "A variant changed",
  "variant.deleted": "A variant removed",
  "feedback.sent": "A note sent about the result",
  "feedback.rule": "A rule made from a note",
  "shop.saved": "Shop details saved",
  "shop.kinds": "Product types changed",
  "shop.house": "How you list changed",
  "shop.learned": "Learned from your export",
  "shop.learned_more": "Learned more from an export",
  "shop.website": "Website read",
  "shop.website_forgotten": "Website forgotten",
  "shop.templates": "Templates changed",
  "shop.description_style": "Description style changed",
  "shop.apikey": "Reading key changed",
  "store.connected": "Store connected",
  "store.connected.relayed": "Store connected",
  "store.synced": "Store read",
  "shopify.synced": "Store read",
  "store.disconnected": "Store disconnected",
  "store.forgotten": "Store forgotten",
  "settings.updated": "Settings changed",
  "user.password_changed": "Password changed",
  "user.password_reset": "A staff password reset",
  "user.second_factor_on": "Second factor switched on",
  "user.second_factor_off": "Second factor switched off",
  "user.second_factor_reset": "A staff second factor reset",
  "support.backups_expired": "Old support backups deleted",
  "licence.entered": "Code entered",
  "licence.signed_in": "Signed in",
  "licence.server": "Licence server changed",
  "backup.made": "Backed up",
  "backup.restored": "A backup restored",
  "backup.sent_to_support": "A backup sent to support",
  "document.transcribed": "A document read into a table",
  "catalog.adjusted": "Prices or stock changed",
  "supplier.recipe": "A supplier's layout taught",
  "supplier.defaults": "A supplier's defaults changed",
  "template.toggled": "A template switched",
  "template.deleted": "A template removed",
  "rule.toggled": "A rule switched",
  "rule.deleted": "A rule removed",
  "rules.restored": "Rules restored",
  "rules.imported": "Rules loaded from a file",
  "pricing.toggled": "A pricing rule switched",
  "checks.changed": "Checks changed",
  "teach.accepted": "A lesson accepted",
  "voice.saved": "Your voice saved",
  "shelves.saved": "Shelves saved",
  "seasons.saved": "Seasons saved",
  "packages.binding_list": "The package list changed",
  "database.tables_created": "Database set up",
  "account.made": "Account made",
  "account.plan": "Plan chosen",
  "account.checkout_opened": "Payment page opened",
  "account.topup_opened": "Top-up page opened",
  "client.topped_up": "Reading topped up",
  "account.reset_asked": "Password reset asked for",
  "account.reset_done": "Password reset",
  "account.closed": "Account closed",
  "data.downloaded": "Everything downloaded",
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** A code nobody wrote a sentence for, read as words: "shops.rename" → "Shops: rename". */
function humanize(action: string): string {
  const [area, ...rest] = action.split(".");
  const what = rest.join(" ").replace(/_/g, " ");
  return what ? `${cap(area)}: ${what}` : cap(area);
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);

export function describeAction(action: string, details?: Record<string, unknown> | null): string {
  const d = details ?? {};
  switch (action) {
    case "batch.built": { const n = num(d.products); return n === null ? SAID[action] : `${n} product${n === 1 ? "" : "s"} built`; }
    case "batch.pages_found": { const found = num(d.found), tried = num(d.attempted); return found === null || tried === null ? SAID[action] : `Looked for ${tried} product${tried === 1 ? "'s" : "s'"} pages, found ${found}`; }
    case "file.read":
    case "file.reread": { const f = str(d.filename); return f ? `${f} was read${action === "file.reread" ? " again" : ""}` : SAID[action]; }
    case "batch.created": { const n = str(d.name); return d.sample ? "Started from the sample invoice" : n ? `Started: ${n}` : SAID[action]; }
    case "batch.exported": { const n = num(d.files); return n === null ? SAID[action] : `${n} file${n === 1 ? "" : "s"} made for Shopify`; }
    case "batch.pushed":
    case "batch.autopushed": { const c = num(d.created), u = num(d.updated); return c === null ? SAID[action] : `Sent to the store: ${c} new${u ? `, ${u} updated` : ""}`; }
    default:
      return SAID[action] ?? humanize(action);
  }
}
