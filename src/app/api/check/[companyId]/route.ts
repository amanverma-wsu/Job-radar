import { NextResponse } from "next/server";
import { checkCompany } from "@/lib/check";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface Ctx {
  params: { companyId: string };
}

export async function POST(_req: Request, { params }: Ctx) {
  try {
    const result = await checkCompany(params.companyId);
    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
