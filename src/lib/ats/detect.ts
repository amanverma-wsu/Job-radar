import { AtsType } from "@prisma/client";

// Best-guess auto-detection from a careers URL. Returns null when nothing
// obvious matches so the caller can fall back to asking the user.
export function detectAts(careersUrl: string): { atsType: AtsType; atsIdentifier: string } | null {
  let url: URL;
  try {
    url = new URL(careersUrl);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  const path = url.pathname.replace(/^\/+|\/+$/g, "");

  // Greenhouse: boards.greenhouse.io/{token} or {token}.greenhouse.io or job-boards.greenhouse.io/{token}
  if (host.endsWith("greenhouse.io")) {
    if (host === "boards.greenhouse.io" || host === "job-boards.greenhouse.io") {
      const [token] = path.split("/");
      if (token) return { atsType: AtsType.GREENHOUSE, atsIdentifier: token };
    }
    const sub = host.split(".")[0];
    if (sub && sub !== "www" && sub !== "boards" && sub !== "job-boards") {
      return { atsType: AtsType.GREENHOUSE, atsIdentifier: sub };
    }
  }

  // Lever: jobs.lever.co/{company}
  if (host === "jobs.lever.co") {
    const [company] = path.split("/");
    if (company) return { atsType: AtsType.LEVER, atsIdentifier: company };
  }

  // Ashby: jobs.ashbyhq.com/{board} or {board}.ashbyhq.com
  if (host === "jobs.ashbyhq.com") {
    const [board] = path.split("/");
    if (board) return { atsType: AtsType.ASHBY, atsIdentifier: board };
  }
  if (host.endsWith("ashbyhq.com")) {
    const sub = host.split(".")[0];
    if (sub && sub !== "www" && sub !== "jobs") {
      return { atsType: AtsType.ASHBY, atsIdentifier: sub };
    }
  }

  // Workday: careers-*.myworkdayjobs.com/{site} - we don't implement a full
  // Workday fetcher; mark it so the fallback scraper picks it up.
  if (host.includes("myworkdayjobs.com") || host.includes("myworkday.com")) {
    return { atsType: AtsType.WORKDAY, atsIdentifier: careersUrl };
  }

  return null;
}
