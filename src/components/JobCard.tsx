"use client";

import { useEffect, useState } from "react";

export interface JobCardData {
  id: string;
  title: string;
  location: string | null;
  department: string | null;
  applyUrl: string;
  postedAt: string | null;
  firstSeenAt: string;
  isActive: boolean;
  company: { id: string; name: string; isFavorite: boolean; atsType: string };
  isNew?: boolean;
}

export function JobCard({ job }: { job: JobCardData }) {
  const [relative, setRelative] = useState(() => relativeTime(job.firstSeenAt));
  useEffect(() => {
    const t = setInterval(() => setRelative(relativeTime(job.firstSeenAt)), 15_000);
    return () => clearInterval(t);
  }, [job.firstSeenAt]);

  return (
    <div
      className={
        "card transition " +
        (job.isNew
          ? "border-emerald-400 ring-2 ring-emerald-400/40 animate-slide-in"
          : "")
      }
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <a
            href={job.applyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-base font-semibold hover:underline"
          >
            {job.title}
          </a>
          {job.isNew ? (
            <span className="badge border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              NEW
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400">
          <span
            className={
              "badge " +
              (job.company.isFavorite
                ? "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300"
                : "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200")
            }
          >
            {job.company.isFavorite ? "⭐ " : ""}
            {job.company.name}
          </span>
          {job.location ? (
            <span className="badge border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              📍 {job.location}
            </span>
          ) : null}
          {job.department ? (
            <span className="badge border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
              🏢 {job.department}
            </span>
          ) : null}
          <span className="badge border-transparent bg-transparent text-slate-500 dark:text-slate-400">
            first seen {relative}
          </span>
          {!job.isActive ? (
            <span className="badge border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-300">
              closed
            </span>
          ) : null}
        </div>
        <div className="mt-1">
          <a
            href={job.applyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary"
          >
            Apply →
          </a>
        </div>
      </div>
    </div>
  );
}

function relativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  const diffSec = Math.max(1, Math.round((Date.now() - then) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffH = Math.round(diffMin / 60);
  if (diffH < 24) return `${diffH}h ago`;
  const diffD = Math.round(diffH / 24);
  return `${diffD}d ago`;
}
