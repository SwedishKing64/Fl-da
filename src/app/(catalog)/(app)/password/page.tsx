import { requireUser } from "@/lib/catalog/auth";
import { Card, PageHeader } from "@/app/(catalog)/ui";
import { PasswordForm } from "./PasswordForm";

export const dynamic = "force-dynamic";

/** The signed-in person's own account: who they are here, and a new password. Staff and admins alike. */
export default async function AccountPage() {
  const me = await requireUser();
  return (
    <>
      <PageHeader title="Your password" subtitle={`${me.name} · ${me.email} · ${me.role === "ADMIN" ? "Admin" : "Staff"}`} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Change your password">
          <p className="mb-3 text-[13.5px] text-[var(--ink-soft)]">At least 8 characters. Anywhere else you are signed in is signed out when it changes.</p>
          <PasswordForm />
        </Card>
      </div>
    </>
  );
}
