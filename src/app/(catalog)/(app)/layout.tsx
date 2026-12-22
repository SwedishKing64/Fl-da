import Link from "next/link";
import { after } from "next/server";
import { nightlyIfDue } from "@/lib/catalog/backup";
import { prisma } from "@/lib/catalog/db";
import { requireUser, secondFactorRequired } from "@/lib/catalog/auth";
import { isEphemeralDb } from "@/lib/catalog/db";
import { databaseGate } from "../DatabaseGate";
import { logoutAction } from "@/app/(catalog)/actions";
import { NavLinks } from "./NavLinks";
import { FeedbackButton } from "./FeedbackButton";
import { Paywall } from "./Paywall";
import { SecondFactorGate } from "./SecondFactorGate";
import { CommandPalette, type PaletteItem } from "@/app/(catalog)/CommandPalette";
import { Kbd, statusLabel } from "@/app/(catalog)/ui";
import { UpdateBanner } from "@/app/(catalog)/UpdateBanner";
import { Logo } from "@/app/Logo";
import { vendorMode } from "@/lib/catalog/licence";
import { openMode } from "@/lib/catalog/open";
import { currentLicence, monthUse, getServerOverride, readingUsage, servers } from "@/lib/catalog/licence-store";
import { AllowanceBar } from "@/app/(catalog)/AllowanceBar";
import { describePeriodUse, overPlan, planOf } from "@/lib/catalog/plans";
import "../catalog.css";
import { SUPPORT_EMAIL } from "@/lib/catalog/support";

export const dynamic = "force-dynamic";

const PAGES: PaletteItem[] = [
  { id: "p-dash", label: "Home", group: "Pages", href: "/" },
  { id: "p-batches", label: "New products", hint: "invoices in, listings out", group: "Pages", href: "/batches" },
  { id: "p-new", label: "Start a new import", hint: "an invoice or order", group: "Pages", href: "/batches/new" },
  { id: "p-bulk", label: "Prices and stock", hint: "sales, clearance, deliveries", group: "Pages", href: "/bulk" },
  { id: "p-tidy", label: "Tidy a document", hint: "a photo into a table", group: "Pages", href: "/tidy" },
  { id: "p-pricing", label: "Price calculator", group: "Pages", href: "/pricing" },
  { id: "p-history", label: "History", group: "Pages", href: "/history" },
  { id: "p-training", label: "Teach Snaben", hint: "your catalogue, website, suppliers and every rule", group: "Pages", href: "/training" },
  { id: "p-settings", label: "Settings", group: "Pages", href: "/settings" },
  { id: "p-account", label: "Your account and password", group: "Pages", href: "/password" },
  { id: "p-setup", label: "Setup", hint: "the shop, its catalogue, the key", group: "Pages", href: "/setup" },
];

export default async function CatalogLayout({ children }: { children: React.ReactNode }) {
  const gate = await databaseGate();
  if (gate) return gate;
  const user = await requireUser();
  const vendor = vendorMode();
  // The vendor's admins see every shop's account, so a password alone is not enough: one without
  // a second factor is taken to set it up before anything else. The page that does it is let through.
  if (secondFactorRequired(user)) {
    const { totpEnabledAt } = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { totpEnabledAt: true } });
    if (!totpEnabledAt) return <SecondFactorGate name={user.name.trim().split(/\s+/)[0] || user.name} email={user.email} />;
  }
  // A copy on a file is backed up once a night while it is open: after this page, if it is due.
  after(() => nightlyIfDue());
  const licence = await currentLicence();
  // A copy that may not run shows the paywall instead of the app, data untouched behind it.
  if (licence.kind === "none" || licence.kind === "lapsed") return <Paywall state={licence} isAdmin={user.role === "ADMIN"} name={user.name.trim().split(/\s+/)[0] || user.name} servers={await servers()} override={await getServerOverride()} />;
  // The plan, and how far through it the fortnight is, sits in the sidebar for everyone: a trial that
  // ends on Thursday or a fortnight past its plan should never be a surprise on the way to the paywall.
  const standing = licence.kind === "ok" ? await monthUse().then((use) => ({ plan: planOf(licence.licence.plan), use, trial: licence.licence.status === "TRIAL", daysLeft: licence.daysLeft, over: overPlan(planOf(licence.licence.plan), use) })).catch(() => null) : null;
  const reading = standing ? await readingUsage() : null;
  const pastPlan = standing && standing.over && user.role === "ADMIN" ? standing : null;
  const endingSoon = standing && standing.trial && standing.daysLeft !== null && standing.daysLeft <= 3;

  // The palette's contents come down with the page. There are never many batches, and matching
  // them in the browser means no request per keystroke and nothing to wait for.
  const recent = await prisma.importBatch.findMany({
    orderBy: { updatedAt: "desc" },
    take: 60,
    select: { id: true, name: true, status: true, supplier: { select: { name: true } } },
  });
  const items: PaletteItem[] = [
    ...PAGES,
    ...(vendor ? [{ id: "p-clients", label: "Clients", hint: "who runs Snaben, and their keys", group: "Pages", href: "/clients" }] : []),
    ...recent.map((b) => ({
      id: b.id,
      label: b.name,
      hint: [b.supplier?.name, statusLabel(b.status)].filter(Boolean).join(" · "),
      group: "Batches",
      href: `/batches/${b.id}`,
    })),
  ];

  return (
    <div className="flex min-h-screen bg-[var(--canvas)]">
      <aside className="night sidebar-pinned hidden w-64 shrink-0 flex-col md:flex">
        <Link href="/" className="block px-5 pb-4 pt-5">
          <Logo size={22} tone="light" />
          <div className="mt-2 text-[12px] text-white/60">Paperwork in, listings out</div>
        </Link>
        <NavLinks isAdmin={user.role === "ADMIN"} vendor={vendor} />
        <div className="mt-auto px-4 pb-4 text-xs">
          {standing && (
            <Link href="/settings" className={`mb-3 block rounded-[12px] px-3 py-2.5 ring-1 ring-inset transition hover:bg-white/10 ${endingSoon || standing.over ? "bg-[#fff7e6]/15 ring-[#f5c87a]/60" : "bg-white/[0.05] ring-white/10"}`} title="Your plan, on Settings">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[12.5px] font-semibold text-white">{standing.plan.name} plan{standing.trial ? " · trial" : ""}</span>
                {standing.daysLeft !== null && <span className={`text-[11px] ${endingSoon ? "font-semibold text-[#ffd591]" : "text-white/60"}`}>{standing.daysLeft} day{standing.daysLeft === 1 ? "" : "s"} left</span>}
              </div>
              <div className={`mt-0.5 text-[11px] ${standing.over ? "font-semibold text-[#ffd591]" : "text-white/55"}`}>{describePeriodUse(standing.plan, standing.use)}{standing.over ? " — past the plan" : ""}</div>
              {reading && <AllowanceBar spentCents={reading.spentCents} capCents={reading.capCents} resetsAt={reading.resetsAt} tone="dark" compact />}
            </Link>
          )}
          <div className="mb-3 flex items-center gap-1.5 px-1 text-[11px] text-white/55">
            <Kbd>⌘</Kbd><Kbd>K</Kbd> <span>to go anywhere</span>
          </div>
          <div className="flex items-center gap-3 rounded-[14px] bg-white/[0.07] p-3 ring-1 ring-inset ring-white/10">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[var(--sky)] to-[var(--meta)] text-[13px] font-bold text-white shadow-[0_6px_14px_-6px_rgba(0,0,0,0.6)]" aria-hidden>{user.name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()}</span>
            <Link href="/password" className="min-w-0 flex-1 rounded-[8px] transition hover:bg-white/10" title="Your account and password">
              <div className="truncate text-[13px] font-semibold text-white">{user.name}</div>
              <div className="text-white/55">{user.role === "ADMIN" ? "Admin" : "Staff"}</div>
            </Link>
            {!openMode() && (
              <form action={logoutAction}>
                <button className="rounded-[8px] px-2 py-1 text-[12px] font-medium text-white/75 transition hover:bg-white/10 hover:text-white">Sign out</button>
              </form>
            )}
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 md:px-9 md:py-8">
        <UpdateBanner />
        <div className="mb-4 flex items-center justify-between md:hidden">
          <Link href="/"><Logo size={18} /></Link>
          <NavLinks isAdmin={user.role === "ADMIN"} vendor={vendor} compact />
        </div>
        {endingSoon && standing && (
          <div className="mb-4 rounded-[12px] border border-[#f5c87a] bg-[#fff7e6] px-4 py-3 text-[13.5px] text-[#7a4b00]">
            <strong>Your free trial ends in {standing.daysLeft} day{standing.daysLeft === 1 ? "" : "s"}.</strong> Nothing is lost when it does: your batches, suppliers and what Snaben has learned stay on this machine, and a paid plan or a key from {SUPPORT_EMAIL} opens it again. <Link href="/settings" className="font-semibold underline">Your plan</Link>
          </div>
        )}
        {pastPlan && (
          <div className="mb-4 rounded-[12px] border border-[#f5c87a] bg-[#fff7e6] px-4 py-3 text-[13.5px] text-[#7a4b00]">
            <strong>This fortnight has gone past the {pastPlan.plan.name} plan</strong> ({describePeriodUse(pastPlan.plan, pastPlan.use)}). Nothing stops. Write to {SUPPORT_EMAIL} to move up a plan.
          </div>
        )}
        {isEphemeralDb() && (
          <div className="mb-4 rounded-[12px] border border-[#f3c3bd] bg-[var(--detractor-tint)] px-4 py-3 text-sm text-[#8f2318] shadow-[inset_4px_0_0_var(--detractor)]">
            <strong>No database connected.</strong> This deployment is running on a temporary database that resets whenever the server restarts, so invoices and accounts will disappear.
            {process.env.VERCEL ? " In Vercel: Storage → Create Database → Neon (Postgres), connect it to this project, then redeploy." : " Set DATABASE_URL and restart."}
          </div>
        )}
        <div className="rise">{children}</div>
      </main>
      <CommandPalette items={items} />
      <FeedbackButton />
    </div>
  );
}
