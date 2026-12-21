/**
 * A made-up supplier's invoice, for a shop that wants to see Snaben work before it uploads
 * anything of its own. The supplier, the brands, the products and the prices are all invented;
 * nothing on it is a real wholesale cost. It is a CSV, so it is read without the model, and the
 * batch it goes into is a setup batch, so any reading the build does is marked as training
 * (counted, but let through once the fortnight's allowance is used up).
 */

export const SAMPLE_SUPPLIER = "Fellside Outdoor Supply";

export const SAMPLE_INVOICE = {
  filename: "Fellside-Outdoor-Supply-invoice-10482.csv",
  mimeType: "text/csv",
  text: [
    "Invoice,10482,,,,,,",
    `Supplier,${SAMPLE_SUPPLIER},,,,,,`,
    "Brand,Code,Description,Colour,Size,Qty,Unit cost,RRP",
    "Fellside,FS-RJ-01-NVY-S,Ridgeway Rain Jacket,Navy,S,2,78.00,179.95",
    "Fellside,FS-RJ-01-NVY-M,Ridgeway Rain Jacket,Navy,M,3,78.00,179.95",
    "Fellside,FS-RJ-01-NVY-L,Ridgeway Rain Jacket,Navy,L,2,78.00,179.95",
    "Fellside,FS-RJ-01-MOS-M,Ridgeway Rain Jacket,Moss,M,2,78.00,179.95",
    "Fellside,FS-RJ-01-MOS-L,Ridgeway Rain Jacket,Moss,L,1,78.00,179.95",
    "Fellside,FS-FL-02-CHA-M,Tarn Fleece Half-Zip,Charcoal,M,3,46.00,109.95",
    "Fellside,FS-FL-02-CHA-L,Tarn Fleece Half-Zip,Charcoal,L,3,46.00,109.95",
    "Fellside,FS-FL-02-CHA-XL,Tarn Fleece Half-Zip,Charcoal,XL,2,46.00,109.95",
    "Harbourline,HL-DP-22-TEA,Day Runner Pack 22L,Teal,,4,52.00,119.95",
    "Harbourline,HL-DP-22-BLK,Day Runner Pack 22L,Black,,4,52.00,119.95",
    "Harbourline,HL-TP-65-BLK,Atlas Trek Pack 65L,Black,,2,189.00,429.95",
    "Harbourline,HL-BT-075-STL,Insulated Bottle 750ml,Steel,,12,14.50,39.95",
    "Harbourline,HL-BT-075-TEA,Insulated Bottle 750ml,Teal,,12,14.50,39.95",
    ",,,,,,,",
    "Freight,,,,,,45.00,",
    "Subtotal,,,,,,2335.00,",
  ].join("\n") + "\n",
};

/** The product lines on the sample, for the page that describes what it will show. */
export const SAMPLE_LINES = SAMPLE_INVOICE.text.split("\n").filter((l) => /^(Fellside|Harbourline),/.test(l)).length;

/** The sample as bytes, ready to store as if it had been dropped in. */
export function sampleInvoiceBuffer(): Buffer {
  return Buffer.from(SAMPLE_INVOICE.text, "utf8");
}
