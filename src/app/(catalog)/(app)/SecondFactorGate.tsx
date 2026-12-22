import { Logo } from "@/app/Logo";
import { logoutAction } from "@/app/(catalog)/actions";
import { SecondFactorCard } from "./password/SecondFactorCard";

/**
 * What an admin on the vendor's own deployment sees, whatever page they asked for, until a second
 * factor is on: the setup, and nothing else. The shops' accounts behind it are nobody's to see on
 * a password alone.
 */
export function SecondFactorGate({ name, email }: { name: string; email: string }) {
  return (
    <main className="min-h-screen bg-[var(--canvas)]">
      <header className="aurora relative overflow-hidden pb-24 pt-14 text-center">
        <div className="rise relative z-10 flex flex-col items-center px-4">
          <Logo size={30} tone="light" />
          <p className="mt-3 text-[13px] font-medium tracking-wide text-white/70">One more lock on the door</p>
        </div>
      </header>
      <div className="rise rise-1 mx-auto -mt-12 w-full max-w-2xl px-4 pb-16">
        <div className="card p-6 md:p-8">
          <h1 className="text-[24px] font-bold tracking-[-0.02em]">Set up your second factor, {name}</h1>
          <p className="mt-2 text-[14.5px] text-[var(--ink-2)]">This is Snaben&rsquo;s own deployment, which holds every shop&rsquo;s account, so admins sign in with a code from their phone as well as a password. It takes a minute, once.</p>
          <div className="mt-5"><SecondFactorCard enabledAt={null} required /></div>
          <form action={logoutAction} className="mt-6 border-t border-[var(--line-soft)] pt-4 text-[13px] text-[var(--ink-soft)]">Signed in as {email}. <button className="underline" type="submit">Sign out</button></form>
        </div>
      </div>
    </main>
  );
}
