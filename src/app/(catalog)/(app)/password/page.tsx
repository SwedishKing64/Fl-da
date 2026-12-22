import { requireUser, secondFactorRequired } from "@/lib/catalog/auth";
import { prisma } from "@/lib/catalog/db";
import { Card, PageHeader } from "@/app/(catalog)/ui";
import { PasswordForm } from "./PasswordForm";
import { SecondFactorCard } from "./SecondFactorCard";

export const dynamic = "force-dynamic";

/** The signed-in person's own account: who they are here, and a new password. Staff and admins alike. */
export default async function AccountPage() {
  const me = await requireUser();
  const { totpEnabledAt } = await prisma.user.findUniqueOrThrow({ where: { id: me.id }, select: { totpEnabledAt: true } });
  return (
    <>
      <PageHeader title="Your account" subtitle={`${me.name} · ${me.email} · ${me.role === "ADMIN" ? "Admin" : "Staff"}`} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Change your password">
          <p className="mb-3 text-[13.5px] text-[var(--ink-soft)]">At least 8 characters. Anywhere else you are signed in is signed out when it changes.</p>
          <PasswordForm />
        </Card>
        <Card title="Second factor">
          <SecondFactorCard enabledAt={totpEnabledAt?.toISOString() ?? null} required={secondFactorRequired(me)} />
        </Card>
      </div>
    </>
  );
}
