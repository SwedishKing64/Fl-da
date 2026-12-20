import { describe, expect, it } from "vitest";
import { classOfBytes, mismatch } from "./sniff";

describe("what a file really is", () => {
  it("reads the first bytes", () => {
    expect(classOfBytes(Buffer.from("%PDF-1.7\n"))).toBe("pdf");
    expect(classOfBytes(Buffer.from([0x50, 0x4b, 0x03, 0x04, 0, 0]))).toBe("zip");
    expect(classOfBytes(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("image");
    expect(classOfBytes(Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from("ftypheic"), Buffer.alloc(8)]))).toBe("image");
    expect(classOfBytes(Buffer.from("Code,Qty,Cost\nA,1,2\n"))).toBe("text");
    expect(classOfBytes(Buffer.from([0x7f, 0x45, 0x4c, 0x46, 0, 0, 0, 0, 1, 2, 0, 0]))).toBe("unknown");
  });

  it("refuses a name that lies and lets honest or harmless mismatches through", () => {
    expect(mismatch("invoice.pdf", Buffer.from("<html>not a pdf</html>"))).toMatch(/not a PDF inside/);
    expect(mismatch("photo.jpg", Buffer.from("%PDF-1.4"))).toMatch(/not a picture/);
    expect(mismatch("invoice.pdf", Buffer.from("%PDF-1.4 ..."))).toBeNull();
    expect(mismatch("order.csv", Buffer.from([0x50, 0x4b, 0x03, 0x04]))).toBeNull();
    expect(mismatch("order.csv", Buffer.from("a,b\n1,2"))).toBeNull();
    expect(mismatch("whatever.bin", Buffer.from([1, 2, 3]))).toBeNull();
  });
});
