import { describe, expect, it } from "vitest";
import { mailRequest, mailSettings } from "./mail";

describe("the mail sender", () => {
  it("is set up only when both the key and the sender are", () => {
    expect(mailSettings({})).toBeNull();
    expect(mailSettings({ RESEND_API_KEY: "re_x" })).toBeNull();
    expect(mailSettings({ RESEND_API_KEY: "re_x", FLODA_MAIL_FROM: "Snaben <hello@snaben.example>" })).toEqual({ apiKey: "re_x", from: "Snaben <hello@snaben.example>" });
  });
  it("makes a plain-text request with the key in the header, never in the body", () => {
    const { url, init } = mailRequest({ to: "shop@example.com", subject: "Reset", text: "Here is the link." }, { apiKey: "re_x", from: "Snaben <hello@snaben.example>" });
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer re_x");
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body).toEqual({ from: "Snaben <hello@snaben.example>", to: ["shop@example.com"], subject: "Reset", text: "Here is the link." });
    expect(String(init.body)).not.toContain("re_x");
  });
});
