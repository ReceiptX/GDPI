"use client";

import { useEffect, useState, useTransition } from "react";
import {
  SpringSightAlertRecord,
  SpringSightDashboardData,
  SpringSightDeviceRecord,
} from "@/types";
import {
  getSeverityTone,
  getTrendTone,
  SPRINGSIGHT_ALERT_SEVERITY_LABELS,
  SPRINGSIGHT_HOMEOWNER_STATUS_LABELS,
  SPRINGSIGHT_TREND_LABELS,
} from "@/lib/springsight-presenters";

type DashboardFilter = "all" | "warning" | "urgent" | "high_callback_risk" | "unread";

const FILTER_LABELS: Record<DashboardFilter, string> = {
  all: "All",
  warning: "Warning",
  urgent: "Urgent",
  high_callback_risk: "High callback risk",
  unread: "Unread",
};

export default function SpringSightCompanyDashboard({
  companyId = "gg-demo",
}: {
  companyId?: string;
}) {
  const [dashboard, setDashboard] = useState<SpringSightDashboardData | null>(null);
  const [filter, setFilter] = useState<DashboardFilter>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      setLoading(true);
      setError("");
      try {
        const res = await fetch(`/api/springsight/dashboard?companyId=${encodeURIComponent(companyId)}`, {
          cache: "no-store",
        });
        const json = (await res.json()) as SpringSightDashboardData & { error?: string };
        if (!res.ok) {
          throw new Error(json.error || "Could not load dashboard.");
        }
        if (active) {
          setDashboard(json);
        }
      } catch (err) {
        if (active) {
          const message = err instanceof Error ? err.message : "Could not load dashboard.";
          setError(message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadDashboard();

    return () => {
      active = false;
    };
  }, [companyId]);

  async function markAlertRead(alertId: string) {
    if (!dashboard) {
      return;
    }

    try {
      const res = await fetch(
        `/api/springsight/alerts/${encodeURIComponent(alertId)}/read?companyId=${encodeURIComponent(companyId)}`,
        { method: "POST" },
      );
      const json = (await res.json()) as { alert?: SpringSightAlertRecord; error?: string };
      if (!res.ok || !json.alert) {
        throw new Error(json.error || "Could not update alert.");
      }

      const updatedAlerts = dashboard.alerts.map((alert) =>
        alert.id === alertId ? json.alert! : alert,
      );
      const updatedDevices = dashboard.devices.map((device) =>
        device.id === json.alert!.deviceId
          ? {
              ...device,
              unreadAlertCount: Math.max(
                0,
                device.unreadAlertCount - (device.unreadAlertCount > 0 ? 1 : 0),
              ),
            }
          : device,
      );

      setDashboard({
        ...dashboard,
        devices: updatedDevices,
        alerts: updatedAlerts,
        summary: {
          ...dashboard.summary,
          unreadAlerts: updatedAlerts.filter((alert) => !alert.read).length,
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not update alert.";
      setError(message);
    }
  }

  const filteredDevices = dashboard ? filterDevices(dashboard.devices, filter) : [];
  const visibleAlerts = dashboard
    ? dashboard.alerts.filter((alert) => {
        if (filter === "unread") {
          return !alert.read;
        }
        if (filter === "urgent") {
          return (
            alert.severity === "high_callback_risk" || alert.severity === "unsafe_urgent"
          );
        }
        if (filter === "warning") {
          return (
            alert.severity === "contact_customer" || alert.severity === "schedule_service"
          );
        }
        if (filter === "high_callback_risk") {
          return alert.callbackRiskScore >= 80;
        }
        return true;
      })
    : [];

  return (
    <div className="space-y-8">
      <section className="rounded-[2rem] border border-slate-800 bg-slate-900/80 p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <p className="text-sm uppercase tracking-[0.18em] text-emerald-300">
              Company Dashboard
            </p>
            <h2 className="text-3xl font-semibold">Callback prevention first</h2>
            <p className="max-w-3xl text-sm text-slate-300">
              SpringSight Monitor prioritizes doors that are likely to trigger angry callbacks,
              emergency failures, and customer distrust if nobody acts early.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-950/80 px-4 py-3 text-sm text-slate-200">
            Company: {dashboard?.companyName || "Loading..."}
          </div>
        </div>

        {error ? <p className="text-sm text-red-300">{error}</p> : null}
        {loading ? <p className="text-sm text-emerald-300">Loading SpringSight data...</p> : null}

        {dashboard ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <MetricCard label="Active doors" value={dashboard.summary.totalDevices} detail="monitored devices" />
            <MetricCard label="Unread alerts" value={dashboard.summary.unreadAlerts} detail="awaiting review" />
            <MetricCard label="Avg. door health" value={dashboard.summary.averageDoorHealthScore} detail="0-100 score" />
            <MetricCard label="Avg. callback risk" value={dashboard.summary.averageCallbackRiskScore} detail="0-100 score" />
          </div>
        ) : null}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(FILTER_LABELS) as DashboardFilter[]).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() =>
                startTransition(() => {
                  setFilter(option);
                })
              }
              className={`rounded-full border px-4 py-2 text-sm ${
                filter === option
                  ? "border-emerald-400 bg-emerald-500/15 text-emerald-100"
                  : "border-slate-700 text-slate-300"
              }`}
            >
              {FILTER_LABELS[option]}
            </button>
          ))}
          {isPending ? <span className="px-2 py-2 text-xs text-slate-400">Updating view...</span> : null}
        </div>

        <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
          <div className="space-y-4">
            {filteredDevices.map((device) => (
              <DeviceCard key={device.id} device={device} />
            ))}
            {dashboard && !filteredDevices.length ? (
              <div className="rounded-[1.5rem] border border-slate-800 bg-slate-900/70 p-5 text-sm text-slate-300">
                No devices match the selected filter.
              </div>
            ) : null}
          </div>

          <aside className="rounded-[1.75rem] border border-slate-800 bg-slate-900/80 p-5 space-y-4">
            <div className="space-y-1">
              <p className="text-lg font-semibold">Recent alerts</p>
              <p className="text-sm text-slate-300">
                Alerts are phrased for proactive outreach and safe next steps only.
              </p>
            </div>

            <div className="space-y-3">
              {visibleAlerts.slice(0, 8).map((alert) => (
                <AlertCard key={alert.id} alert={alert} onRead={() => void markAlertRead(alert.id)} />
              ))}
              {dashboard && !visibleAlerts.length ? (
                <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4 text-sm text-slate-300">
                  No alerts in this filter.
                </div>
              ) : null}
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}

function MetricCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: number;
  detail: string;
}) {
  return (
    <div className="rounded-[1.5rem] border border-slate-800 bg-slate-950/80 p-5">
      <p className="text-sm text-slate-400">{label}</p>
      <p className="mt-2 text-4xl font-semibold text-slate-50">{value}</p>
      <p className="mt-2 text-xs uppercase tracking-[0.16em] text-slate-500">{detail}</p>
    </div>
  );
}

function DeviceCard({ device }: { device: SpringSightDeviceRecord }) {
  return (
    <article className="rounded-[1.75rem] border border-slate-800 bg-slate-900/75 p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xl font-semibold">{device.propertyLabel}</p>
          <p className="text-sm text-slate-300">
            {device.customerName} / {device.cityState}
          </p>
          <p className="text-xs text-slate-500">
            Tech: {device.technicianName} / Device: {device.serialNumber}
          </p>
        </div>
        <span
          className={`rounded-full border px-3 py-1 text-xs ${getSeverityTone(device.latestAlertSeverity)}`}
        >
          {SPRINGSIGHT_ALERT_SEVERITY_LABELS[device.latestAlertSeverity]}
        </span>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <ScoreBlock
          label="Door health"
          score={device.doorHealthScore}
          tone={device.doorHealthScore >= 75 ? "text-emerald-300" : device.doorHealthScore >= 45 ? "text-amber-300" : "text-red-300"}
        />
        <ScoreBlock
          label="Callback risk"
          score={device.callbackRiskScore}
          tone={device.callbackRiskScore >= 80 ? "text-red-300" : device.callbackRiskScore >= 45 ? "text-amber-300" : "text-emerald-300"}
        />
        <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
          <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Trend</p>
          <p className={`mt-3 text-lg font-semibold ${getTrendTone(device.trendDirection)}`}>
            {SPRINGSIGHT_TREND_LABELS[device.trendDirection]}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
          <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Homeowner output</p>
          <p className="mt-3 text-sm font-medium text-slate-100">
            {SPRINGSIGHT_HOMEOWNER_STATUS_LABELS[device.homeownerStatus]}
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-[1.3fr_1fr]">
        <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
          <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Latest alert</p>
          <p className="mt-2 text-base font-semibold text-slate-50">{device.latestAlertTitle}</p>
          <p className="mt-2 text-sm text-slate-300">{device.recommendedAction}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
          <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Callback workflow</p>
          <p className="mt-2 text-sm text-slate-200">
            Unread alerts: <span className="font-semibold">{device.unreadAlertCount}</span>
          </p>
          <p className="mt-2 text-sm text-slate-300">
            Last analysis: {device.lastAnalysisAt ? new Date(device.lastAnalysisAt).toLocaleString() : "No sample yet"}
          </p>
        </div>
      </div>
    </article>
  );
}

function ScoreBlock({
  label,
  score,
  tone,
}: {
  label: string;
  score: number;
  tone: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">{label}</p>
      <p className={`mt-3 text-3xl font-semibold ${tone}`}>{score}</p>
    </div>
  );
}

function AlertCard({
  alert,
  onRead,
}: {
  alert: SpringSightAlertRecord;
  onRead: () => void;
}) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="text-sm font-semibold text-slate-100">{alert.title}</p>
        <span className={`rounded-full border px-3 py-1 text-[11px] ${getSeverityTone(alert.severity)}`}>
          {SPRINGSIGHT_ALERT_SEVERITY_LABELS[alert.severity]}
        </span>
      </div>
      <p className="text-sm text-slate-300">{alert.detail}</p>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">{new Date(alert.createdAt).toLocaleString()}</p>
        {!alert.read ? (
          <button
            type="button"
            onClick={onRead}
            className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-200"
          >
            Mark read
          </button>
        ) : (
          <span className="text-xs text-emerald-300">Read</span>
        )}
      </div>
    </div>
  );
}

function filterDevices(devices: SpringSightDeviceRecord[], filter: DashboardFilter) {
  if (filter === "warning") {
    return devices.filter(
      (device) =>
        device.latestAlertSeverity === "contact_customer" ||
        device.latestAlertSeverity === "schedule_service",
    );
  }
  if (filter === "urgent") {
    return devices.filter(
      (device) =>
        device.latestAlertSeverity === "high_callback_risk" ||
        device.latestAlertSeverity === "unsafe_urgent",
    );
  }
  if (filter === "high_callback_risk") {
    return devices.filter((device) => device.callbackRiskScore >= 80);
  }
  if (filter === "unread") {
    return devices.filter((device) => device.unreadAlertCount > 0);
  }
  return devices;
}
