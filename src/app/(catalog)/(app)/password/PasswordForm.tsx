"use client";

import { useActionState } from "react";
import { changePasswordAction } from "@/app/(catalog)/actions";
import { Alert, Button, Field, INPUT } from "@/app/(catalog)/ui";
import { ActionForm } from "@/app/(catalog)/ActionForm";

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePasswordAction, null);
  return (
    <ActionForm action={action} state={state} resetOnSuccess className="grid max-w-md gap-3">
      <Field label="Current password"><input name="current" type="password" autoComplete="current-password" required className={INPUT} /></Field>
      <Field label="New password"><input name="next" type="password" autoComplete="new-password" minLength={8} required className={INPUT} /></Field>
      <Field label="New password again"><input name="again" type="password" autoComplete="new-password" minLength={8} required className={INPUT} /></Field>
      {state && (state.ok ? <Alert tone="success">{state.message}</Alert> : <Alert tone="danger">{state.error}</Alert>)}
      <div><Button type="submit" variant="primary" disabled={pending}>Change password</Button></div>
    </ActionForm>
  );
}
