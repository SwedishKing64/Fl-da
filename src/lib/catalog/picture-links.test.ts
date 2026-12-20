import { describe, expect, it } from "vitest";
import { cleanPictureUrl, colourOfVariant, looksLikePage, pictureRows, variantForColour } from "./picture-links";

const jacket = {
  option1Name: "Size", option2Name: "Colour", option3Name: null,
  variants: [
    { id: "v1", option1Value: "S", option2Value: "Black", option3Value: null },
    { id: "v2", option1Value: "M", option2Value: "Black", option3Value: null },
    { id: "v3", option1Value: "S", option2Value: "Moss", option3Value: null },
  ],
};

describe("a picture for one colour", () => {
  it("is tied to that colour's first variant, whatever the case it is written in", () => {
    expect(variantForColour(jacket, "black")).toBe("v1");
    expect(variantForColour(jacket, "Moss")).toBe("v3");
  });
  it("is for the whole product when no colour is named, or the colour is not one the product comes in", () => {
    expect(variantForColour(jacket, "")).toBeNull();
    expect(variantForColour(jacket, "Red")).toBeNull();
    expect(variantForColour({ option1Name: "Size", option2Name: null, option3Name: null, variants: [{ id: "v9", option1Value: "S", option2Value: null, option3Value: null }] }, "Black")).toBeNull();
  });
  it("reads back as the colour its variant is", () => {
    expect(colourOfVariant(jacket, "v2")).toBe("Black");
    expect(colourOfVariant(jacket, null)).toBe("");
    const rows = pictureRows(jacket, [{ id: "i1", url: "https://cdn.example.com/a.jpg", source: "MANUAL", validated: true, variantId: "v3" }, { id: "i2", url: "https://cdn.example.com/b.jpg", source: "SUPPLIER", validated: false, variantId: null }]);
    expect(rows.map((r) => r.colour)).toEqual(["Moss", ""]);
  });
});

describe("a picture's address", () => {
  it("keeps a CDN's query, drops the fragment and makes http https", () => {
    expect(cleanPictureUrl("http://cdn.shopify.com/s/files/1/x/front.jpg?v=1700&width=1200#main")).toEqual({ url: "https://cdn.shopify.com/s/files/1/x/front.jpg?v=1700&width=1200" });
    expect(cleanPictureUrl("brand.com/media/front.png")).toEqual({ url: "https://brand.com/media/front.png" });
  });
  it("refuses what Shopify could never fetch, and says why in the shop's words", () => {
    expect(cleanPictureUrl("")).toEqual({ error: "" });
    expect(cleanPictureUrl("data:image/png;base64,AAAA")).toMatchObject({ error: expect.stringContaining("the picture itself") });
    expect(cleanPictureUrl("C:\\Pictures\\front.jpg")).toMatchObject({ error: expect.stringContaining("file on a computer") });
    expect(cleanPictureUrl("ftp://brand.com/front.jpg")).toMatchObject({ error: expect.stringContaining("https") });
    expect(cleanPictureUrl("https://192.168.1.4/front.jpg")).toMatchObject({ error: expect.stringContaining("not a public website") });
    expect(cleanPictureUrl("https://localhost/front.jpg")).toMatchObject({ error: expect.stringContaining("not a public website") });
  });
  it("tells a page's address from a picture's", () => {
    expect(looksLikePage("https://brand.com/products/merino-crew")).toBe(true);
    expect(looksLikePage("https://brand.com/collections/jackets")).toBe(true);
    expect(looksLikePage("https://brand.com/cdn/shop/files/front.jpg?v=1")).toBe(false);
    expect(looksLikePage("https://brand.com/media/catalog/front")).toBe(false);
    expect(looksLikePage("https://images.brand.com/x/y.webp")).toBe(false);
  });
});
