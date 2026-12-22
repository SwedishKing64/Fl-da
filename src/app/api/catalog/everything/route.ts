import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/catalog/auth";
import { buildEverything } from "@/lib/catalog/everything";
import { logAudit } from "@/lib/catalog/audit";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Everything the shop put into Snaben, as one zip. Admins only. */
export async function GET() {
  const user = await requireApiUser();
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Admins only" }, { status: 401 });
  const out = await buildEverything();
  await logAudit("data.downloaded", { userId: user.id, details: { files: out.files, bytes: out.zip.byteLength, missing: out.missing.length } });
  return new NextResponse(new Uint8Array(out.zip), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${out.filename}"`,
      "Content-Length": String(out.zip.byteLength),
      "Cache-Control": "private, no-store",
    },
  });
}
