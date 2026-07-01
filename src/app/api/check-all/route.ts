import { NextResponse } from "next/server";
import { checkAllEnabled } from "@/lib/check";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST() {
  const results = await checkAllEnabled();
  return NextResponse.json({
    checked: results.length,
    newTotal: results.reduce((s, r) => s + r.newCount, 0),
    results: results.map((r) => ({
      companyId: r.companyId,
      total: r.total,
      newCount: r.newCount,
      ok: r.ok,
      error: r.error,
    })),
  });
}
