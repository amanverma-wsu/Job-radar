import { NotificationStatus, NotificationType, type Company, type Job } from "@prisma/client";
import { prisma } from "./prisma";

const DEFAULT_WEBHOOK = process.env.DISCORD_WEBHOOK_URL || "";

export async function notifyDiscord(job: Job, company: Company): Promise<void> {
  const webhook = DEFAULT_WEBHOOK;
  if (!webhook) return;

  const record = await prisma.notification.create({
    data: { jobId: job.id, type: NotificationType.DISCORD, status: NotificationStatus.PENDING },
  });

  const payload = {
    username: "Job Radar",
    embeds: [
      {
        title: job.title,
        url: job.applyUrl,
        color: company.isFavorite ? 0xf59e0b : 0x22c55e,
        description: [
          `**${company.name}**${company.isFavorite ? " ⭐" : ""}`,
          job.location ? `📍 ${job.location}` : null,
          job.department ? `🏢 ${job.department}` : null,
        ]
          .filter(Boolean)
          .join("\n"),
        timestamp: new Date().toISOString(),
      },
    ],
  };

  try {
    const res = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw new Error(`Discord ${res.status}: ${await res.text().catch(() => "")}`);
    }
    await prisma.notification.update({
      where: { id: record.id },
      data: { status: NotificationStatus.SENT },
    });
  } catch (err) {
    console.error("[notify:discord] failed:", err);
    await prisma.notification.update({
      where: { id: record.id },
      data: { status: NotificationStatus.FAILED },
    });
  }
}
