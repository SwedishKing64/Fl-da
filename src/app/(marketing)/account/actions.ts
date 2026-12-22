"use server";

import { addressOf, clearTries, LIMITS, tooMany, tooManyMessage } from "@/lib/catalog/throttle";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { beginPasswordReset, changePlan, closeAccount, currentAccount, finishPasswordReset, signInAccount, signOutAccount, signUpAccount } from "@/lib/catalog/account";
import { vendorMode } from "@/lib/catalog/licence";
import { isPlanId, planOf } from "@/lib/catalog/plans";
import { createCheckout, createPortal, createTopUpCheckout, stripeConfigured, topUpConfigured } from "@/lib/catalog/stripe";
import { SUPPORT_EMAIL } from "@/lib/catalog/support";
import { logAudit } from "@/lib/catalog/audit";

export type AccountResult = { ok: true; message?: string; url?: string } | { ok: false; error: string };

/** The website's own address, for Stripe to send the person back to. */
async function origin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? "https";
  return host ? `${proto}://${host}` : "https://fl-da.vercel.app";
}

export async function signUpAction(_prev: AccountResult | null, form: FormData): Promise<AccountResult> {
  if (!vendorMode()) return { ok: false, error: "Accounts are made on Snaben's own website." };
  const address = addressOf(await headers());
  const many = await tooMany(`account-signup-from:${address}`, LIMITS.signUpPerAddress.limit, LIMITS.signUpPerAddress.windowMs);
  if (many.blocked) return { ok: false, error: tooManyMessage(many, "new accounts") };
  const out = await signUpAccount({ shop: String(form.get("shop") ?? ""), email: String(form.get("email") ?? ""), password: String(form.get("password") ?? ""), plan: String(form.get("plan") ?? "shop") });
  if (!out.ok) return { ok: false, error: out.why };
  await logAudit("account.made", { details: { client: out.client.id, plan: out.client.plan } });
  redirect("/account?welcome=1");
}

export async function signInAction(_prev: AccountResult | null, form: FormData): Promise<AccountResult> {
  if (!vendorMode()) return { ok: false, error: "Accounts are on Snaben's own website." };
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const address = addressOf(await headers());
  const byAccount = await tooMany(`account-signin:${email}`, LIMITS.signInPerAccount.limit, LIMITS.signInPerAccount.windowMs);
  const byAddress = await tooMany(`account-signin-from:${address}`, LIMITS.signInPerAddress.limit, LIMITS.signInPerAddress.windowMs);
  if (byAccount.blocked || byAddress.blocked) return { ok: false, error: tooManyMessage(byAccount.blocked ? byAccount : byAddress, "sign-in tries") };
  const out = await signInAccount(email, String(form.get("password") ?? ""));
  if (!out.ok) return { ok: false, error: out.why };
  await clearTries(`account-signin:${email}`);
  redirect("/account");
}

export async function signOutAction(): Promise<void> {
  await signOutAccount();
  redirect("/account/login");
}

/** A Stripe checkout page for the signed-in shop on a plan. Same tab: this is the website. */
export async function accountCheckoutAction(plan: string): Promise<AccountResult> {
  const client = await currentAccount();
  if (!client) return { ok: false, error: "Sign in first." };
  if (!isPlanId(plan)) return { ok: false, error: "That is not a plan." };
  if (!stripeConfigured()) return { ok: false, error: `Paying online is not set up yet. Write to ${SUPPORT_EMAIL} and a person will sort the plan out.` };
  try {
    const url = await createCheckout(client, plan, await origin());
    await logAudit("account.checkout_opened", { details: { client: client.id, plan } });
    return { ok: true, url };
  } catch (err) {
    return { ok: false, error: `The payment page could not be made: ${err instanceof Error ? err.message : "no answer from Stripe"}.` };
  }
}

/** A Stripe payment page for a top-up: more reading for the rest of this month, paid once. */
export async function accountTopUpAction(): Promise<AccountResult> {
  const client = await currentAccount();
  if (!client) return { ok: false, error: "Sign in first." };
  if (planOf(client.plan).reading === "own-key") return { ok: false, error: "The Own key plan reads with your own key, so there is nothing to top up." };
  if (!topUpConfigured()) return { ok: false, error: `Top-ups are not set up online yet. Write to ${SUPPORT_EMAIL} and a person will add reading to this month.` };
  try {
    const url = await createTopUpCheckout(client, await origin());
    await logAudit("account.topup_opened", { details: { client: client.id } });
    return { ok: true, url };
  } catch (err) {
    return { ok: false, error: `The payment page could not be made: ${err instanceof Error ? err.message : "no answer from Stripe"}.` };
  }
}

/** Stripe's customer portal for the signed-in shop: card, plan, invoices, cancelling. */
export async function accountPortalAction(): Promise<AccountResult> {
  const client = await currentAccount();
  if (!client) return { ok: false, error: "Sign in first." };
  if (!client.stripeCustomerId || !stripeConfigured()) return { ok: false, error: `This account has not paid online yet, so there is no billing page for it. Write to ${SUPPORT_EMAIL} to change anything.` };
  try {
    return { ok: true, url: await createPortal(client.stripeCustomerId, await origin()) };
  } catch (err) {
    return { ok: false, error: `The billing page could not be opened: ${err instanceof Error ? err.message : "no answer from Stripe"}.` };
  }
}

/** On a trial, the plan can still be changed freely; once paid, the plan is changed on the billing page. */
export async function accountPlanAction(plan: string): Promise<AccountResult> {
  const client = await currentAccount();
  if (!client) return { ok: false, error: "Sign in first." };
  if (!isPlanId(plan)) return { ok: false, error: "That is not a plan." };
  if (client.stripeSubscriptionId) return { ok: false, error: "Your plan is paid through Stripe; change it on the billing page." };
  await changePlan(client.id, plan);
  await logAudit("account.plan", { details: { client: client.id, plan } });
  return { ok: true, message: "Plan changed. Your copy sees it the next time it checks its key." };
}

/** A forgotten password: the link is emailed; the answer never says whether the address has an account. */
export async function forgotPasswordAction(_prev: AccountResult | null, form: FormData): Promise<AccountResult> {
  if (!vendorMode()) return { ok: false, error: "Accounts live on Snaben's website." };
  const limited = await tooMany(`reset-from:${addressOf(await headers())}`, LIMITS.resetPerAddress.limit, LIMITS.resetPerAddress.windowMs);
  if (limited.blocked) return { ok: false, error: tooManyMessage(limited, "reset emails") };
  const out = await beginPasswordReset(String(form.get("email") ?? ""), await origin());
  if (!out.ok) return { ok: false, error: out.why };
  await logAudit("account.reset_asked", { details: { email: String(form.get("email") ?? "").trim().toLowerCase().slice(0, 200) } });
  return { ok: true, message: "If that address has a Snaben account, an email with a reset link is on its way. It works for an hour." };
}

/** The reset link followed: a new password, and the person signed in with it. */
export async function resetPasswordAction(_prev: AccountResult | null, form: FormData): Promise<AccountResult> {
  if (!vendorMode()) return { ok: false, error: "Accounts live on Snaben's website." };
  const password = String(form.get("password") ?? "");
  if (password !== String(form.get("again") ?? "")) return { ok: false, error: "The two passwords are not the same." };
  const limited = await tooMany(`reset-done-from:${addressOf(await headers())}`, LIMITS.signInPerAccount.limit, LIMITS.signInPerAccount.windowMs);
  if (limited.blocked) return { ok: false, error: tooManyMessage(limited, "tries") };
  const out = await finishPasswordReset(String(form.get("token") ?? ""), password);
  if (!out.ok) return { ok: false, error: out.why };
  await logAudit("account.reset_done", { details: { client: out.client.id } });
  redirect("/account");
}

/**
 * The shop closes its account: the subscription cancelled, its details erased, the key left to
 * run out. The password is asked for again, and tries are counted like sign-ins, so a browser
 * left signed in cannot close an account by itself.
 */
export async function closeAccountAction(_prev: AccountResult | null, form: FormData): Promise<AccountResult> {
  if (!vendorMode()) return { ok: false, error: "Accounts live on Snaben's website." };
  const client = await currentAccount();
  if (!client) return { ok: false, error: "Sign in first." };
  if (String(form.get("sure") ?? "") !== "yes") return { ok: false, error: "Tick the box to say you mean it." };
  const limited = await tooMany(`account-close:${client.id}`, LIMITS.signInPerAccount.limit, LIMITS.signInPerAccount.windowMs);
  if (limited.blocked) return { ok: false, error: tooManyMessage(limited, "tries") };
  const out = await closeAccount(client, String(form.get("password") ?? ""));
  if (!out.ok) return { ok: false, error: out.why };
  await logAudit("account.closed", { details: { client: client.id, until: out.until?.toISOString() ?? null } });
  redirect(`/account/closed${out.until ? `?until=${encodeURIComponent(out.until.toISOString().slice(0, 10))}` : ""}`);
}
