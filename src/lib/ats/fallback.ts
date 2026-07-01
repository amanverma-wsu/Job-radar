import { politeFetch } from "./http";
import { contentHash } from "./hash";
import type { NormalizedJob } from "./types";

// Best-effort generic scraper. Fetches the careers page HTML and pulls out
// anchor tags that plausibly link to a job. This is intentionally simple:
// - no JS execution
// - no login walls
// - no anti-bot bypass
// Companies on Workday, iCIMS, SmartRecruiters etc. often render jobs client-
// side; those need custom handlers to work reliably.
export async function fetchFallback(careersUrl: string): Promise<NormalizedJob[]> {
  const res = await politeFetch(careersUrl);
  const html = await res.text();

  const jobs = new Map<string, NormalizedJob>();
  const base = new URL(careersUrl);

  const anchorRe = /<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  for (const m of html.matchAll(anchorRe)) {
    const rawHref = m[1];
    const rawText = stripTags(m[2]).trim();
    if (!rawText || rawText.length < 4 || rawText.length > 200) continue;
    if (!looksLikeJobLink(rawHref, rawText)) continue;
    let absolute: string;
    try {
      absolute = new URL(rawHref, base).toString();
    } catch {
      continue;
    }
    // Use the URL itself as the source id since there's nothing more stable.
    const sourceJobId = absolute;
    if (jobs.has(sourceJobId)) continue;
    jobs.set(sourceJobId, {
      sourceJobId,
      title: rawText,
      location: null,
      department: null,
      applyUrl: absolute,
      postedAt: null,
      contentHash: contentHash([sourceJobId, rawText]),
    });
  }

  return Array.from(jobs.values());
}

function stripTags(s: string): string {
  return s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
}

const JOB_HINT_RE = /\/(job|jobs|careers?|positions?|openings?|vacancies|role)s?\//i;
function looksLikeJobLink(href: string, text: string): boolean {
  if (!href || href.startsWith("#") || href.startsWith("mailto:")) return false;
  if (JOB_HINT_RE.test(href)) return true;
  // Some sites use anchors like "Engineer - Remote" without hint paths;
  // require both a hyphen or comma AND a common role keyword to reduce noise.
  const roleWords = /\b(engineer|developer|manager|designer|analyst|scientist|specialist|architect|intern|lead|director|coordinator|associate)\b/i;
  if (roleWords.test(text) && /[,-–—]/.test(text)) return true;
  return false;
}
