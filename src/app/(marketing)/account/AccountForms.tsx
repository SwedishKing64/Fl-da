"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { accountCheckoutAction, accountPlanAction, accountPortalAction, accountTopUpAction, closeAccountAction, signInAction, signUpAction, type AccountResult, forgotPasswordAction, resetPasswordAction } from "./actions";
import { CURRENCY_NOTE, PLANS, TOP_UP, TRIAL_DAYS, describePlanSize, describeTopUp, per, type PlanId } from "@/lib/catalog/plans";

/** React clears a plain form once its action returns, wrong password and all; these keep what was typed. */
export function SignUpForm({ plan: initial }: { plan: PlanId }) {
  const [result, act, pending] = useActionState(signUpAction, null);
  const [plan, setPlan] = useState<PlanId>(initial);
  const [shop, setShop] = useState("");
  const [email, setEmail] = useState("");
  return (
    <form action={act}>
      <label>
        Shop name
        <input name="shop" required placeholder="Smith's Shoes, Newtown" value={shop} onChange={(e) => setShop(e.target.value)} />
      </label>
      <label>
        Email
        <input name="email" type="email" required autoComplete="email" placeholder="you@yourshop.com.au" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label>
        Password
        <input name="password" type="password" required minLength={8} autoComplete="new-password" placeholder="At least 8 characters" />
      </label>
      <label>
        Plan
        <select name="plan" value={plan} onChange={(e) => setPlan(e.target.value as PlanId)}>
          {PLANS.map((p) => <option key={p.id} value={p.id}>{p.name} · ${p.price} {per()}{p.foundingPrice ? `, founding price $${p.foundingPrice}` : ""}</option>)}
        </select>
      </label>
      <p className="soft" style={{ fontSize: 13, margin: 0 }}>{describePlanSize(PLANS.find((p) => p.id === plan)!)}. {TRIAL_DAYS} days free first, no card. {CURRENCY_NOTE} You sign in to Snaben with this email and password.</p>
      {result && !result.ok && <p className="err">{result.error}</p>}
      <button className="btn btn-meta" type="submit" disabled={pending}>{pending ? "Making your account…" : "Make the account and start the trial"}</button>
      <p className="soft" style={{ fontSize: 13 }}>Already have one? <Link href="/account/login">Sign in</Link>. By making an account you agree to the <Link href="/terms">terms</Link>.</p>
    </form>
  );
}

export function SignInForm() {
  const [result, act, pending] = useActionState(signInAction, null);
  const [email, setEmail] = useState("");
  return (
    <form action={act}>
      <label>
        Email
        <input name="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label>
        Password
        <input name="password" type="password" required autoComplete="current-password" />
      </label>
      {result && !result.ok && <p className="err">{result.error}</p>}
      <button className="btn btn-meta" type="submit" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
      <p className="soft" style={{ fontSize: 13 }}>No account yet? <Link href="/account/signup">Make one</Link>; it starts the {TRIAL_DAYS}-day trial. <Link href="/account/forgot">Forgotten your password?</Link></p>
    </form>
  );
}

/** A forgotten password: the address, and a link in the email. */
export function ForgotForm() {
  const [result, act, pending] = useActionState(forgotPasswordAction, null);
  return (
    <form action={act}>
      <label>
        Email
        <input name="email" type="email" required autoComplete="email" />
      </label>
      {result && !result.ok && <p className="err">{result.error}</p>}
      {result && result.ok ? <p className="soft">{result.message}</p> : <button className="btn btn-meta" type="submit" disabled={pending}>{pending ? "Sending…" : "Email me a reset link"}</button>}
      <p className="soft" style={{ fontSize: 13 }}>Remembered it? <Link href="/account/login">Sign in</Link>.</p>
    </form>
  );
}

/** The reset link followed: a new password, twice. */
export function ResetForm({ token }: { token: string }) {
  const [result, act, pending] = useActionState(resetPasswordAction, null);
  return (
    <form action={act}>
      <input type="hidden" name="token" value={token} />
      <label>
        New password
        <input name="password" type="password" required minLength={8} autoComplete="new-password" />
      </label>
      <label>
        The same again
        <input name="again" type="password" required minLength={8} autoComplete="new-password" />
      </label>
      {result && !result.ok && <p className="err">{result.error}</p>}
      <button className="btn btn-meta" type="submit" disabled={pending}>{pending ? "Saving…" : "Set the password and sign in"}</button>
      <p className="soft" style={{ fontSize: 13 }}>Your copy of Snaben signs in with this same password from now on.</p>
    </form>
  );
}

/** The plan and the money, on the account page. */
export function AccountBilling({ current, paid, trial }: { current: PlanId; paid: boolean; trial: boolean }) {
  const [note, setNote] = useState<AccountResult | null>(null);
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState("");
  const go = (what: "checkout" | "portal" | "plan", plan?: PlanId) =>
    start(async () => {
      setBusy(plan ?? what);
      setNote(null);
      const r = what === "checkout" ? await accountCheckoutAction(plan!) : what === "portal" ? await accountPortalAction() : await accountPlanAction(plan!);
      setBusy("");
      if (r.ok && r.url) { window.location.href = r.url; return; }
      setNote(r);
    });
  return (
    <div className="acct-billing">
      {paid ? (
        <>
          <button className="btn btn-ghost" type="button" disabled={pending} onClick={() => go("portal")}>{busy === "portal" ? "Opening…" : "Card, plan and invoices"}</button>
          <p className="soft" style={{ fontSize: 13 }}>Stripe&rsquo;s billing page: change the card or the plan, download invoices, or cancel. Your copy sees a change the next time it checks its key.</p>
        </>
      ) : (
        <>
          <p className="soft" style={{ fontSize: 13, margin: "0 0 10px" }}>{CURRENCY_NOTE}</p>
          <div className="acct-plans">
            {PLANS.map((p) => (
              <div key={p.id} className={`acct-plan${p.id === current ? " on" : ""}`}>
                <div className="acct-plan-head"><b>{p.name}</b><span>${p.price} <small>{per()}</small></span></div>
                <p>{describePlanSize(p)}. {p.people}.</p>
                <div className="acct-plan-actions">
                  <button className="btn btn-meta" type="button" disabled={pending} onClick={() => go("checkout", p.id)}>{busy === p.id ? "Opening…" : "Pay for this plan"}</button>
                  {trial && p.id !== current && <button className="btn btn-ghost" type="button" disabled={pending} onClick={() => go("plan", p.id)}>Switch the trial to it</button>}
                </div>
              </div>
            ))}
          </div>
          <p className="soft" style={{ fontSize: 13 }}>Paid on Stripe monthly, in advance. Cancel any time; the period paid for runs out before anything stops.</p>
        </>
      )}
      {note && <p className={note.ok ? "soft" : "err"}>{note.ok ? note.message : note.error}</p>}
    </div>
  );
}

/** More reading for the rest of this month, paid once on Stripe. Sits under the allowance bar. */
export function TopUpButton() {
  const [note, setNote] = useState<AccountResult | null>(null);
  const [pending, start] = useTransition();
  const go = () =>
    start(async () => {
      setNote(null);
      const r = await accountTopUpAction();
      if (r.ok && r.url) { window.location.href = r.url; return; }
      setNote(r);
    });
  return (
    <div style={{ marginTop: 12 }}>
      <button className="btn btn-meta" type="button" disabled={pending} onClick={go}>{pending ? "Opening…" : `Buy a $${TOP_UP.price} top-up`}</button>
      <p className="soft" style={{ fontSize: 13, marginTop: 8 }}>{describeTopUp()}. Paid once on Stripe; what is left of it lapses when the month turns.</p>
      {note && <p className={note.ok ? "soft" : "err"}>{note.ok ? note.message : note.error}</p>}
    </div>
  );
}

/**
 * Closing the account, behind a fold so it is never pressed by accident: the password again, a
 * box to tick, and the button. What happens is said in full above the fields.
 */
export function CloseAccountForm({ paid, until }: { paid: boolean; until: string }) {
  const [result, act, pending] = useActionState(closeAccountAction, null);
  const [open, setOpen] = useState(false);
  if (!open) return <button className="btn btn-ghost" type="button" onClick={() => setOpen(true)}>Close my account…</button>;
  return (
    <form action={act} className="acct-close">
      <p className="soft" style={{ fontSize: 13.5 }}>
        {paid ? "Your subscription is cancelled at once and nothing more is charged; Stripe forgets your card. " : ""}
        Your name, email and password are erased from Snaben&rsquo;s website, and any backup you sent to support is deleted.
        {until
          ? ` Your copy of Snaben keeps working until ${until}, the end of what ${paid ? "was paid for" : "the trial allows"}; after that it says the licence has ended.`
          : paid
            ? " Your copy of Snaben keeps working to the end of the period already paid for; after that it says the licence has ended."
            : " Your copy of Snaben will say its licence has ended the next time it checks in."}
        {" "}Everything in your copy stays on your own computer; Settings → Backups there downloads all of it. This cannot be undone.
      </p>
      <label>
        Your password, to be sure it is you
        <input name="password" type="password" required autoComplete="current-password" />
      </label>
      <label className="acct-check">
        <input name="sure" type="checkbox" value="yes" required /> I understand my account is erased and cannot be brought back.
      </label>
      {result && !result.ok && <p className="err">{result.error}</p>}
      <div className="acct-plan-actions">
        <button className="btn btn-grey" type="submit" disabled={pending}>{pending ? "Closing…" : "Close my account"}</button>
        <button className="btn btn-ghost" type="button" disabled={pending} onClick={() => setOpen(false)}>Keep it</button>
      </div>
    </form>
  );
}
