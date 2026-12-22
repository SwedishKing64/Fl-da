import type { Metadata } from "next";
import Link from "next/link";
import { Site } from "../../Shell";
import { Reveal } from "../../welcome/Motion";
import { SUPPORT_EMAIL, SUPPORT_MAILTO } from "@/lib/catalog/support";
import "../../welcome/welcome.css";

export const metadata: Metadata = { title: "Account closed", description: "Your Snaben account is closed." };

/** `2026-01-04` → "4 Jan 2026"; anything else → "". */
function dayFrom(until: string | undefined): string {
  if (!until || !/^\d{4}-\d{2}-\d{2}$/.test(until)) return "";
  const d = new Date(`${until}T12:00:00`);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
}

/** Where the shop lands after closing its account: what happened, and what is still theirs. */
export default async function AccountClosedPage({ searchParams }: { searchParams: Promise<{ until?: string }> }) {
  const { until } = await searchParams;
  const day = dayFrom(until);
  return (
    <Site>
      <section className="band page-head">
        <div className="wrap">
          <Reveal className="head">
            <span className="eyebrow">Closed</span>
            <h1>Your account is closed.</h1>
            <p className="lede">Your name, email, password and card are gone from Snaben, and nothing more will be charged. Thank you for using it.</p>
          </Reveal>
        </div>
      </section>
      <section className="band grey">
        <div className="wrap prose">
          <Reveal>
            <p>
              {day
                ? <>Your copy of Snaben keeps working until <b>{day}</b>, the end of what was paid for. After that it says the licence has ended.</>
                : <>Your copy of Snaben will say its licence has ended the next time it checks in.</>}
              {" "}Everything in it stays on your own computer: every invoice, every listing, everything you taught it. Settings → Backups there downloads all of it in one file, whenever you like.
            </p>
            <p>Changed your mind? Make a new account from the <Link href="/account/signup">sign-up page</Link> and sign in to your copy with it. Questions go to <a href={SUPPORT_MAILTO}>{SUPPORT_EMAIL}</a>.</p>
          </Reveal>
        </div>
      </section>
    </Site>
  );
}
