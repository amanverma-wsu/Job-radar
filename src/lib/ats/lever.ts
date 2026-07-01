import { politeFetch } from "./http";
import { contentHash } from "./hash";
import type { NormalizedJob } from "./types";

interface LeverPosting {
  id: string;
  text: string;
  hostedUrl: string;
  applyUrl?: string;
  createdAt?: number;
  categories?: {
    team?: string;
    location?: string;
    department?: string;
  };
}

// Lever public postings API:
//   https://api.lever.co/v0/postings/{company}?mode=json
export async function fetchLever(company: string): Promise<NormalizedJob[]> {
  const url = `https://api.lever.co/v0/postings/${encodeURIComponent(company)}?mode=json`;
  const res = await politeFetch(url);
  const postings = (await res.json()) as LeverPosting[];
  return postings.map(normalize);
}

function normalize(p: LeverPosting): NormalizedJob {
  const location = p.categories?.location?.trim() || null;
  const department =
    p.categories?.department?.trim() || p.categories?.team?.trim() || null;
  return {
    sourceJobId: p.id,
    title: p.text?.trim() ?? "(untitled)",
    location,
    department,
    applyUrl: p.hostedUrl || p.applyUrl || "",
    postedAt: p.createdAt ? new Date(p.createdAt) : null,
    contentHash: contentHash([p.id, p.text, location, p.hostedUrl]),
  };
}
