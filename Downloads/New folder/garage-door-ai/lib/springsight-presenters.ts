import {
  SpringSightAlertSeverity,
  SpringSightHomeownerStatus,
  SpringSightRiskLevel,
  SpringSightTrendDirection,
} from "@/types";

export const SPRINGSIGHT_HOMEOWNER_STATUS_LABELS: Record<
  SpringSightHomeownerStatus,
  string
> = {
  looks_normal: "Looks normal",
  slight_imbalance_detected: "Slight imbalance detected",
  uneven_lift_detected: "Uneven lift detected",
  abnormal_sound_detected: "Abnormal sound detected",
  service_recommended: "Service recommended",
  unsafe_condition: "Unsafe condition",
};

export const SPRINGSIGHT_ALERT_SEVERITY_LABELS: Record<SpringSightAlertSeverity, string> = {
  monitor: "Monitor",
  contact_customer: "Contact customer",
  schedule_service: "Schedule service",
  high_callback_risk: "High callback risk",
  unsafe_urgent: "Unsafe (urgent)",
};

export const SPRINGSIGHT_RISK_LEVEL_LABELS: Record<SpringSightRiskLevel, string> = {
  low: "Low",
  moderate: "Moderate",
  high: "High",
  critical: "Critical",
};

export const SPRINGSIGHT_TREND_LABELS: Record<SpringSightTrendDirection, string> = {
  improving: "Improving",
  stable: "Stable",
  worsening: "Worsening",
};

export function getSeverityTone(severity: SpringSightAlertSeverity) {
  if (severity === "unsafe_urgent") {
    return "border-red-400/50 bg-red-500/10 text-red-100";
  }
  if (severity === "high_callback_risk") {
    return "border-orange-400/50 bg-orange-500/10 text-orange-100";
  }
  if (severity === "schedule_service") {
    return "border-amber-400/50 bg-amber-500/10 text-amber-100";
  }
  if (severity === "contact_customer") {
    return "border-sky-400/50 bg-sky-500/10 text-sky-100";
  }
  return "border-emerald-400/40 bg-emerald-500/10 text-emerald-100";
}

export function getTrendTone(trend: SpringSightTrendDirection) {
  if (trend === "worsening") {
    return "text-red-300";
  }
  if (trend === "improving") {
    return "text-emerald-300";
  }
  return "text-slate-300";
}
