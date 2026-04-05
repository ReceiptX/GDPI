"use client";

import MarketingFooter from "@/components/MarketingFooter";
import MarketingNav from "@/components/MarketingNav";
import { SpringSightDatasetStats } from "@/types";
import { useEffect, useState } from "react";

function StatsClient() {
  const [stats, setStats] = useState<SpringSightDatasetStats | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const [doorNumber, setDoorNumber] = useState("");
  const [recordId, setRecordId] = useState("");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [logMessage, setLogMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const res = await fetch("/api/springsight/dataset/stats", { cache: "no-store" });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load stats");
        if (active) setStats(json);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Failed to load stats");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  async function logEvent(e: React.FormEvent) {
    e.preventDefault();
    setLogMessage("");
    setError("");
    try {
      const res = await fetch("/api/springsight/dataset/log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doorNumber,
          sourceRecordId: recordId,
          title,
          summary,
          payload: { kind: "model_event" },
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to log event");
      setLogMessage("Logged to Door Fax");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to log event");
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-6 shadow-[0_18px_70px_rgba(2,8,23,0.34)]">
        <div className="space-y-2">
          <p className="text-sm uppercase tracking-[0.18em] text-emerald-300">Synthetic dataset</p>
          <h2 className="font-display text-3xl text-white">SpringSight training assets</h2>
          <p className="text-sm leading-6 text-slate-300">
            Quick view of clips, splits, and missing assets from `ml/datasets/springsight/metadata`. See
            `ops/springsight/SYNTHETIC_DATASET.md` for the workflow.
          </p>
        </div>
        {loading ? <p className="text-sm text-slate-300 mt-4">Loading stats...</p> : null}
        {error ? <p className="text-sm text-red-300 mt-4">{error}</p> : null}
        {stats ? (
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <StatCard label="Total clips" value={String(stats.totalClips)} />
            <StatCard
              label="Splits"
              value={Object.entries(stats.splits)
                .map(([k, v]) => `${k || "unassigned"}: ${v}`)
                .join(" · ")}
            />
            <StatCard
              label="Scenarios"
              value={Object.entries(stats.scenarios)
                .map(([k, v]) => `${k}: ${v}`)
                .join(" · ")}
            />
          </div>
        ) : null}
        {stats ? (
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <MissingList title="Missing video" items={stats.missing.video} />
            <MissingList title="Missing frames" items={stats.missing.frames} />
            <MissingList title="Missing audio" items={stats.missing.audio} />
          </div>
        ) : null}
      </section>

      <section className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-6 shadow-[0_18px_70px_rgba(2,8,23,0.34)] space-y-4">
        <div className="space-y-2">
          <p className="text-sm uppercase tracking-[0.18em] text-amber-200">Door Fax logging</p>
          <p className="text-sm text-slate-300">
            Log model diagnostics to a Door Fax record (internal only).
          </p>
        </div>
        <form onSubmit={logEvent} className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1">
            <span className="text-sm text-slate-200">Door Fax number</span>
            <input className="field" value={doorNumber} onChange={(e) => setDoorNumber(e.target.value)} />
          </label>
          <label className="space-y-1">
            <span className="text-sm text-slate-200">Source record id</span>
            <input className="field" value={recordId} onChange={(e) => setRecordId(e.target.value)} />
          </label>
          <label className="space-y-1">
            <span className="text-sm text-slate-200">Title</span>
            <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="space-y-1">
            <span className="text-sm text-slate-200">Summary</span>
            <input className="field" value={summary} onChange={(e) => setSummary(e.target.value)} />
          </label>
          <div className="md:col-span-2 flex flex-wrap gap-2 items-center">
            <button type="submit" className="btn btn-primary">
              Log event to Door Fax
            </button>
            {logMessage ? <span className="text-sm text-emerald-300">{logMessage}</span> : null}
          </div>
        </form>
      </section>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[1.4rem] border border-white/10 bg-slate-900/50 p-4">
      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">{label}</p>
      <p className="mt-2 text-xl font-semibold text-white">{value || "—"}</p>
    </div>
  );
}

function MissingList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-[1.4rem] border border-white/10 bg-slate-900/50 p-4 space-y-2">
      <p className="text-sm font-semibold text-white">{title}</p>
      {items.length ? (
        <p className="text-xs text-slate-300">{items.join(", ")}</p>
      ) : (
        <p className="text-xs text-emerald-300">None</p>
      )}
    </div>
  );
}

export default function SpringSightTrainingPage() {
  return (
    <main className="min-h-screen px-6 pb-10 pt-6 text-slate-50">
      <div className="mx-auto max-w-7xl space-y-8">
        <MarketingNav ctaHref="/springsight/live" ctaLabel="Open Live Setup" />
        <section className="rounded-[2rem] border border-white/10 bg-slate-950/40 p-6 shadow-[0_18px_70px_rgba(2,8,23,0.28)]">
          <div className="space-y-2">
            <p className="text-sm uppercase tracking-[0.18em] text-emerald-300">Dataset lab</p>
            <h1 className="font-display text-4xl text-white">SpringSight synthetic dataset</h1>
            <p className="max-w-3xl text-sm leading-6 text-slate-300">
              Inspect synthetic clip counts, splits, and missing assets without touching production flows.
            </p>
          </div>
          <div className="mt-6">
            <StatsClient />
          </div>
        </section>
        <MarketingFooter />
      </div>
    </main>
  );
}
