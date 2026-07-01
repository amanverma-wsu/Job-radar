import { FetchError } from "./types";

const DEFAULT_UA = "JobRadar/0.1 (+https://github.com/amanverma-wsu/job-radar)";

export async function politeFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const ua = process.env.FETCH_USER_AGENT || DEFAULT_UA;
  const timeoutMs = Number(process.env.FETCH_TIMEOUT_MS ?? 15000);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      headers: {
        "User-Agent": ua,
        Accept: "application/json,text/html;q=0.9,*/*;q=0.5",
        ...(init.headers ?? {}),
      },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) {
      const body = await safeText(res);
      throw new FetchError(
        `${res.status} ${res.statusText} for ${url} :: ${body.slice(0, 200)}`,
        res.status,
      );
    }
    return res;
  } finally {
    clearTimeout(timer);
  }
}

async function safeText(res: Response): Promise<string> {
  try {
    return await res.text();
  } catch {
    return "";
  }
}
