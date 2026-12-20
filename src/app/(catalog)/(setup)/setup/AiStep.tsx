"use client";

import { useActionState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveApiKeyAction, skipSetupStepAction } from "@/app/(catalog)/actions";
import { Alert, Button, Card, Field, INPUT } from "@/app/(catalog)/ui";
import type { KeySource } from "@/lib/catalog/anthropic";
import { ActionForm } from "@/app/(catalog)/ActionForm";

/**
 * The key that lets PDFs, photos and web pages be read. Spreadsheets work without it. The same
 * form sits on Settings; in setup it moves on once the key is kept.
 */
export function ApiKeyForm({ source, tail, next }: { source: KeySource; tail: string; next?: string }) {
  const [state, action, pending] = useActionState(saveApiKeyAction, null);
  const router = useRouter();
  useEffect(() => { if (next && state?.ok) router.push(next); }, [state, next, router]);

  if (source === "host") {
    return <Alert tone="success">Reading is switched on for this copy. Nothing to do here.</Alert>;
  }
  return (
    <ActionForm action={action} state={state} className="space-y-3">
      {source === "settings" && <Alert tone="success">Reading is on (key ending {tail}). Paste another to replace it.</Alert>}
      {source === "floda" && <Alert tone="success">Reading is included in your plan. Nothing to set up.</Alert>}
      <Field label="Reading key" hint="Write to us and we set it up, or paste a key from console.anthropic.com. Kept on this computer only.">
        <input name="key" type="password" className={INPUT} placeholder="sk-ant-…" autoComplete="off" />
      </Field>
      {state && (state.ok ? <Alert tone="success">{state.message}</Alert> : <Alert tone="danger">{state.error}</Alert>)}
      <Button type="submit" variant="primary" icon="🔑" disabled={pending}>{pending ? "Checking…" : next ? "Continue" : "Keep"}</Button>
    </ActionForm>
  );
}

export function AiStep({ source, tail }: { source: KeySource; tail: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const included = source === "host" || source === "floda";
  return (
    <Card title="Reading documents">
      <p className="mb-4 text-[14px] text-[var(--ink-soft)]">
        {included ? "Reading PDFs, photos and brand pages is included in your plan." : "Spreadsheets read on their own. PDFs, photos and brand pages need a reading key; you can add it later in Settings."}
      </p>
      <ApiKeyForm source={source} tail={tail} next="/setup?step=first" />
      <div className="mt-5 flex items-center justify-between border-t border-[var(--line-soft)] pt-4 text-[13px] text-[var(--ink-soft)]">
        <span />
        <Button size="sm" variant={included ? "primary" : "ghost"} disabled={pending} onClick={() => start(async () => { if (!included) await skipSetupStepAction("ai"); router.push("/setup?step=first"); })}>{included ? "Continue →" : "Skip for now"}</Button>
      </div>
    </Card>
  );
}
