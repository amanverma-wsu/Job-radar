import { prisma } from "@/lib/prisma";
import { Dashboard } from "@/components/Dashboard";
import type { JobCardData } from "@/components/JobCard";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [jobs, companies] = await Promise.all([
    prisma.job.findMany({
      where: { isActive: true },
      orderBy: [{ firstSeenAt: "desc" }],
      take: 100,
      include: {
        company: { select: { id: true, name: true, isFavorite: true, atsType: true } },
      },
    }),
    prisma.company.findMany({
      orderBy: [{ isFavorite: "desc" }, { name: "asc" }],
      select: { id: true, name: true, isFavorite: true },
    }),
  ]);

  const initial: JobCardData[] = jobs.map((j) => ({
    id: j.id,
    title: j.title,
    location: j.location,
    department: j.department,
    applyUrl: j.applyUrl,
    postedAt: j.postedAt ? j.postedAt.toISOString() : null,
    firstSeenAt: j.firstSeenAt.toISOString(),
    isActive: j.isActive,
    company: {
      id: j.company.id,
      name: j.company.name,
      isFavorite: j.company.isFavorite,
      atsType: j.company.atsType,
    },
  }));

  return <Dashboard initialJobs={initial} companies={companies} />;
}
