import { EventEmitter } from "node:events";

// A single in-process bus that both the check pipeline and the SSE endpoint
// share. Attached to globalThis so Next.js hot-reload in dev doesn't spawn a
// second one with no listeners.
const g = globalThis as unknown as { __jobRadarEvents?: EventEmitter };

export const events: EventEmitter = g.__jobRadarEvents ?? new EventEmitter();
events.setMaxListeners(1000);
g.__jobRadarEvents = events;

export type JobEvent = {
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

export type CheckEvent = {
  companyId: string;
  companyName: string;
  total: number;
  newCount: number;
  ok: boolean;
  error?: string;
  finishedAt: string;
};

export function emitNewJob(job: JobEvent) {
  events.emit("job", job);
}

export function emitCheck(check: CheckEvent) {
  events.emit("check", check);
}
