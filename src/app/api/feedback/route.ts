import { NextResponse, type NextRequest } from "next/server";
import { prisma, parseJson } from "@/lib/catalog/db";
import { vendorMode } from "@/lib/catalog/licence";
import { addressOf, LIMITS, tooMany, tooManyMessage } from "@/lib/catalog/throttle";
import { FEEDBACK_KEY, type FeedbackRow } from "@/lib/catalog/feedback-box";

export const runtime = "nodejs";

/**
 * What an installed copy of Snaben sends when someone presses Feedback. Answered only on the
 * vendor's own deployment, where it lands on the Clients page; everywhere else this route does
 * not exist.
 */
export async function POST(req: NextRequest) {
  if (!vendorMode()) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const many = await tooMany(`feedback-from:${addressOf(req.headers)}`, LIMITS.feedbackPerAddress.limit, LIMITS.feedbackPerAddress.windowMs);
  if (many.blocked) return NextResponse.json({ ok: false, error: tooManyMessage(many, "notes") }, { status: 429, headers: { "retry-after": String(many.retryAfterSec) } });
  const body = (await req.json().catch(() => null)) as Partial<FeedbackRow> | null;
  const message = String(body?.message ?? "").trim().slice(0, 4000);
  if (!message) return NextResponse.json({ ok: false, error: "Nothing to keep." }, { status: 400 });
  const row: FeedbackRow = {
    at: new Date().toISOString(),
    message,
    email: String(body?.email ?? "").trim().slice(0, 200),
    page: String(body?.page ?? "").slice(0, 200),
    shop: String(body?.shop ?? "").slice(0, 120),
    user: String(body?.user ?? "").slice(0, 120),
    version: String(body?.version ?? "").slice(0, 40),
    install: String(body?.install ?? "").slice(0, 80),
    key: String(body?.key ?? "").slice(0, 40),
    errors: Array.isArray(body?.errors)
      ? body.errors.slice(0, 20).map((e) => ({ at: String(e?.at ?? "").slice(0, 40), message: String(e?.message ?? "").slice(0, 300), ...(e?.path ? { path: String(e.path).slice(0, 200) } : {}), ...(e?.where ? { where: String(e.where).slice(0, 160) } : {}) }))
      : [],
  };
  const existing = await prisma.appSetting.findUnique({ where: { key: FEEDBACK_KEY } });
  const rows = parseJson<FeedbackRow[]>(existing?.value, []);
  rows.push(row);
  const value = JSON.stringify(rows.slice(-500));
  await prisma.appSetting.upsert({ where: { key: FEEDBACK_KEY }, create: { key: FEEDBACK_KEY, value }, update: { value } });
  return NextResponse.json({ ok: true });
}
