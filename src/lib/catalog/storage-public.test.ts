import { beforeEach, describe, expect, it, vi } from "vitest";

// The Blob SDK stood in for: a store made public in Vercel refuses a private save, as the real one does.
const stored = new Map<string, { data: Buffer; access: string }>();
vi.mock("@vercel/blob", () => ({
  put: async (pathname: string, data: Buffer, opts: { access: string }) => {
    if (opts.access === "private") throw new Error("Vercel Blob: Cannot use private access on a public store. The store is configured with public access.");
    stored.set(pathname, { data, access: opts.access });
    return { url: `https://store.public.blob.vercel-storage.com/${pathname}`, pathname };
  },
  del: async () => undefined,
}));

describe("files in a public Blob store", () => {
  beforeEach(() => { stored.clear(); process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test_token"; });

  it("keeps pictures at their public address but refuses to keep an invoice or an export there", async () => {
    const { saveFile, blobStoreAccess, PUBLIC_STORE_MESSAGE } = await import("./storage");
    const picture = await saveFile("images", "exos.jpg", Buffer.from("jpeg"));
    expect(picture).toMatch(/^https:\/\/store\.public\.blob\.vercel-storage\.com\/catalog\/images\//);
    await expect(saveFile("invoices", "Osprey FO Del.xlsx", Buffer.from("the invoice"))).rejects.toThrow(PUBLIC_STORE_MESSAGE);
    await expect(saveFile("exports", "products.csv", Buffer.from("Handle,Title"))).rejects.toThrow(PUBLIC_STORE_MESSAGE);
    // Nothing of the invoice reached the store, under any access.
    expect([...stored.keys()].some((k) => k.includes("invoices"))).toBe(false);
    expect(await blobStoreAccess()).toBe("public");
  });
});
