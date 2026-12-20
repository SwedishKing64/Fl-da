import { describe, expect, it } from "vitest";
import { backUrl, isState, openSealed, readTicket, relayReturn, sealForCopy, signTicket, TICKET_TTL_MS, type InstallTicket } from "./shopify-relay";

const ticket: InstallTicket = { client: "cl_1", shop: "fellside.myshopify.com", state: "a".repeat(32), back: "http://127.0.0.1:3141/api/shopify/callback", exp: 1_000_000 + TICKET_TTL_MS };

describe("install tickets", () => {
  it("come back whole when signed with the same secret and in time", () => {
    expect(readTicket(signTicket(ticket, "s1"), "s1", 1_000_000)).toEqual(ticket);
  });
  it("are refused with another secret, after they lapse, or when touched", () => {
    const signed = signTicket(ticket, "s1");
    expect(readTicket(signed, "s2", 1_000_000)).toBeNull();
    expect(readTicket(signed, "s1", ticket.exp)).toBeNull();
    const [body, sig] = signed.split(".");
    const other = Buffer.from(JSON.stringify({ ...ticket, back: "https://evil.example/api/shopify/callback" })).toString("base64url");
    expect(readTicket(`${other}.${sig}`, "s1", 1_000_000)).toBeNull();
    expect(readTicket(body, "s1", 1_000_000)).toBeNull();
    expect(readTicket("", "s1", 1_000_000)).toBeNull();
  });
});

describe("where a token may be sent back", () => {
  it("allows the copy's callback on this machine or on https, and nothing else", () => {
    expect(backUrl("http://127.0.0.1:3141/api/shopify/callback")).toBe("http://127.0.0.1:3141/api/shopify/callback");
    expect(backUrl("http://localhost:52000/api/shopify/callback")).toBe("http://localhost:52000/api/shopify/callback");
    expect(backUrl("https://shop-copy.vercel.app/api/shopify/callback")).toBe("https://shop-copy.vercel.app/api/shopify/callback");
    expect(backUrl("http://shop-copy.example/api/shopify/callback")).toBeNull();
    expect(backUrl("https://shop-copy.example/somewhere/else")).toBeNull();
    expect(backUrl("https://shop-copy.example/api/shopify/callback?x=1")).toBeNull();
    expect(backUrl("https://shop-copy.example/api/shopify/callback#frag")).toBeNull();
    expect(backUrl("javascript:alert(1)")).toBeNull();
    expect(backUrl("not a url")).toBeNull();
  });
  it("knows the copy's state when it sees it", () => {
    expect(isState("0123456789abcdef0123456789abcdef")).toBe(true);
    expect(isState("short")).toBe(false);
    expect(isState("0123456789ABCDEF0123456789abcdef")).toBe(false);
  });
});

describe("the seal", () => {
  const token = { accessToken: "shpat_x", scope: "read_products", expiresAt: 123, refreshToken: "r", refreshExpiresAt: 456 };
  it("opens only with the licence key it was sealed for, however the key is spelt", () => {
    const sealed = sealForCopy(token, "fl-aaaa-bbbb-cccc-dddd");
    expect(openSealed(sealed, "FL-AAAA-BBBB-CCCC-DDDD")).toEqual(token);
    expect(openSealed(sealed, "FL-AAAA-BBBB-CCCC-DDDE")).toBeNull();
    expect(/^[A-Za-z0-9_-]+$/.test(sealed)).toBe(true);
  });
  it("is refused once touched", () => {
    const sealed = sealForCopy(token, "FL-1");
    const bent = sealed.slice(0, -2) + (sealed.endsWith("AA") ? "BB" : "AA");
    expect(openSealed(bent, "FL-1")).toBeNull();
    expect(openSealed("", "FL-1")).toBeNull();
  });
});

describe("the way back", () => {
  it("carries the seal, the state and the store, on the copy's callback", () => {
    const u = new URL(relayReturn(ticket.back, { relayed: "abc" }, ticket.state, ticket.shop));
    expect(u.origin + u.pathname).toBe("http://127.0.0.1:3141/api/shopify/callback");
    expect(u.searchParams.get("relayed")).toBe("abc");
    expect(u.searchParams.get("state")).toBe(ticket.state);
    expect(u.searchParams.get("shop")).toBe(ticket.shop);
    expect(new URL(relayReturn(ticket.back, { failed: "declined" }, ticket.state, ticket.shop)).searchParams.get("relay-failed")).toBe("declined");
  });
});
