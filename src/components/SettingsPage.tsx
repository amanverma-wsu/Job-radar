"use client";

import { useCallback, useEffect, useState } from "react";
import { pushToast, ToastHost } from "./Toast";

interface Settings {
  discordConfigured: boolean;
  minCheckIntervalSeconds: number;
  minFavoriteIntervalSeconds: number;
  workerTickMs: number;
}

export function SettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [browserPerm, setBrowserPerm] = useState<NotificationPermission>("default");

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/settings", { cache: "no-store" });
      setSettings(await res.json());
    })();
    if (typeof window !== "undefined" && "Notification" in window) {
      setBrowserPerm(Notification.permission);
    }
  }, []);

  const requestBrowser = useCallback(async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const perm = await Notification.requestPermission();
    setBrowserPerm(perm);
    if (perm === "granted") {
      new Notification("Job Radar", { body: "Notifications enabled." });
      pushToast({ title: "Notifications enabled" });
    }
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Settings</h1>

      <div className="card flex flex-col gap-3">
        <div>
          <h2 className="text-lg font-semibold">Browser notifications</h2>
          <p className="text-sm text-slate-500">
            Get a native OS notification when a new job appears. Works while the
            dashboard tab is open.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={
              "badge " +
              (browserPerm === "granted"
                ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                : browserPerm === "denied"
                ? "border-rose-300 bg-rose-50 text-rose-700"
                : "border-slate-300 bg-slate-50 text-slate-700")
            }
          >
            {browserPerm}
          </span>
          {browserPerm !== "granted" ? (
            <button className="btn-primary" onClick={requestBrowser}>
              Enable
            </button>
          ) : null}
        </div>
      </div>

      <div className="card flex flex-col gap-3">
        <div>
          <h2 className="text-lg font-semibold">Discord webhook</h2>
          <p className="text-sm text-slate-500">
            Set <code>DISCORD_WEBHOOK_URL</code> in <code>.env</code> to fire a
            Discord embed on every new posting. Restart the app after changing
            environment variables.
          </p>
        </div>
        <span
          className={
            "badge w-fit " +
            (settings?.discordConfigured
              ? "border-emerald-300 bg-emerald-50 text-emerald-700"
              : "border-slate-300 bg-slate-50 text-slate-700")
          }
        >
          {settings?.discordConfigured ? "configured" : "not configured"}
        </span>
      </div>

      <div className="card">
        <h2 className="text-lg font-semibold">Polling limits</h2>
        <p className="text-sm text-slate-500">
          These floors are enforced server-side to keep polling safe. Change them
          via env vars.
        </p>
        {settings ? (
          <ul className="mt-2 text-sm space-y-1">
            <li>
              Min interval (regular):{" "}
              <span className="font-mono">{settings.minCheckIntervalSeconds}s</span>
            </li>
            <li>
              Min interval (favorites):{" "}
              <span className="font-mono">{settings.minFavoriteIntervalSeconds}s</span>
            </li>
            <li>
              Worker tick: <span className="font-mono">{settings.workerTickMs}ms</span>
            </li>
          </ul>
        ) : (
          <div className="text-sm text-slate-500">Loading…</div>
        )}
      </div>

      <ToastHost />
    </div>
  );
}
