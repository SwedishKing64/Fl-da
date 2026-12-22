"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { beginSecondFactorAction, confirmSecondFactorAction, disableSecondFactorAction, type ActionResult } from "@/app/(catalog)/actions";
import { Alert, Button, Field, INPUT } from "@/app/(catalog)/ui";

/**
 * A second factor from an authenticator app, switched on in three moves: press the button, scan
 * the code (or type the letters), type the six digits the app shows. Off again with a current code,
 * where that is allowed.
 */
export function SecondFactorCard({ enabledAt, required }: { enabledAt: string | null; required: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [setup, setSetup] = useState<{ qr: string; secret: string; uri: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  // After a success the page is re-read, so the card shows the new state from the server.
  const refreshed = (act: (prev: ActionResult | null, form: FormData) => Promise<ActionResult>) => async (prev: ActionResult | null, form: FormData) => {
    const r = await act(prev, form);
    if (r.ok) {
      setSetup(null);
      router.refresh();
    }
    return r;
  };
  const [confirmState, confirm, confirming] = useActionState(refreshed(confirmSecondFactorAction), null);
  const [offState, off, turningOff] = useActionState(refreshed(disableSecondFactorAction), null);

  if (enabledAt) {
    const since = new Date(enabledAt).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
    return (
      <div className="space-y-3 text-sm">
        <Alert tone="success">On since {since}. Signing in asks for the six digits from your authenticator app.</Alert>
        {required ? (
          <p className="text-[13px] text-[var(--ink-soft)]">Admins on Snaben&rsquo;s own deployment keep a second factor. Lost the phone? Another admin can reset it from Settings → Staff accounts.</p>
        ) : (
          <form action={off} className="grid max-w-xs gap-2">
            <Field label="To turn it off, a current code"><input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={7} required className={INPUT} /></Field>
            {offState && !offState.ok && <Alert tone="danger">{offState.error}</Alert>}
            <div><Button type="submit" variant="ghost" disabled={turningOff}>{turningOff ? "Turning off…" : "Turn it off"}</Button></div>
          </form>
        )}
      </div>
    );
  }

  if (!setup) {
    return (
      <div className="space-y-3 text-sm">
        <p className="text-[13.5px] text-[var(--ink-soft)]">
          {required ? "Snaben's own deployment sees every shop's account, so an admin's password alone is not enough. " : ""}
          With a second factor, signing in asks for six digits from an authenticator app on your phone (Google Authenticator, Microsoft Authenticator, Authy, 1Password and the like) as well as your password. Install one first.
        </p>
        {error && <Alert tone="danger">{error}</Alert>}
        <Button variant="primary" disabled={pending} onClick={() => start(async () => { setError(null); const r = await beginSecondFactorAction(); if (!r.ok) return setError(r.error); setSetup(r.data!); })}>{pending ? "Getting ready…" : "Set up a second factor"}</Button>
      </div>
    );
  }

  return (
    <div className="space-y-4 text-sm">
      <ol className="list-decimal space-y-3 pl-5 text-[13.5px]">
        <li>
          In the authenticator app, add an account and scan this:
          <div className="mt-2 block w-fit rounded-[12px] border border-[var(--line)] bg-white p-2" dangerouslySetInnerHTML={{ __html: setup.qr }} />
          <details className="mt-2">
            <summary className="cursor-pointer text-[13px] text-[var(--ink-soft)]">Cannot scan? Type the key instead</summary>
            <p className="mono mt-1 select-all text-[13px]">{setup.secret}</p>
            <p className="mt-1 text-[12.5px] text-[var(--ink-soft)]">Time-based, six digits. The app may call this a setup key.</p>
          </details>
        </li>
        <li>
          Type the six digits the app shows now:
          <form action={confirm} className="mt-2 flex max-w-xs items-end gap-2">
            <Field label="Code" className="flex-1"><input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={7} required autoFocus className={INPUT} /></Field>
            <Button type="submit" variant="primary" disabled={confirming}>{confirming ? "Checking…" : "Turn it on"}</Button>
          </form>
          {confirmState && !confirmState.ok && <Alert tone="danger" className="mt-2">{confirmState.error}</Alert>}
        </li>
      </ol>
      <p className="text-[12.5px] text-[var(--ink-soft)]">Nothing changes until the code matches. Anywhere else you are signed in is signed out when it does.</p>
      <Button variant="ghost" size="sm" onClick={() => setSetup(null)}>Cancel</Button>
    </div>
  );
}
