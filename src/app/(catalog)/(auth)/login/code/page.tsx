import { redirect } from "next/navigation";
import { getCurrentUser, pendingUser } from "@/lib/catalog/auth";
import { CodeForm } from "./CodeForm";

export const dynamic = "force-dynamic";

/** The second step of signing in, for an account with a second factor: the code from the app. */
export default async function LoginCodePage() {
  if (await getCurrentUser()) redirect("/");
  const who = await pendingUser();
  if (!who) redirect("/login");
  return <CodeForm email={who.email} />;
}
