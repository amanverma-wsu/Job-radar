import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const companyId = searchParams.get("companyId");
  const q = searchParams.get("q")?.trim() || "";
  const location = searchParams.get("location")?.trim() || "";
  const favoritesOnly = searchParams.get("favorites") === "1";
  const showInactive = searchParams.get("showInactive") === "1";
  const limit = Math.min(200, Math.max(1, Number(searchParams.get("limit")) || 100));

  const where: Record<string, unknown> = {};
  if (companyId) where.companyId = companyId;
  if (!showInactive) where.isActive = true;
  if (location) where.location = { contains: location, mode: "insensitive" };
  if (q) {
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { department: { contains: q, mode: "insensitive" } },
    ];
  }
  if (favoritesOnly) {
    where.company = { isFavorite: true };
  }

  const jobs = await prisma.job.findMany({
    where,
    orderBy: [{ firstSeenAt: "desc" }],
    take: limit,
    include: {
      company: {
        select: { id: true, name: true, isFavorite: true, atsType: true },
      },
    },
  });

  return NextResponse.json(jobs);
}
