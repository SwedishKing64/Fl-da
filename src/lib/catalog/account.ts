/**
 * A shop's account on the website: the vendor's side of signing up, signing in and staying
 * signed in.
 *
 * The account is the `Client` row itself, with a password on it. Making one starts the trial
 * and mints the licence key; the shop then signs in to its copy of Snaben with the same email
 * and password (`/api/licence/signin`), which hands the copy the key. The account page shows
 * the plan, the key, the fortnight's reading against its allowance, and the billing buttons.
 * Sessions live in `ClientSession`, named by an httpOnly cookie of their own, so a shop's
 * account and the vendor's own staff login never share a cookie.
 */

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "./db";
import { hashPassword, verifyPassword } from "./auth";
import { newLicenceKey } from "./licence";
import { planOf, TRIAL_DAYS, TRIAL_CAP_CENTS, type PlanId } from "./plans";
import { hashResetToken, looksLikeResetToken, newResetToken, RESET_TTL_MS, resetLink } from "./reset-token";
import { mailConfigured, sendMail } from "./mail";
import { SUPPORT_EMAIL } from "./support";
import { cancelSubscription, deleteCustomer, stripeConfigured } from "./stripe";
import { SUPPORT_KEY, type SupportBackupRow } from "./support-box";
import { findBlobToken } from "./blob-token";

export const ACCOUNT_COOKIE = "floda_account";
const SESSION_DAYS = 30;
const MIN_PASSWORD = 8;

export type Account = Awaited<ReturnType<typeof prisma.client.findUniqueOrThrow>>;

const cleanEmail = (email: string) => email.trim().toLowerCase().slice(0, 200);

/** The signed-in shop, or null. */
export async function currentAccount(): Promise<Account | null> {
  const id = (await cookies()).get(ACCOUNT_COOKIE)?.value;
  if (!id) return null;
  const session = await prisma.clientSession.findUnique({ where: { id }, include: { client: true } });
  if (!session || session.expiresAt.getTime() < Date.now()) return null;
  return session.client;
}

async function openSession(clientId: string): Promise<void> {
  const id = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await prisma.clientSession.create({ data: { id, clientId, expiresAt } });
  (await cookies()).set(ACCOUNT_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires: expiresAt });
}

export async function signOutAccount(): Promise<void> {
  const store = await cookies();
  const id = store.get(ACCOUNT_COOKIE)?.value;
  if (id) await prisma.clientSession.deleteMany({ where: { id } });
  store.delete(ACCOUNT_COOKIE);
}

export type AccountOutcome = { ok: true; client: Account } | { ok: false; why: string };

/**
 * Make the account, and with it the trial and the key. An email that already has a licence
 * but no password (a client made by hand, or from a lead) claims it by setting one; an email
 * with a password already is told to sign in.
 */
export async function signUpAccount(input: { shop: string; email: string; password: string; plan: string }): Promise<AccountOutcome> {
  const shop = input.shop.trim().slice(0, 120);
  const email = cleanEmail(input.email);
  if (!shop) return { ok: false, why: "The shop's name is needed." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, why: "That email address does not look right." };
  if (input.password.length < MIN_PASSWORD) return { ok: false, why: `The password needs at least ${MIN_PASSWORD} characters.` };
  const plan = planOf(input.plan);
  const had = await prisma.client.findFirst({ where: { email }, select: { id: true, passwordHash: true } });
  // An address Snaben already knows (an account, or a licence made by hand or from a lead) is
  // never handed to whoever types it: a password for it is set through a link sent to that
  // address, as a forgotten one is (2026-12-21).
  if (had) return { ok: false, why: had.passwordHash ? "That email address already has a Snaben account. Sign in instead." : "That email address already has a Snaben licence. Use \"Forgot your password?\" to choose a password for it, and the link goes to that address." };
  const client = await prisma.client.create({
    data: {
      name: shop,
      email,
      plan: plan.id,
      status: "TRIAL",
      expiresAt: new Date(Date.now() + TRIAL_DAYS * 86_400_000),
      licenceKey: newLicenceKey(),
      aiCapCents: Math.min(plan.readingCapCents, TRIAL_CAP_CENTS),
      passwordHash: hashPassword(input.password),
      notes: "Made an account on the website.",
    },
  });
  await openSession(client.id);
  return { ok: true, client };
}

/** Check an email and password against the accounts. The same answer whichever half is wrong. */
export async function checkAccount(email: string, password: string): Promise<Account | null> {
  // An address can sit on more than one row (a licence made by hand beside a sign-up): the one
  // whose password this is signs in, not whichever row the database handed over first.
  const clients = await prisma.client.findMany({ where: { email: cleanEmail(email) }, orderBy: { createdAt: "asc" } });
  return clients.find((c) => c.passwordHash && verifyPassword(password, c.passwordHash)) ?? null;
}

export async function signInAccount(email: string, password: string): Promise<AccountOutcome> {
  const client = await checkAccount(email, password);
  if (!client) return { ok: false, why: "That email and password do not match an account. If you have a licence but no password yet, use \"Forgot your password?\" with the same email." };
  await openSession(client.id);
  return { ok: true, client };
}

export async function changePlan(clientId: string, plan: PlanId): Promise<void> {
  await prisma.client.update({ where: { id: clientId }, data: { plan, aiCapCents: planOf(plan).readingCapCents } });
}

/**
 * A forgotten password: a one-hour link emailed to the account's address. The answer is the
 * same whether or not the address has an account, so nobody learns who is a customer from here;
 * only an address that is one gets the email. Where email is not set up on the deployment the
 * person is told to write to support instead.
 */
export async function beginPasswordReset(emailGiven: string, origin: string): Promise<{ ok: true } | { ok: false; why: string }> {
  const email = cleanEmail(emailGiven);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, why: "That email address does not look right." };
  // Decided before the address is looked up, so the answer says nothing about who has an account.
  if (!mailConfigured()) return { ok: false, why: `Password resets by email are not set up on this site yet. Write to ${SUPPORT_EMAIL} and a person will reset it for you.` };
  const client = await prisma.client.findFirst({ where: { email }, select: { id: true, name: true, passwordHash: true } });
  if (!client) return { ok: true };
  const token = newResetToken();
  await prisma.clientReset.create({ data: { clientId: client.id, tokenHash: hashResetToken(token), expiresAt: new Date(Date.now() + RESET_TTL_MS) } });
  const sent = await sendMail({
    to: email,
    subject: "Reset your Snaben password",
    text: `Somebody asked to reset the password for the Snaben account of ${client.name || email}.\n\nIf that was you, open this link within the hour and choose a new password:\n${resetLink(origin, token)}\n\nIf it was not you, nothing changes; you can ignore this email.\n\nSnaben`,
  });
  // The same answer whether or not the email went: a failure named only for a known address would
  // tell a stranger which addresses are customers. The failure is in the server log.
  if (!sent.sent) console.warn(`[account] reset email to ${email} not sent: ${sent.why}`);
  return { ok: true };
}

/** The link followed: the token checked, the password set, every other sign-in ended, this one started. */
export async function finishPasswordReset(token: string, password: string): Promise<AccountOutcome> {
  if (!looksLikeResetToken(token)) return { ok: false, why: "That reset link is not one Snaben sent. Ask for a new one." };
  if (password.length < MIN_PASSWORD) return { ok: false, why: `The password needs at least ${MIN_PASSWORD} characters.` };
  const reset = await prisma.clientReset.findUnique({ where: { tokenHash: hashResetToken(token) }, include: { client: true } });
  if (!reset || reset.usedAt || reset.expiresAt.getTime() < Date.now()) return { ok: false, why: "That reset link has been used or has lapsed. Ask for a new one." };
  const client = await prisma.client.update({ where: { id: reset.clientId }, data: { passwordHash: hashPassword(password) } });
  await prisma.clientReset.update({ where: { id: reset.id }, data: { usedAt: new Date() } });
  await prisma.clientSession.deleteMany({ where: { clientId: client.id } });
  await openSession(client.id);
  return { ok: true, client };
}

// ---------------------------------------------------------------------------------------------
// Closing the account
// ---------------------------------------------------------------------------------------------

export type CloseOutcome = { ok: true; until: Date | null } | { ok: false; why: string };

/**
 * The shop closes its account. Its subscription is cancelled at Stripe and its card forgotten
 * there; any backup it sent to support is deleted; its name, email, password and notes are
 * blanked and every website session ended. The licence key is left to run to the end of what
 * was paid for (or the trial), so the shop's copy keeps working until then and says the licence
 * has ended afterwards; from then on the row is a spent key and nothing else. The copy itself,
 * on the shop's own computer, is untouched: everything in it stays the shop's.
 *
 * Nothing is changed unless Stripe agrees to the cancellation, so a closed account is never one
 * that is still being charged.
 */
export async function closeAccount(client: Account, password: string): Promise<CloseOutcome> {
  if (!client.passwordHash || !verifyPassword(password, client.passwordHash)) return { ok: false, why: "That is not this account's password." };
  if (client.closedAt) return { ok: false, why: "This account is already closed." };

  let until: Date | null = client.expiresAt ? new Date(client.expiresAt) : null;
  if (client.stripeSubscriptionId) {
    if (!stripeConfigured()) return { ok: false, why: `Your subscription could not be cancelled from here because billing is not set up on this Snaben. Write to ${SUPPORT_EMAIL} and a person will close the account and stop the charges.` };
    try {
      const paidTo = await cancelSubscription(client.stripeSubscriptionId);
      if (paidTo) until = paidTo;
    } catch (err) {
      return { ok: false, why: `Stripe would not cancel the subscription (${err instanceof Error ? err.message : "no answer"}). Nothing was changed. Try again in a minute, or write to ${SUPPORT_EMAIL}.` };
    }
    if (client.stripeCustomerId) await deleteCustomer(client.stripeCustomerId);
  }
  const now = new Date();
  if (!until || until.getTime() <= now.getTime()) until = null;

  await removeSupportBackupsFor(client.licenceKey);
  await prisma.$transaction([
    prisma.clientSession.deleteMany({ where: { clientId: client.id } }),
    prisma.clientReset.deleteMany({ where: { clientId: client.id } }),
    prisma.client.update({
      where: { id: client.id },
      data: {
        name: "Closed account",
        contact: "",
        email: "",
        notes: "",
        passwordHash: "",
        stripeCustomerId: "",
        stripeSubscriptionId: "",
        billing: "closed",
        closedAt: now,
        ...(until ? { expiresAt: until } : { status: "ENDED", expiresAt: now }),
      },
    }),
  ]);
  (await cookies()).delete(ACCOUNT_COOKIE);
  return { ok: true, until };
}

/** The backups a shop sent to support, gone with the account: the rows and the files in the store. */
async function removeSupportBackupsFor(licenceKey: string): Promise<void> {
  const row = await prisma.appSetting.findUnique({ where: { key: SUPPORT_KEY } });
  if (!row) return;
  let rows: SupportBackupRow[] = [];
  try {
    const parsed: unknown = JSON.parse(row.value);
    rows = Array.isArray(parsed) ? (parsed as SupportBackupRow[]) : [];
  } catch {
    return;
  }
  const gone = rows.filter((r) => r.key === licenceKey);
  if (gone.length === 0) return;
  const blob = findBlobToken();
  if (blob) {
    const { del } = await import("@vercel/blob");
    for (const g of gone) {
      if (!g.pathname && !g.url) continue;
      await del(g.url || g.pathname, { token: blob.token }).catch((err) => console.warn("[support] a closed account's backup file was not removed:", err instanceof Error ? err.message : err));
    }
  }
  await prisma.appSetting.update({ where: { key: SUPPORT_KEY }, data: { value: JSON.stringify(rows.filter((r) => r.key !== licenceKey)) } });
}
