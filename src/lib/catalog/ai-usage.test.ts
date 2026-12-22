import { describe, expect, it } from "vitest";
import { allowanceOf, costCents, describeAllowance, limitReachedMessage, periodEnd, periodKey, periodStart, rateFor, requestedModel, StreamMeter, topUpPatch, usageOf, usesServerTools } from "./ai-usage";

describe("what a reading used", () => {
  it("reads the service's usage object and ignores what is not a count", () => {
    expect(usageOf({ input_tokens: 1200, output_tokens: 300.4, cache_read_input_tokens: -5, cache_creation_input_tokens: "x" })).toEqual({ input: 1200, cacheWrite: 0, cacheRead: 0, output: 300 });
    expect(usageOf(null)).toEqual({ input: 0, cacheWrite: 0, cacheRead: 0, output: 0 });
  });
  it("prices a reading at the Opus rates", () => {
    expect(costCents({ input: 1_000_000, cacheWrite: 0, cacheRead: 0, output: 0 })).toBe(500);
    expect(costCents({ input: 20_000, cacheWrite: 0, cacheRead: 0, output: 4_000 })).toBe(20);
    // A small read on the lighter model is a fraction of a cent, and counts as one.
    expect(costCents({ input: 3_000, cacheWrite: 0, cacheRead: 0, output: 500 }, rateFor("claude-haiku-5-5"))).toBeCloseTo(0.06, 2);
  });
  it("prices a call by the model it asked for, the dearest when the model is unknown", () => {
    const million = { input: 1_000_000, cacheWrite: 0, cacheRead: 0, output: 0 };
    expect(costCents(million, rateFor("claude-opus-5-5"))).toBe(400);
    expect(costCents(million, rateFor("claude-sonnet-5-5"))).toBe(200);
    expect(costCents(million, rateFor("claude-haiku-5-5"))).toBe(10);
    expect(costCents(million, rateFor("claude-opus-5-5", true))).toBe(800);
    expect(costCents(million, rateFor("something-new"))).toBe(500);
    expect(costCents({ input: 0, cacheWrite: 0, cacheRead: 1_000_000, output: 0 }, rateFor("claude-opus-5-5"))).toBe(20);
    expect(requestedModel(JSON.stringify({ model: "claude-haiku-5-5", speed: "fast" }))).toEqual({ model: "claude-haiku-5-5", fast: true });
    expect(requestedModel("not json")).toEqual({ model: "", fast: false });
  });
  it("meters a streamed answer from message_start and the last message_delta", () => {
    const m = new StreamMeter();
    m.feed('event: message_start\ndata: {"type":"message_start","message":{"usage":{"input_tokens":900,"cache_read_input_tokens":100,"output_tokens":1}}}\n\n');
    m.feed('event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"text":"hi"}}\n\nevent: message_delta\ndata: {"type":"message_delta","usage":{"output_tokens":40}}\n\n');
    m.feed('event: message_delta\ndata: {"type":"message_delta","usage":{"output_tokens":85}}');
    expect(m.end()).toEqual({ input: 900, cacheWrite: 0, cacheRead: 100, output: 85 });
  });
  it("survives a data line split across chunks", () => {
    const m = new StreamMeter();
    const line = 'data: {"type":"message_start","message":{"usage":{"input_tokens":50,"output_tokens":0}}}\n';
    m.feed(line.slice(0, 30));
    m.feed(line.slice(30));
    expect(m.end().input).toBe(50);
  });
});

describe("a client's month", () => {
  const row = { aiMonth: periodKey(), aiInput: 2_000_000, aiCacheWrite: 0, aiCacheRead: 0, aiOutput: 100_000, aiCalls: 12, aiCapCents: 6000 };
  it("adds up what was read this month against the allowance", () => {
    const a = allowanceOf(row);
    expect(a.spentCents).toBe(1250);
    expect(a.exhausted).toBe(false);
    expect(describeAllowance(a)).toBe("$12.50 of $60.00 this month, 12 readings");
  });
  it("prefers what each call was priced at over the tokens at one rate", () => {
    expect(allowanceOf({ ...row, aiCents: 300 }).spentCents).toBe(300);
    expect(allowanceOf({ ...row, aiCents: 0 }).spentCents).toBe(1250);
    expect(allowanceOf({ ...row, aiCents: 300, aiMonth: "2001-01" }).spentCents).toBe(0);
    // A month of small reads: each worth a fraction of a cent, all of them counted.
    expect(allowanceOf({ ...row, aiCents: 0.42 }).spentCents).toBeCloseTo(0.42);
    expect(describeAllowance(allowanceOf({ ...row, aiCents: 0.42 }))).toBe("$0.00 of $60.00 this month, 12 readings");
    expect(allowanceOf({ ...row, aiCalls: 0, aiInput: 0, aiOutput: 0, aiCents: 0 }).spentCents).toBe(0);
  });
  it("starts a new month from nothing", () => {
    const a = allowanceOf({ ...row, aiMonth: "2001-01" });
    expect(a.spentCents).toBe(0);
    expect(a.calls).toBe(0);
  });
  it("turns the next reading away once the allowance is spent, unless there is none", () => {
    expect(allowanceOf({ ...row, aiCapCents: 1000 }).exhausted).toBe(true);
    expect(allowanceOf({ ...row, aiCapCents: 0 }).exhausted).toBe(false);
    expect(describeAllowance(allowanceOf({ ...row, aiCapCents: 1000 }))).toContain("allowance used up");
  });
});

describe("a top-up", () => {
  const row = { aiMonth: periodKey(), aiInput: 0, aiCacheWrite: 0, aiCacheRead: 0, aiOutput: 0, aiCalls: 3, aiCents: 5900, aiCapCents: 6000 };
  it("adds to this month's allowance and lapses with the month", () => {
    expect(allowanceOf(row).exhausted).toBe(false);
    expect(allowanceOf({ ...row, aiCents: 6000 })).toMatchObject({ exhausted: true, capCents: 6000, topUpCents: 0 });
    const topped = allowanceOf({ ...row, aiCents: 6000, aiTopUpCents: 2500 });
    expect(topped).toMatchObject({ exhausted: false, capCents: 8500, topUpCents: 2500 });
    expect(describeAllowance(topped)).toBe("$60.00 of $85.00 ($25.00 of it topped up) this month, 3 readings");
    // Last month's top-up counts for nothing now.
    expect(allowanceOf({ ...row, aiMonth: "2020-01", aiTopUpCents: 2500 })).toMatchObject({ capCents: 6000, topUpCents: 0, spentCents: 0 });
    // No limit stays no limit.
    expect(allowanceOf({ ...row, aiCapCents: 0, aiTopUpCents: 2500 }).capCents).toBe(0);
  });
  it("is kept once per Stripe event, on this month's row or a fresh one", () => {
    expect(topUpPatch({ aiMonth: periodKey(), aiTopUpCents: 2500, lastTopUpEvent: "evt_1" }, 2500, "evt_2")).toEqual({ aiTopUpCents: 5000, lastTopUpEvent: "evt_2" });
    expect(topUpPatch({ aiMonth: periodKey(), aiTopUpCents: 2500, lastTopUpEvent: "evt_2" }, 2500, "evt_2")).toBeNull();
    expect(topUpPatch({ aiMonth: "2020-01", aiTopUpCents: 2500, lastTopUpEvent: "" }, 2500, "evt_3")).toMatchObject({ aiMonth: periodKey(), aiCalls: 0, aiCents: 0, aiTopUpCents: 2500, lastTopUpEvent: "evt_3" });
  });
});

describe("the billing month", () => {
  it("is the calendar month in UTC, the same on every copy", () => {
    expect(periodStart(new Date("2026-10-15T09:00:00Z")).toISOString()).toBe("2026-10-01T00:00:00.000Z");
    expect(periodKey(new Date("2026-10-15T09:00:00Z"))).toBe("2026-10");
    expect(periodKey(new Date("2026-10-15T09:00:00Z"))).toBe(periodKey(new Date("2026-10-31T23:59:59Z")));
    expect(periodKey(new Date("2026-11-01T00:00:00Z"))).not.toBe(periodKey(new Date("2026-10-31T23:59:59Z")));
    expect(periodEnd(new Date("2026-10-15T09:00:00Z")).toISOString()).toBe("2026-11-01T00:00:00.000Z");
    expect(periodEnd(new Date("2026-12-15T09:00:00Z")).toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });

  it("says the limit is reached and when it lifts, in the shop's own time, never a word about a key or a balance", () => {
    const said = limitReachedMessage(new Date("2026-10-15T09:00:00Z"));
    expect(said).toMatch(/^You have reached this month's limit/);
    expect(said).toContain("buy a top-up or move up a plan");
    // Midnight UTC on the first is late morning in Sydney, whatever zone the server runs in.
    expect(said).toContain("Sunday 1 November at 11:00 am (Sydney time)");
    expect(said).not.toMatch(/balance|credit|API key/i);
    // Another zone, the same moment: the date the shop sees is its own.
    expect(limitReachedMessage(new Date("2026-10-15T09:00:00Z"), "America/Los_Angeles")).toContain("Saturday 31 October at 5:00 pm (Los Angeles time)");
  });
});

describe("usesServerTools", () => {
  it("lets a plain message and a shop's own custom tools through", () => {
    expect(usesServerTools(JSON.stringify({ model: "x", messages: [] }))).toBe(false);
    expect(usesServerTools(JSON.stringify({ tools: [{ name: "lines", input_schema: {} }] }))).toBe(false);
    expect(usesServerTools(JSON.stringify({ tools: [{ type: "custom", name: "lines", input_schema: {} }] }))).toBe(false);
    expect(usesServerTools("not json")).toBe(false);
  });
  it("refuses a tool the reading service runs itself", () => {
    expect(usesServerTools(JSON.stringify({ tools: [{ type: "web_search_20260209", name: "web_search" }] }))).toBe(true);
    expect(usesServerTools(JSON.stringify({ tools: [{ type: "code_execution_20250825", name: "code_execution" }] }))).toBe(true);
  });
});
