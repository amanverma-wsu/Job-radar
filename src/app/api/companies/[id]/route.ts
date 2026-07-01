import { NextResponse } from "next/server";
import { AtsType } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MIN_INTERVAL = Number(process.env.MIN_CHECK_INTERVAL_SECONDS ?? 60);
const MIN_FAV_INTERVAL = Number(process.env.MIN_FAVORITE_INTERVAL_SECONDS ?? 15);

interface Ctx {
  params: { id: string };
}

export async function PATCH(req: Request, { params }: Ctx) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "invalid body" }, { status: 400 });

  const existing = await prisma.company.findUnique({ where: { id: params.id } });
  if (!existing) return NextResponse.json({ error: "not found" }, { status: 404 });

  const patch: Record<string, unknown> = {};
  if (typeof body.name === "string") patch.name = body.name.trim();
  if (typeof body.careersUrl === "string") patch.careersUrl = body.careersUrl.trim();
  if (body.atsType) patch.atsType = body.atsType as AtsType;
  if (typeof body.atsIdentifier === "string") patch.atsIdentifier = body.atsIdentifier.trim();
  if (body.isEnabled !== undefined) patch.isEnabled = Boolean(body.isEnabled);
  if (body.isFavorite !== undefined) patch.isFavorite = Boolean(body.isFavorite);
  if (body.checkIntervalSeconds !== undefined) {
    const fav = patch.isFavorite ?? existing.isFavorite;
    const floor = fav ? MIN_FAV_INTERVAL : MIN_INTERVAL;
    patch.checkIntervalSeconds = Math.max(floor, Number(body.checkIntervalSeconds) || 600);
  }

  const updated = await prisma.company.update({ where: { id: params.id }, data: patch });
  return NextResponse.json(updated);
}

export async function DELETE(_req: Request, { params }: Ctx) {
  await prisma.company.delete({ where: { id: params.id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
