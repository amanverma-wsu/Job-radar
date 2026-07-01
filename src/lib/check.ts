import { prisma } from "./prisma";
import { fetchByAts } from "./ats";
import { emitCheck, emitNewJob } from "./events";
import { notifyDiscord } from "./notifications";
import type { Company, Job } from "@prisma/client";

export interface CheckResult {
  companyId: string;
  total: number;
  newCount: number;
  newJobs: Job[];
  deactivated: number;
  ok: boolean;
  error?: string;
}

// Fetch, diff, and persist jobs for a single company. Called by both the
// API (manual "Check now") and the background worker.
export async function checkCompany(companyId: string): Promise<CheckResult> {
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) {
    throw new Error(`Company ${companyId} not found`);
  }
  const now = new Date();
  try {
    const fetched = await fetchByAts(company);
    const newJobs: Job[] = [];

    // Upsert every fetched posting; collect the ones we hadn't seen before.
    for (const j of fetched) {
      if (!j.applyUrl) continue; // skip malformed rows

      const existing = await prisma.job.findUnique({
        where: { companyId_sourceJobId: { companyId, sourceJobId: j.sourceJobId } },
      });

      if (existing) {
        // Refresh lastSeen + reactivate if it had gone stale.
        await prisma.job.update({
          where: { id: existing.id },
          data: {
            lastSeenAt: now,
            isActive: true,
            title: j.title,
            location: j.location,
            department: j.department,
            applyUrl: j.applyUrl,
            postedAt: j.postedAt ?? existing.postedAt,
            contentHash: j.contentHash,
          },
        });
      } else {
        const created = await prisma.job.create({
          data: {
            companyId,
            sourceJobId: j.sourceJobId,
            title: j.title,
            location: j.location,
            department: j.department,
            applyUrl: j.applyUrl,
            postedAt: j.postedAt,
            contentHash: j.contentHash,
            firstSeenAt: now,
            lastSeenAt: now,
            isActive: true,
          },
        });
        newJobs.push(created);
      }
    }

    // Anything we previously tracked but didn't see this poll is inactive now.
    const seenIds = fetched.map((f) => f.sourceJobId);
    const deactivated = await prisma.job.updateMany({
      where: {
        companyId,
        isActive: true,
        NOT: { sourceJobId: { in: seenIds.length ? seenIds : ["__none__"] } },
      },
      data: { isActive: false },
    });

    await prisma.company.update({
      where: { id: companyId },
      data: { lastCheckedAt: now },
    });

    // Fan-out: SSE for the dashboard, Discord if configured.
    for (const job of newJobs) {
      emitNewJob({
        id: job.id,
        companyId: company.id,
        companyName: company.name,
        title: job.title,
        location: job.location,
        department: job.department,
        applyUrl: job.applyUrl,
        postedAt: job.postedAt ? job.postedAt.toISOString() : null,
        firstSeenAt: job.firstSeenAt.toISOString(),
        isFavorite: company.isFavorite,
      });
      // fire-and-forget: don't block the check on Discord latency.
      void notifyDiscord(job, company);
    }

    emitCheck({
      companyId,
      companyName: company.name,
      total: fetched.length,
      newCount: newJobs.length,
      ok: true,
      finishedAt: now.toISOString(),
    });

    return {
      companyId,
      total: fetched.length,
      newCount: newJobs.length,
      newJobs,
      deactivated: deactivated.count,
      ok: true,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    // Still bump lastCheckedAt so we back off and don't hammer a broken source.
    await prisma.company.update({
      where: { id: companyId },
      data: { lastCheckedAt: now },
    });
    emitCheck({
      companyId,
      companyName: company.name,
      total: 0,
      newCount: 0,
      ok: false,
      error: msg,
      finishedAt: now.toISOString(),
    });
    console.error(`[check] ${company.name}: ${msg}`);
    return { companyId, total: 0, newCount: 0, newJobs: [], deactivated: 0, ok: false, error: msg };
  }
}

// Convenience wrapper for API `check-all`. Runs sequentially to be gentle.
export async function checkAllEnabled(): Promise<CheckResult[]> {
  const enabled = await prisma.company.findMany({ where: { isEnabled: true } });
  const out: CheckResult[] = [];
  for (const c of enabled) {
    out.push(await checkCompany(c.id));
  }
  return out;
}
