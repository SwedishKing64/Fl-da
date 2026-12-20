import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Site } from "../../Shell";
import { Reveal } from "../../welcome/Motion";
import { currentAccount } from "@/lib/catalog/account";
import { ForgotForm } from "../AccountForms";
import "../../welcome/welcome.css";
import "../account.css";

export const metadata: Metadata = { title: "Forgotten your Snaben password", description: "A reset link, emailed to you." };
export const dynamic = "force-dynamic";

export default async function ForgotPage() {
  if (await currentAccount()) redirect("/account");
  return (
    <Site>
      <section className="band page-head">
        <div className="wrap">
          <Reveal className="head"><span className="eyebrow">Your account</span><h1>Forgotten your password?</h1><p className="lede">Type the email your account was made with, and a reset link is sent to it. The link works for an hour.</p></Reveal>
        </div>
      </section>
      <section className="band grey">
        <div className="wrap acct-narrow">
          <Reveal><ForgotForm /></Reveal>
        </div>
      </section>
    </Site>
  );
}
