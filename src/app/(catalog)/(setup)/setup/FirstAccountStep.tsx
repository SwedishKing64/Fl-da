"use client";

import { useActionState, useState } from "react";
import { setupWithAccountAction } from "@/app/(catalog)/actions";
import { Alert, Button, Card, Field, INPUT } from "@/app/(catalog)/ui";
import { ActionForm } from "@/app/(catalog)/ActionForm";
import { LicenceServerForm } from "@/app/(catalog)/(app)/settings/LicenceServerForm";
import { TRIAL_DAYS } from "@/lib/catalog/plans";

/**
 * The first screen on a copy that checks a licence: one form that signs in with the account made
 * on Snaben's website and makes this copy's admin account from the same email and password. Two
 * steps used to ask for an account twice; this is the one time.
 */
export function FirstAccountStep({ site, servers, override }: { site: string; servers: string[]; override: string }) {
  const [state, action, pending] = useActionState(setupWithAccountAction, null);
  const [mode, setMode] = useState<"account" | "key">("account");
  const host = site.replace(/^https?:\/\//, "");
  return (
    <Card title="Your account">
      <p className="mb-4 text-[14px] text-[var(--ink-soft)]">
        Sign in with the account you made on Snaben&rsquo;s website. The same email and password become your sign-in on this computer, and this copy is licensed to your shop. No account yet? <a href={`${site}/account/signup`} target="_blank" rel="noreferrer" className="font-semibold text-[var(--meta)] underline">Make one at {host}/account/signup</a>: it starts the {TRIAL_DAYS}-day trial, no card, and takes a minute.
      </p>
      <div className="mb-4 flex gap-2 text-[13px]">
        <button type="button" onClick={() => setMode("account")} className={`rounded-full px-3 py-1.5 font-semibold ${mode === "account" ? "bg-[var(--meta)] text-white" : "bg-[var(--canvas)] text-[var(--ink-2)]"}`}>Sign in with my account</button>
        <button type="button" onClick={() => setMode("key")} className={`rounded-full px-3 py-1.5 font-semibold ${mode === "key" ? "bg-[var(--meta)] text-white" : "bg-[var(--canvas)] text-[var(--ink-2)]"}`}>I have a key</button>
      </div>
      <ActionForm action={action} state={state} className="space-y-4">
        <input type="hidden" name="mode" value={mode} />
        <Field label="Your name" hint="Shown on what you build."><input name="name" required className={INPUT} autoComplete="name" /></Field>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Email" hint={mode === "account" ? "The one your account was made with." : undefined}><input name="email" type="email" required className={INPUT} autoComplete="email" /></Field>
          <Field label="Password" hint={mode === "account" ? "Your account's password; it signs you in here too." : "At least 8 characters, for signing in on this computer."}><input name="password" type="password" minLength={8} required className={INPUT} autoComplete={mode === "account" ? "current-password" : "new-password"} /></Field>
        </div>
        {mode === "key" && (
          <Field label="Licence key" hint="On your account page on the website."><input name="licence" className={INPUT} placeholder="FL-XXXX-XXXX-XXXX-XXXX" autoComplete="off" /></Field>
        )}
        {state && !state.ok && <Alert tone="danger">{state.error}</Alert>}
        {state && !state.ok && /could not be reached/.test(state.error) && <LicenceServerForm servers={servers} override={override} />}
        <Button type="submit" variant="primary" icon="👤" className="w-full" disabled={pending}>{pending ? (mode === "account" ? "Signing in…" : "Checking the key…") : "Sign in and continue"}</Button>
      </ActionForm>
      <p className="mt-4 text-[13px] text-[var(--ink-soft)]"><strong className="text-[var(--ink)]">What comes next:</strong> your Shopify store (one click, with a step-by-step guide beside it), a few words about your shop, and a first invoice read together. About ten minutes, and each step can be left for later.</p>
    </Card>
  );
}
