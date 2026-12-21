import { describe, expect, it } from "vitest";
import { checkAddress, isPrivateAddress, safeFetch, BlockedAddress } from "./safe-fetch";

describe("addresses that are not the public internet", () => {
  it("knows the private, loopback, link-local and shared ranges", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "fe80::1", "fd00::1", "::ffff:10.0.0.1", "224.0.0.1"]) {
      expect(isPrivateAddress(ip), ip).toBe(true);
    }
    for (const ip of ["8.8.8.8", "1.1.1.1", "172.32.0.1", "100.128.0.1", "2606:4700::1111", "203.0.113.5"]) {
      expect(isPrivateAddress(ip), ip).toBe(false);
    }
  });

  it("refuses odd schemes, credentials, ports, local names and numeric private hosts before any lookup", () => {
    expect(checkAddress("ftp://brand.com/x")).toHaveProperty("error");
    expect(checkAddress("https://user:pw@brand.com/x")).toHaveProperty("error");
    expect(checkAddress("https://brand.com:8443/x")).toHaveProperty("error");
    expect(checkAddress("http://localhost/x")).toHaveProperty("error");
    expect(checkAddress("http://db.internal/x")).toHaveProperty("error");
    expect(checkAddress("http://169.254.169.254/latest/meta-data")).toHaveProperty("error");
    expect(checkAddress("http://[::1]/x")).toHaveProperty("error");
    expect(checkAddress("http://brand.com/x", { httpsOnly: true })).toHaveProperty("error");
    expect(checkAddress("https://www.brand.com/p/1")).toHaveProperty("url");
  });
});

describe("safeFetch", () => {
  it("follows a redirect by hand and stops at one that leaves the public internet", async () => {
    const seen: string[] = [];
    const fetcher = (async (url: string) => {
      seen.push(url);
      if (url.startsWith("https://brand.com/old")) return new Response(null, { status: 302, headers: { location: "http://10.0.0.5/secret" } });
      return new Response("fine");
    }) as unknown as typeof fetch;
    // brand.com resolves for real in CI; the redirect must be refused before any second fetch.
    await expect(safeFetch("https://brand.com/old", {}, fetcher)).rejects.toBeInstanceOf(BlockedAddress);
    expect(seen).toEqual(["https://brand.com/old"]);
  });

  it("cuts a body at the cap", async () => {
    const fetcher = (async () => new Response("x".repeat(100))) as unknown as typeof fetch;
    const r = await safeFetch("https://example.com/big", { maxBytes: 10 }, fetcher);
    expect(r.body.length).toBe(10);
    expect(r.truncated).toBe(true);
  });
});
