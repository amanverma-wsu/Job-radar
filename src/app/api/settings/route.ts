import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Read-only view of server-side settings that the UI needs to render the
// settings page. The Discord webhook itself is never sent to the client -
// only whether one is configured.
export async function GET() {
  return NextResponse.json({
    discordConfigured: Boolean(process.env.DISCORD_WEBHOOK_URL),
    minCheckIntervalSeconds: Number(process.env.MIN_CHECK_INTERVAL_SECONDS ?? 60),
    minFavoriteIntervalSeconds: Number(process.env.MIN_FAVORITE_INTERVAL_SECONDS ?? 15),
    workerTickMs: Number(process.env.WORKER_TICK_MS ?? 5000),
  });
}
