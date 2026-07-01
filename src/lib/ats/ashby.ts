import { politeFetch } from "./http";
import { contentHash } from "./hash";
import type { NormalizedJob } from "./types";

interface AshbyJob {
  id: string;
  title: string;
  jobUrl?: string;
  applyUrl?: string;
  publishedAt?: string;
  employmentType?: string;
  team?: string;
  department?: string;
  location?: string;
  locationName?: string;
  address?: { postalAddress?: { addressLocality?: string; addressRegion?: string; addressCountry?: string } };
}

// Ashby public job board API:
//   https://api.ashbyhq.com/posting-api/job-board/{boardName}?includeCompensation=false
export async function fetchAshby(boardName: string): Promise<NormalizedJob[]> {
  const url = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(boardName)}?includeCompensation=false`;
  const res = await politeFetch(url);
  const data = (await res.json()) as { jobs?: AshbyJob[] };
  const jobs = data.jobs ?? [];
  return jobs.map(normalize);
}

function normalize(j: AshbyJob): NormalizedJob {
  const location =
    j.locationName?.trim() ||
    j.location?.trim() ||
    [j.address?.postalAddress?.addressLocality, j.address?.postalAddress?.addressRegion]
      .filter(Boolean)
      .join(", ") ||
    null;
  const department = j.team?.trim() || j.department?.trim() || null;
  const applyUrl = j.jobUrl || j.applyUrl || "";
  return {
    sourceJobId: j.id,
    title: j.title?.trim() ?? "(untitled)",
    location,
    department,
    applyUrl,
    postedAt: j.publishedAt ? new Date(j.publishedAt) : null,
    contentHash: contentHash([j.id, j.title, location, applyUrl]),
  };
}
