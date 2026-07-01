import { NextResponse } from "next/server";
import { AtsType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { detectAts } from "@/lib/ats";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MIN_INTERVAL = Number(process.env.MIN_CHECK_INTERVAL_SECONDS ?? 60);
const MIN_FAV_INTERVAL = Number(process.env.MIN_FAVORITE_INTERVAL_SECONDS ?? 15);

export async function GET() {
  const companies = await prisma.company.findMany({
    orderBy: [{ isFavorite: "desc" }, { name: "asc" }],
    include: { _count: { select: { jobs: true } } },
  });
  return NextResponse.json(companies);
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }
  const {
    name,
    careersUrl,
    atsType: providedAts,
    atsIdentifier: providedId,
    checkIntervalSeconds,
    isFavorite,
    isEnabled,
  } = body as Record<string, unknown>;

  if (typeof name !== "string" || !name.trim()) {
    return NextResponse.json({ error: "name required" }, { status: 400 });
  }
  if (typeof careersUrl !== "string" || !careersUrl.trim()) {
    return NextResponse.json({ error: "careersUrl required" }, { status: 400 });
  }

  let atsType: AtsType;
  let atsIdentifier: string;
  if (providedAts && providedId) {
    atsType = providedAts as AtsType;
    atsIdentifier = String(providedId);
  } else {
    const detected = detectAts(careersUrl);
    if (!detected) {
      return NextResponse.json(
        { error: "Could not auto-detect ATS. Provide atsType and atsIdentifier explicitly." },
        { status: 400 },
      );
    }
    atsType = detected.atsType;
    atsIdentifier = detected.atsIdentifier;
  }

  const favorite = Boolean(isFavorite);
  const floor = favorite ? MIN_FAV_INTERVAL : MIN_INTERVAL;
  const interval = Math.max(
    floor,
    Number.isFinite(Number(checkIntervalSeconds)) ? Number(checkIntervalSeconds) : 600,
  );

  const company = await prisma.company.create({
    data: {
      name: name.trim(),
      careersUrl: careersUrl.trim(),
      atsType,
      atsIdentifier: atsIdentifier.trim(),
      checkIntervalSeconds: interval,
      isFavorite: favorite,
      isEnabled: isEnabled === undefined ? true : Boolean(isEnabled),
    },
  });

  return NextResponse.json(company, { status: 201 });
}
