/*
 * Job Radar background worker.
 *
 * Wakes on WORKER_TICK_MS, asks the DB for enabled companies, and POSTs
 * /api/check/{id} for any company whose next-due time has passed.
 *
 * Why HTTP instead of importing checkCompany directly?
 *   The SSE endpoint's in-process EventEmitter lives inside the Next.js
 *   process. Running the check via HTTP guarantees the emitter that fans-out
 *   to the dashboard is the same one that received the "new job" event.
 *
 * Failure handling: per-company backoff via `lastCheckedAt` — the API always
 * bumps `lastCheckedAt` even on failure, so a broken company waits the same
 * interval before being retried instead of getting hammered.
 */

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const APP_URL = process.env.APP_URL || "http://localhost:3000";
const TICK_MS = Math.max(1000, Number(process.env.WORKER_TICK_MS ?? 5000));
const MIN_INTERVAL = Number(process.env.MIN_CHECK_INTERVAL_SECONDS ?? 60);
const MIN_FAV_INTERVAL = Number(process.env.MIN_FAVORITE_INTERVAL_SECONDS ?? 15);

// Failing companies use a modest exponential backoff on top of their configured
// interval, capped so a broken source eventually retries again.
const failStreak = new Map<string, number>();
const BACKOFF_STEP = 30_000; // 30s multiplier
const BACKOFF_MAX = 30 * 60_000; // 30 minutes

async function tick() {
  const companies = await prisma.company.findMany({ where: { isEnabled: true } });
  const now = Date.now();

  for (const c of companies) {
    const floor = c.isFavorite ? MIN_FAV_INTERVAL : MIN_INTERVAL;
    const effectiveInterval = Math.max(floor, c.checkIntervalSeconds);
    const lastMs = c.lastCheckedAt ? c.lastCheckedAt.getTime() : 0;
    const backoff = Math.min(BACKOFF_MAX, (failStreak.get(c.id) ?? 0) * BACKOFF_STEP);
    const nextDue = lastMs + effectiveInterval * 1000 + backoff;
    if (nextDue > now) continue;

    try {
      const res = await fetch(`${APP_URL}/api/check/${c.id}`, { method: "POST" });
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new Error(`HTTP ${res.status} ${body.slice(0, 200)}`);
      }
      const data = (await res.json()) as {
        total?: number;
        newCount?: number;
        ok?: boolean;
        error?: string;
      };
      if (data.ok === false) {
        bumpFail(c.id);
        console.warn(`[worker] ${c.name} check reported failure: ${data.error}`);
      } else {
        failStreak.delete(c.id);
        console.log(
          `[worker] ${c.name}: ${data.newCount ?? 0} new / ${data.total ?? 0} total`,
        );
      }
    } catch (err) {
      bumpFail(c.id);
      console.error(`[worker] ${c.name} check errored:`, err instanceof Error ? err.message : err);
    }
  }
}

function bumpFail(id: string) {
  failStreak.set(id, Math.min(10, (failStreak.get(id) ?? 0) + 1));
}

async function main() {
  console.log(
    `[worker] started · tick=${TICK_MS}ms · min=${MIN_INTERVAL}s (fav ${MIN_FAV_INTERVAL}s) · app=${APP_URL}`,
  );
  // Loop forever. `await` between ticks so a slow HTTP call can't stack ticks.
  while (true) {
    try {
      await tick();
    } catch (err) {
      console.error("[worker] tick failed:", err);
    }
    await new Promise((r) => setTimeout(r, TICK_MS));
  }
}

const shutdown = async () => {
  console.log("[worker] shutting down…");
  await prisma.$disconnect();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

main().catch(async (err) => {
  console.error("[worker] fatal:", err);
  await prisma.$disconnect();
  process.exit(1);
});
