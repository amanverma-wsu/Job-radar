import { politeFetch } from "./http";
import { contentHash } from "./hash";
import type { NormalizedJob } from "./types";

interface GreenhouseJob {
  id: number | string;
  title: string;
  absolute_url: string;
  updated_at?: string;
  location?: { name?: string };
  departments?: Array<{ name?: string }>;
}

// Greenhouse public board API:
//   https://boards-api.greenhouse.io/v1/boards/{boardToken}/jobs?content=true
export async function fetchGreenhouse(boardToken: string): Promise<NormalizedJob[]> {
  const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(boardToken)}/jobs?content=true`;
  const res = await politeFetch(url);
  const data = (await res.json()) as { jobs?: GreenhouseJob[] };
  const jobs = data.jobs ?? [];
  return jobs.map(normalize);
}

function normalize(j: GreenhouseJob): NormalizedJob {
  const sourceJobId = String(j.id);
  const location = j.location?.name?.trim() || null;
  const department = j.departments?.[0]?.name?.trim() || null;
  return {
    sourceJobId,
    title: j.title?.trim() ?? "(untitled)",
    location,
    department,
    applyUrl: j.absolute_url,
    postedAt: j.updated_at ? new Date(j.updated_at) : null,
    contentHash: contentHash([sourceJobId, j.title, location, j.absolute_url]),
  };
}
