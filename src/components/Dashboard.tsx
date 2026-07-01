"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { JobCard, type JobCardData } from "./JobCard";
import { ToastHost, pushToast } from "./Toast";

interface Company {
  id: string;
  name: string;
  isFavorite: boolean;
}

interface DashboardProps {
  initialJobs: JobCardData[];
  companies: Company[];
}

const NEW_HIGHLIGHT_MS = 60_000;

export function Dashboard({ initialJobs, companies }: DashboardProps) {
  const [jobs, setJobs] = useState<JobCardData[]>(initialJobs);
  const [q, setQ] = useState("");
  const [location, setLocation] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [showInactive, setShowInactive] = useState(false);
  const [lastCheck, setLastCheck] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [checkingAll, setCheckingAll] = useState(false);
  const [browserNotifs, setBrowserNotifs] = useState<NotificationPermission>("default");

  const jobsRef = useRef(jobs);
  jobsRef.current = jobs;

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setBrowserNotifs(Notification.permission);
    }
  }, []);

  const refetch = useCallback(async () => {
    const params = new URLSearchParams();
    if (companyId) params.set("companyId", companyId);
    if (q) params.set("q", q);
    if (location) params.set("location", location);
    if (favoritesOnly) params.set("favorites", "1");
    if (showInactive) params.set("showInactive", "1");
    const res = await fetch(`/api/jobs?${params.toString()}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as JobCardData[];
    // Preserve "isNew" flags for currently-highlighted jobs so a filter change
    // doesn't wipe the green glow.
    const stillNew = new Set(jobsRef.current.filter((j) => j.isNew).map((j) => j.id));
    setJobs(data.map((j) => ({ ...j, isNew: stillNew.has(j.id) })));
  }, [companyId, q, location, favoritesOnly, showInactive]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void refetch();
    }, 250);
    return () => clearTimeout(timer);
  }, [refetch]);

  useEffect(() => {
    const es = new EventSource("/api/events");
    es.addEventListener("hello", () => setConnected(true));
    es.addEventListener("job", (ev) => {
      const payload = JSON.parse((ev as MessageEvent).data) as {
        id: string;
        companyId: string;
        companyName: string;
        title: string;
        location: string | null;
        department: string | null;
        applyUrl: string;
        postedAt: string | null;
        firstSeenAt: string;
        isFavorite: boolean;
      };
      const card: JobCardData = {
        id: payload.id,
        title: payload.title,
        location: payload.location,
        department: payload.department,
        applyUrl: payload.applyUrl,
        postedAt: payload.postedAt,
        firstSeenAt: payload.firstSeenAt,
        isActive: true,
        company: {
          id: payload.companyId,
          name: payload.companyName,
          isFavorite: payload.isFavorite,
          atsType: "",
        },
        isNew: true,
      };
      setJobs((prev) => {
        if (prev.some((j) => j.id === card.id)) return prev;
        return [card, ...prev];
      });
      pushToast({
        title: `New: ${payload.title}`,
        body: `${payload.companyName}${payload.location ? " · " + payload.location : ""}`,
        href: payload.applyUrl,
      });
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
        try {
          const n = new Notification(`${payload.companyName} - ${payload.title}`, {
            body: payload.location ?? "New job posting",
            tag: card.id,
          });
          n.onclick = () => window.open(payload.applyUrl, "_blank");
        } catch {
          /* some browsers throw if page is not focused - ignore */
        }
      }
      setTimeout(() => {
        setJobs((prev) => prev.map((j) => (j.id === card.id ? { ...j, isNew: false } : j)));
      }, NEW_HIGHLIGHT_MS);
    });
    es.addEventListener("check", (ev) => {
      const payload = JSON.parse((ev as MessageEvent).data) as { companyName: string; finishedAt: string };
      setLastCheck(`${payload.companyName} @ ${new Date(payload.finishedAt).toLocaleTimeString()}`);
    });
    es.onerror = () => setConnected(false);
    return () => es.close();
  }, []);

  const filtered = useMemo(() => jobs, [jobs]);

  const enableNotifs = useCallback(async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const perm = await Notification.requestPermission();
    setBrowserNotifs(perm);
  }, []);

  const runCheckAll = useCallback(async () => {
    setCheckingAll(true);
    try {
      const res = await fetch("/api/check-all", { method: "POST" });
      const data = await res.json();
      pushToast({ title: "Check complete", body: `${data.newTotal} new / ${data.checked} companies` });
    } catch {
      pushToast({ title: "Check failed", body: "See console for details" });
    } finally {
      setCheckingAll(false);
    }
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Live jobs</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {connected ? (
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse-soft" />
                Live · {lastCheck ? `last check: ${lastCheck}` : "waiting for first check"}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-rose-500" />
                Disconnected
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {browserNotifs !== "granted" && "Notification" in globalThis ? (
            <button onClick={enableNotifs} className="btn-ghost">
              Enable browser notifications
            </button>
          ) : null}
          <button onClick={runCheckAll} disabled={checkingAll} className="btn-primary">
            {checkingAll ? "Checking…" : "Check now"}
          </button>
        </div>
      </div>

      <div className="card flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[180px]">
          <label className="label">Keyword</label>
          <input
            className="input"
            placeholder="title or department"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="flex-1 min-w-[160px]">
          <label className="label">Location</label>
          <input
            className="input"
            placeholder="e.g. Remote or SF"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
        </div>
        <div className="min-w-[180px]">
          <label className="label">Company</label>
          <select className="input" value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
            <option value="">All companies</option>
            {companies.map((c) => (
              <option value={c.id} key={c.id}>
                {c.isFavorite ? "⭐ " : ""}
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={favoritesOnly}
            onChange={(e) => setFavoritesOnly(e.target.checked)}
          />
          Favorites only
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={(e) => setShowInactive(e.target.checked)}
          />
          Show closed
        </label>
      </div>

      {filtered.length === 0 ? (
        <div className="card text-center text-slate-500">
          <div className="text-4xl mb-2">📡</div>
          <p className="font-medium">No jobs yet.</p>
          <p className="text-sm">
            Add a company and hit “Check now”, or wait for the worker to poll.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((job) => (
            <JobCard job={job} key={job.id} />
          ))}
        </div>
      )}

      <ToastHost />
    </div>
  );
}
