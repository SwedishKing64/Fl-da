"use client";

import { useActionState } from "react";
import { logoutAction, verifyLoginCodeAction } from "@/app/(catalog)/actions";
import { Alert, Button, Card, Field, INPUT } from "@/app/(catalog)/ui";
import { ActionForm } from "@/app/(catalog)/ActionForm";

export function CodeForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState(verifyLoginCodeAction, null);
  return (
    <Card>
      <ActionForm action={action} state={state} className="space-y-4">
        <p className="text-[13.5px] text-[var(--ink-soft)]">Signing in as {email}. Open your authenticator app and type the six digits it shows for Snaben.</p>
        <Field label="Code from the app"><input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={7} required autoFocus className={INPUT} /></Field>
        {state && !state.ok && <Alert tone="danger">{state.error}</Alert>}
        <Button type="submit" variant="primary" icon="🔑" className="w-full" disabled={pending}>{pending ? "Checking…" : "Sign in"}</Button>
      </ActionForm>
      <form action={logoutAction} className="mt-3 text-center text-[13px] text-[var(--ink-soft)]">Not you, or no phone to hand? <button className="underline" type="submit">Start again</button></form>
    </Card>
  );
}
