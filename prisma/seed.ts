import { PrismaClient, AtsType } from "@prisma/client";

const prisma = new PrismaClient();

// Two publicly-reachable ATS boards we can safely poll.
// Swap these for your own targets after first run.
const samples = [
  {
    name: "Vercel",
    careersUrl: "https://boards.greenhouse.io/vercel",
    atsType: AtsType.GREENHOUSE,
    atsIdentifier: "vercel",
    checkIntervalSeconds: 600,
    isFavorite: true,
  },
  {
    name: "Netflix",
    careersUrl: "https://jobs.lever.co/netflix",
    atsType: AtsType.LEVER,
    atsIdentifier: "netflix",
    checkIntervalSeconds: 900,
    isFavorite: false,
  },
] as const;

async function main() {
  for (const s of samples) {
    // Prisma has no natural key on Company, so upsert on name+atsIdentifier
    const existing = await prisma.company.findFirst({
      where: { name: s.name, atsIdentifier: s.atsIdentifier },
    });
    if (existing) {
      console.log(`[seed] skip ${s.name} (exists)`);
      continue;
    }
    await prisma.company.create({ data: s });
    console.log(`[seed] added ${s.name}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
