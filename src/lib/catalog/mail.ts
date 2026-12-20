/**
 * Email from the vendor: today only the password-reset link. Sent through Resend's HTTPS API
 * when RESEND_API_KEY and FLODA_MAIL_FROM are set on the deployment; otherwise nothing is sent
 * and the caller says so to the person, naming the support address instead. Plain text only.
 */

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

export interface MailSettings {
  apiKey: string;
  from: string;
}

/** The sender, from the environment; null when email is not set up. */
export function mailSettings(env: Record<string, string | undefined> = process.env): MailSettings | null {
  const apiKey = (env.RESEND_API_KEY ?? "").trim();
  const from = (env.FLODA_MAIL_FROM ?? "").trim();
  return apiKey && from ? { apiKey, from } : null;
}

export function mailConfigured(): boolean {
  return mailSettings() !== null;
}

/** The request as Resend takes it. Pure, so it can be looked at without sending. */
export function mailRequest(mail: Mail, settings: MailSettings): { url: string; init: RequestInit } {
  return {
    url: "https://api.resend.com/emails",
    init: {
      method: "POST",
      headers: { Authorization: `Bearer ${settings.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: settings.from, to: [mail.to], subject: mail.subject, text: mail.text }),
      signal: AbortSignal.timeout(15_000),
    },
  };
}

export type Sent = { sent: true } | { sent: false; why: string };

/** Send one email. Never throws: the answer says whether it went. */
export async function sendMail(mail: Mail, fetcher: typeof fetch = fetch): Promise<Sent> {
  const settings = mailSettings();
  if (!settings) return { sent: false, why: "Email is not set up on this deployment (RESEND_API_KEY, FLODA_MAIL_FROM)." };
  try {
    const { url, init } = mailRequest(mail, settings);
    const res = await fetcher(url, init);
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { message?: string };
      return { sent: false, why: body.message || `the mail service answered ${res.status}` };
    }
    return { sent: true };
  } catch (err) {
    return { sent: false, why: err instanceof Error ? err.message : String(err) };
  }
}
