/**
 * Metering for reading through Snaben.
 *
 * A shop on a plan reads documents through the vendor's relay (`/api/ai`) rather than with a key
 * of its own. The relay forwards each call to the reading service with the vendor's key and
 * counts what the call used, so the Clients page can show what each shop's reading costs and so
 * a shop cannot run up more than its month's allowance. Pure; the route keeps the rows.
 */

export interface Usage {
  input: number;
  cacheWrite: number;
  cacheRead: number;
  output: number;
}

export const NO_USAGE: Usage = { input: 0, cacheWrite: 0, cacheRead: 0, output: 0 };

/** Cents per million tokens, at the Opus 5 rates the relay once billed everything on. Kept for rows metered before each call was priced. */
export const RATES: Usage = { input: 500, cacheWrite: 625, cacheRead: 50, output: 2500 };

/**
 * Cents per million tokens by model, as the reading service prices them: the standard card for
 * the Opus and Sonnet lines, the lighter model's small-prompt card (its prompts here are far
 * under the hundred thousand tokens where the other card starts), and the fast card for a read
 * at the service's fast speed. A model not named here is priced as Opus, the dearest, so a new
 * one can never be under-counted.
 */
const CARDS: Array<{ match: RegExp; rate: Usage }> = [
  { match: /^claude-opus-5-5/, rate: { input: 400, cacheWrite: 500, cacheRead: 20, output: 2000 } },
  { match: /^claude-opus-5/, rate: { input: 500, cacheWrite: 625, cacheRead: 50, output: 2500 } },
  { match: /^claude-sonnet-5/, rate: { input: 200, cacheWrite: 250, cacheRead: 20, output: 1000 } },
  { match: /^claude-haiku-5/, rate: { input: 10, cacheWrite: 12.5, cacheRead: 1, output: 50 } },
];
const FAST_RATE: Usage = { input: 800, cacheWrite: 1000, cacheRead: 40, output: 4000 };

/** The rate a call is priced at: by the model named in it, and the speed it asked for. */
export function rateFor(model: string, fast = false): Usage {
  if (fast) return FAST_RATE;
  return CARDS.find((c) => c.match.test(model.trim().toLowerCase()))?.rate ?? RATES;
}

/**
 * What the reading service charges for this much at the given rate, in cents, to a hundredth of a
 * cent. Not rounded here: a read on the lighter model costs well under a cent, and a month of
 * them rounded one by one to nothing would never count. Rounded once, where it is shown.
 */
export function costCents(u: Usage, rate: Usage = RATES): number {
  return Math.round((u.input * rate.input + u.cacheWrite * rate.cacheWrite + u.cacheRead * rate.cacheRead + u.output * rate.output) / 10_000) / 100;
}

/** The model and speed a request to the service asked for, read off its body. Empty when it is not a message. */
export function requestedModel(body: string): { model: string; fast: boolean } {
  try {
    const b = JSON.parse(body) as { model?: unknown; speed?: unknown };
    return { model: typeof b.model === "string" ? b.model : "", fast: b.speed === "fast" };
  } catch {
    return { model: "", fast: false };
  }
}

/** Whether a message body asks for a tool the reading service runs itself (type "web_search_…", "code_execution_…" and so on). */
export function usesServerTools(body: string): boolean {
  try {
    const parsed = JSON.parse(body) as { tools?: unknown };
    if (!Array.isArray(parsed.tools)) return false;
    return parsed.tools.some((t) => t && typeof t === "object" && typeof (t as { type?: unknown }).type === "string" && (t as { type: string }).type !== "custom");
  } catch {
    return false;
  }
}


export function addUsage(a: Usage, b: Usage): Usage {
  return { input: a.input + b.input, cacheWrite: a.cacheWrite + b.cacheWrite, cacheRead: a.cacheRead + b.cacheRead, output: a.output + b.output };
}

export function noUsage(u: Usage): boolean {
  return u.input === 0 && u.cacheWrite === 0 && u.cacheRead === 0 && u.output === 0;
}

const n = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : 0);

/** The `usage` object the reading service puts on a message, read leniently. */
export function usageOf(raw: unknown): Usage {
  if (!raw || typeof raw !== "object") return { ...NO_USAGE };
  const u = raw as Record<string, unknown>;
  return { input: n(u.input_tokens), cacheWrite: n(u.cache_creation_input_tokens), cacheRead: n(u.cache_read_input_tokens), output: n(u.output_tokens) };
}

/**
 * Reads a streamed answer as it passes through and keeps what it used. The service says the
 * input on `message_start` and the running output total on each `message_delta`.
 */
export class StreamMeter {
  usage: Usage = { ...NO_USAGE };
  private rest = "";

  feed(text: string): void {
    const lines = (this.rest + text).split("\n");
    this.rest = lines.pop() ?? "";
    for (const line of lines) this.line(line);
  }

  /** Whatever is left when the stream closes. */
  end(): Usage {
    if (this.rest) { this.line(this.rest); this.rest = ""; }
    return this.usage;
  }

  private line(line: string): void {
    if (!line.startsWith("data:")) return;
    let event: { type?: string; message?: { usage?: unknown }; usage?: unknown };
    try { event = JSON.parse(line.slice(5).trim()); } catch { return; }
    if (event.type === "message_start") {
      const u = usageOf(event.message?.usage);
      this.usage = { ...u, output: Math.max(this.usage.output, u.output) };
    } else if (event.type === "message_delta") {
      const u = usageOf(event.usage);
      this.usage = {
        input: u.input || this.usage.input,
        cacheWrite: u.cacheWrite || this.usage.cacheWrite,
        cacheRead: u.cacheRead || this.usage.cacheRead,
        output: Math.max(this.usage.output, u.output),
      };
    }
  }
}

/**
 * The billing period a moment falls in: the calendar month, counted in UTC so every copy and the
 * vendor agree on where one ends. Kept on the Client row (`aiMonth`, `useMonth`). Rows from the
 * two-week periods billed before this carry keys like "F25" and simply count as an earlier period.
 */
export function periodKey(now = new Date()): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}
/** When the current month began. */
export function periodStart(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}
/** When the current month ends and the allowance starts again. */
export function periodEnd(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
}
/** The old name. */
export const monthKey = periodKey;

/**
 * What a shop reads when its month's reading is spent. It names the limit, when it lifts and the
 * ways past it, never a key or a balance: the shop has no key in this, and the limit is the plan's.
 */
export function limitReachedMessage(now = new Date(), timeZone = SHOP_TIME_ZONE): string {
  const end = periodEnd(now);
  const day = end.toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long", timeZone });
  const time = end.toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit", timeZone }).replace(/\s+/g, " ").toLowerCase();
  return `You have reached this month's limit for reading documents through Snaben. It starts again on ${day} at ${time} (${timeZoneLabel(timeZone)}). To carry on before then, buy a top-up or move up a plan on your account page, or put a key of your own under Reading documents in Settings.`;
}

/**
 * The time zone a shop reads its dates in. The month turns at midnight UTC, which is late
 * morning on the Australian east coast; named here so the message says the same wherever the
 * server happens to run, rather than in the server's own zone.
 */
export const SHOP_TIME_ZONE = "Australia/Sydney";

/** "Sydney time", from an IANA zone name. */
function timeZoneLabel(timeZone: string): string {
  const city = timeZone.split("/").pop()?.replace(/_/g, " ") ?? timeZone;
  return `${city} time`;
}

/** What a Client row keeps about its reading. */
export interface MeteredClient {
  aiMonth: string;
  aiInput: number;
  aiCacheWrite: number;
  aiCacheRead: number;
  aiOutput: number;
  aiCalls: number;
  /** What the month's calls cost, each priced at its own model's rate as it was made, to a hundredth of a cent. */
  aiCents?: number;
  /** The month's allowance in cents; 0 means no limit. */
  aiCapCents: number;
  /** Top-ups bought this month, in cents: added to the allowance until the month turns. */
  aiTopUpCents?: number;
}

export interface Allowance {
  month: string;
  usage: Usage;
  calls: number;
  spentCents: number;
  /** The plan's allowance plus this month's top-ups; 0 is no limit. */
  capCents: number;
  /** What top-ups added to this month's allowance. */
  topUpCents: number;
  /** The month's allowance is used up, so the relay turns the next call away. */
  exhausted: boolean;
}

/** Where a client stands this month. A row from an earlier month counts as nothing spent, and its top-ups as lapsed. */
export function allowanceOf(c: MeteredClient, now = new Date()): Allowance {
  const month = periodKey(now);
  const current = c.aiMonth === month;
  const usage: Usage = current ? { input: c.aiInput, cacheWrite: c.aiCacheWrite, cacheRead: c.aiCacheRead, output: c.aiOutput } : { ...NO_USAGE };
  // Priced call by call where the relay has done that. A row metered only in tokens, from before
  // the relay priced each call, has calls but no cents: that one is priced at the old single
  // rate. A row the relay has priced is believed, down to nothing spent.
  const priced = (c.aiCents ?? 0) > 0 || c.aiCalls === 0;
  const spentCents = current ? (priced ? c.aiCents ?? 0 : costCents(usage)) : 0;
  const topUpCents = current ? Math.max(0, c.aiTopUpCents ?? 0) : 0;
  const capCents = c.aiCapCents > 0 ? c.aiCapCents + topUpCents : 0;
  return { month, usage, calls: current ? c.aiCalls : 0, spentCents, capCents, topUpCents, exhausted: capCents > 0 && spentCents >= capCents };
}

/** What a paid top-up changes on the row. */
export interface TopUpPatch {
  aiMonth?: string;
  aiInput?: number;
  aiCacheWrite?: number;
  aiCacheRead?: number;
  aiOutput?: number;
  aiCalls?: number;
  aiCents?: number;
  aiTopUpCents: number;
  lastTopUpEvent: string;
}

/**
 * The row changes a paid top-up makes: added to this month's top-ups, or, when the row's month is
 * an older one, a fresh month holding nothing but the top-up. The same Stripe event delivered
 * twice changes nothing the second time.
 */
export function topUpPatch(c: { aiMonth: string; aiTopUpCents?: number; lastTopUpEvent?: string }, cents: number, eventId: string, now = new Date()): TopUpPatch | null {
  if (eventId && c.lastTopUpEvent === eventId) return null;
  const month = periodKey(now);
  if (c.aiMonth === month) return { aiTopUpCents: Math.max(0, c.aiTopUpCents ?? 0) + cents, lastTopUpEvent: eventId };
  return { aiMonth: month, aiInput: 0, aiCacheWrite: 0, aiCacheRead: 0, aiOutput: 0, aiCalls: 0, aiCents: 0, aiTopUpCents: cents, lastTopUpEvent: eventId };
}

export function dollars(cents: number): string {
  return `$${(Math.round(cents) / 100).toFixed(2)}`;
}

/** One line for the Clients page: "$4.20 of $60 this month, 12 readings", with any top-up named. */
export function describeAllowance(a: Allowance): string {
  const cap = a.capCents > 0 ? ` of ${dollars(a.capCents)}` : "";
  const topUp = a.topUpCents > 0 ? ` (${dollars(a.topUpCents)} of it topped up)` : "";
  const calls = `${a.calls} reading${a.calls === 1 ? "" : "s"}`;
  return `${dollars(a.spentCents)}${cap}${topUp} this month, ${calls}${a.exhausted ? " · allowance used up" : ""}`;
}
