"use client";

import { useCallback, useEffect, useState } from "react";
import { pushToast, ToastHost } from "./Toast";

const ATS_OPTIONS = ["GREENHOUSE", "LEVER", "ASHBY", "WORKDAY", "CUSTOM"] as const;
type AtsType = (typeof ATS_OPTIONS)[number];

interface CompanyRow {
  id: string;
  name: string;
  careersUrl: string;
  atsType: AtsType;
  atsIdentifier: string;
  checkIntervalSeconds: number;
  isFavorite: boolean;
  isEnabled: boolean;
  lastCheckedAt: string | null;
  _count: { jobs: number };
}

interface FormState {
  name: string;
  careersUrl: string;
  atsType: AtsType | "";
  atsIdentifier: string;
  checkIntervalSeconds: number;
  isFavorite: boolean;
  isEnabled: boolean;
}

const emptyForm: FormState = {
  name: "",
  careersUrl: "",
  atsType: "",
  atsIdentifier: "",
  checkIntervalSeconds: 600,
  isFavorite: false,
  isEnabled: true,
};

export function CompaniesPage() {
  const [companies, setCompanies] = useState<CompanyRow[] | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/companies", { cache: "no-store" });
    setCompanies(await res.json());
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const create = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setError(null);
      setSaving(true);
      try {
        const body: Record<string, unknown> = {
          name: form.name,
          careersUrl: form.careersUrl,
          checkIntervalSeconds: Number(form.checkIntervalSeconds),
          isFavorite: form.isFavorite,
          isEnabled: form.isEnabled,
        };
        if (form.atsType) body.atsType = form.atsType;
        if (form.atsIdentifier) body.atsIdentifier = form.atsIdentifier;
        const res = await fetch("/api/companies", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
        setForm(emptyForm);
        pushToast({ title: "Company added", body: data.name });
        await load();
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setSaving(false);
      }
    },
    [form, load],
  );

  const patch = useCallback(
    async (id: string, changes: Partial<CompanyRow>) => {
      await fetch(`/api/companies/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      });
      await load();
    },
    [load],
  );

  const remove = useCallback(
    async (id: string) => {
      if (!confirm("Delete this company and all of its tracked jobs?")) return;
      await fetch(`/api/companies/${id}`, { method: "DELETE" });
      await load();
    },
    [load],
  );

  const checkNow = useCallback(async (id: string, name: string) => {
    setCheckingId(id);
    try {
      const res = await fetch(`/api/check/${id}`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      pushToast({ title: `${name}: checked`, body: `${data.newCount} new / ${data.total} total` });
    } catch (err) {
      pushToast({ title: `${name}: check failed`, body: String(err) });
    } finally {
      setCheckingId(null);
    }
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Companies</h1>

      <form onSubmit={create} className="card grid gap-3 md:grid-cols-2">
        <div>
          <label className="label">Company name</label>
          <input
            className="input"
            required
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          />
        </div>
        <div>
          <label className="label">Careers URL</label>
          <input
            className="input"
            required
            placeholder="https://boards.greenhouse.io/acme"
            value={form.careersUrl}
            onChange={(e) => setForm((f) => ({ ...f, careersUrl: e.target.value }))}
          />
        </div>
        <div>
          <label className="label">ATS type (auto-detect if blank)</label>
          <select
            className="input"
            value={form.atsType}
            onChange={(e) => setForm((f) => ({ ...f, atsType: e.target.value as AtsType | "" }))}
          >
            <option value="">Auto-detect</option>
            {ATS_OPTIONS.map((o) => (
              <option value={o} key={o}>
                {o}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">ATS identifier (optional)</label>
          <input
            className="input"
            placeholder="board token / org slug"
            value={form.atsIdentifier}
            onChange={(e) => setForm((f) => ({ ...f, atsIdentifier: e.target.value }))}
          />
        </div>
        <div>
          <label className="label">Check interval (seconds)</label>
          <input
            className="input"
            type="number"
            min={15}
            value={form.checkIntervalSeconds}
            onChange={(e) => setForm((f) => ({ ...f, checkIntervalSeconds: Number(e.target.value) }))}
          />
        </div>
        <div className="flex items-end gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.isFavorite}
              onChange={(e) => setForm((f) => ({ ...f, isFavorite: e.target.checked }))}
            />
            Favorite (allow faster polling)
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.isEnabled}
              onChange={(e) => setForm((f) => ({ ...f, isEnabled: e.target.checked }))}
            />
            Enabled
          </label>
        </div>
        <div className="md:col-span-2 flex items-center justify-between">
          {error ? <span className="text-sm text-rose-600">{error}</span> : <span />}
          <button className="btn-primary" disabled={saving}>
            {saving ? "Saving…" : "Add company"}
          </button>
        </div>
      </form>

      {companies === null ? (
        <div className="card text-slate-500">Loading…</div>
      ) : companies.length === 0 ? (
        <div className="card text-center text-slate-500">
          <div className="text-4xl mb-2">🏢</div>
          <p className="font-medium">No companies yet.</p>
          <p className="text-sm">Add one above to start monitoring.</p>
        </div>
      ) : (
        <div className="card overflow-hidden p-0">
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-left text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800">
              <tr>
                <th className="px-3 py-2">Company</th>
                <th className="px-3 py-2">ATS</th>
                <th className="px-3 py-2">Interval</th>
                <th className="px-3 py-2">Jobs</th>
                <th className="px-3 py-2">Last check</th>
                <th className="px-3 py-2">Flags</th>
                <th className="px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {companies.map((c) => (
                <tr key={c.id} className="border-t border-slate-200 dark:border-slate-800">
                  <td className="px-3 py-2">
                    <div className="font-medium">
                      {c.isFavorite ? "⭐ " : ""}
                      {c.name}
                    </div>
                    <a
                      href={c.careersUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-slate-500 hover:underline"
                    >
                      {c.careersUrl}
                    </a>
                  </td>
                  <td className="px-3 py-2 text-xs">
                    <div>{c.atsType}</div>
                    <div className="text-slate-500">{c.atsIdentifier}</div>
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      className="input w-24 py-1"
                      defaultValue={c.checkIntervalSeconds}
                      onBlur={(e) => {
                        const v = Number(e.target.value);
                        if (v && v !== c.checkIntervalSeconds) {
                          void patch(c.id, { checkIntervalSeconds: v });
                        }
                      }}
                    />
                  </td>
                  <td className="px-3 py-2">{c._count.jobs}</td>
                  <td className="px-3 py-2 text-xs text-slate-500">
                    {c.lastCheckedAt ? new Date(c.lastCheckedAt).toLocaleString() : "never"}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex flex-col gap-1">
                      <label className="flex items-center gap-1 text-xs">
                        <input
                          type="checkbox"
                          checked={c.isEnabled}
                          onChange={(e) => void patch(c.id, { isEnabled: e.target.checked })}
                        />
                        Enabled
                      </label>
                      <label className="flex items-center gap-1 text-xs">
                        <input
                          type="checkbox"
                          checked={c.isFavorite}
                          onChange={(e) => void patch(c.id, { isFavorite: e.target.checked })}
                        />
                        Favorite
                      </label>
                    </div>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <div className="flex justify-end gap-1">
                      <button
                        className="btn-ghost"
                        disabled={checkingId === c.id}
                        onClick={() => checkNow(c.id, c.name)}
                      >
                        {checkingId === c.id ? "…" : "Check"}
                      </button>
                      <button className="btn-danger" onClick={() => remove(c.id)}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ToastHost />
    </div>
  );
}
