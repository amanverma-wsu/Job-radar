"use client";

import { useEffect, useState } from "react";

export interface Toast {
  id: number;
  title: string;
  body?: string;
  href?: string;
}

let counter = 0;
type Listener = (t: Toast) => void;
const listeners = new Set<Listener>();

export function pushToast(t: Omit<Toast, "id">) {
  const toast: Toast = { id: ++counter, ...t };
  for (const l of listeners) l(toast);
}

export function ToastHost() {
  const [items, setItems] = useState<Toast[]>([]);
  useEffect(() => {
    const listener: Listener = (t) => {
      setItems((prev) => [...prev, t]);
      setTimeout(() => {
        setItems((prev) => prev.filter((x) => x.id !== t.id));
      }, 6000);
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col gap-2">
      {items.map((t) => (
        <a
          key={t.id}
          href={t.href ?? "#"}
          target="_blank"
          rel="noopener noreferrer"
          className="pointer-events-auto w-80 rounded-xl border border-emerald-400 bg-white p-3 shadow-lg animate-slide-in dark:bg-slate-900"
        >
          <div className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">{t.title}</div>
          {t.body ? (
            <div className="mt-0.5 text-sm text-slate-600 dark:text-slate-300 truncate">{t.body}</div>
          ) : null}
        </a>
      ))}
    </div>
  );
}
