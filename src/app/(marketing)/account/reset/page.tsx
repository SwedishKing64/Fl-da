import type { Metadata } from "next";
import Link from "next/link";
import { Site } from "../../Shell";
import { Reveal } from "../../welcome/Motion";
import { ResetForm } from "../AccountForms";
import { looksLikeResetToken } from "@/lib/catalog/reset-token";
import "../../welcome/welcome.css";
import "../account.css";

export const metadata: Metadata = { title: "Choose a new Snaben password", description: "From the link in your email." };
export const dynamic = "force-dynamic";

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const usable = looksLikeResetToken(token);
  return (
    <Site>
      <section className="band page-head">
        <div className="wrap">
          <Reveal className="head"><span className="eyebrow">Your account</span><h1>{usable ? "Choose a new password." : "That link is not one Snaben sent."}</h1><p className="lede">{usable ? "It becomes the password for your account here and for signing in to your copy of Snaben." : "Ask for a fresh reset link; each one works for an hour."}</p></Reveal>
        </div>
      </section>
      <section className="band grey">
        <div className="wrap acct-narrow">
          <Reveal>{usable ? <ResetForm token={token} /> : <p><Link href="/account/forgot" className="btn btn-meta">Ask for a new link</Link></p>}</Reveal>
        </div>
      </section>
    </Site>
  );
}
