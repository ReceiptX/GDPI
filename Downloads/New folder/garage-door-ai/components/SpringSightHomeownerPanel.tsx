import { SpringSightHomeownerView } from "@/types";
import {
  getSeverityTone,
  SPRINGSIGHT_ALERT_SEVERITY_LABELS,
  SPRINGSIGHT_HOMEOWNER_STATUS_LABELS,
  SPRINGSIGHT_TREND_LABELS,
} from "@/lib/springsight-presenters";

export default function SpringSightHomeownerPanel({
  view,
}: {
  view: SpringSightHomeownerView;
}) {
  const latest = view.latestAnalysis;

  return (
    <div className="space-y-6">
      <section className="rounded-[2rem] border border-slate-800 bg-slate-900/80 p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <p className="text-sm uppercase tracking-[0.18em] text-emerald-300">
              Homeowner View
            </p>
            <h1 className="text-3xl font-semibold">{view.device.propertyLabel}</h1>
            <p className="text-sm text-slate-300">
              {view.device.customerName} / {view.device.cityState}
            </p>
          </div>
          <span
            className={`rounded-full border px-3 py-1 text-sm ${getSeverityTone(
              view.device.latestAlertSeverity,
            )}`}
          >
            {SPRINGSIGHT_ALERT_SEVERITY_LABELS[view.device.latestAlertSeverity]}
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <SummaryCard label="Door Health Score" value={view.device.doorHealthScore} />
          <SummaryCard label="Callback Risk Score" value={view.device.callbackRiskScore} />
          <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Current status</p>
            <p className="mt-3 text-lg font-semibold text-slate-100">
              {SPRINGSIGHT_HOMEOWNER_STATUS_LABELS[view.device.homeownerStatus]}
            </p>
            <p className="mt-2 text-sm text-slate-300">
              Trend: {SPRINGSIGHT_TREND_LABELS[view.device.trendDirection]}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
          <p className="text-xs uppercase tracking-[0.16em] text-slate-400">What this means</p>
          <p className="mt-3 text-base text-slate-100">
            {latest?.fused.homeownerSummary || "No recent analysis is available yet."}
          </p>
          <p className="mt-3 text-sm text-slate-300">
            {view.device.recommendedAction}
          </p>
          <p className="mt-3 text-xs text-slate-500">
            {latest?.fused.safeNotice ||
              "Informational only. Do not adjust springs, torsion hardware, opener force settings, or safety sensors."}
          </p>
        </div>
      </section>

      {latest ? (
        <section className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-[1.75rem] border border-slate-800 bg-slate-900/80 p-5 space-y-4">
            <p className="text-lg font-semibold">Recent observations</p>
            <ul className="space-y-2 text-sm text-slate-200">
              {latest.fused.explanation.map((reason) => (
                <li key={reason} className="rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3">
                  {reason}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-[1.75rem] border border-slate-800 bg-slate-900/80 p-5 space-y-4">
            <p className="text-lg font-semibold">Recent alerts</p>
            <div className="space-y-3">
              {view.recentAlerts.length ? (
                view.recentAlerts.map((alert) => (
                  <div key={alert.id} className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-100">{alert.title}</p>
                      <span className={`rounded-full border px-3 py-1 text-[11px] ${getSeverityTone(alert.severity)}`}>
                        {SPRINGSIGHT_ALERT_SEVERITY_LABELS[alert.severity]}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-slate-300">{alert.detail}</p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-300">No recent alerts.</p>
              )}
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">{label}</p>
      <p className="mt-3 text-4xl font-semibold text-slate-50">{value}</p>
    </div>
  );
}
