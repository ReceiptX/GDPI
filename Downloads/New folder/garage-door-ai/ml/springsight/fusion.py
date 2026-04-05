from __future__ import annotations

from typing import Any


SAFE_NOTICE = (
  "Informational only. Do not adjust springs, torsion hardware, opener force settings, "
  "or safety sensors."
)


def _clamp(value: float, min_value: float = 0.0, max_value: float = 100.0) -> float:
  return max(min_value, min(max_value, value))


def _risk_level(score: float) -> str:
  if score >= 80:
    return "critical"
  if score >= 60:
    return "high"
  if score >= 35:
    return "moderate"
  return "low"


def _trend(previous_score: float | None, current_score: float) -> str:
  if previous_score is None:
    return "stable"
  delta = current_score - previous_score
  if delta <= -8:
    return "worsening"
  if delta >= 8:
    return "improving"
  return "stable"


def _homeowner_status(callback_risk_score: float, video: dict[str, float], audio: dict[str, Any], unsafe: bool) -> str:
  if unsafe:
    return "unsafe_condition"
  if callback_risk_score >= 65 or video["normalizedLiftAsymmetry"] >= 0.18 or audio["hardLandingSeverity"] >= 0.65:
    return "service_recommended"
  if (
    video["normalizedLiftAsymmetry"] >= 0.1
    or video["twistSeverity"] >= 0.55
    or video.get("maxSlopeDeviationDeg", 0.0) >= 1.5
  ):
    return "uneven_lift_detected"
  if audio["overallSeverity"] >= 0.5:
    return "abnormal_sound_detected"
  if video["normalizedLiftAsymmetry"] >= 0.05 or video["jerkScore"] >= 0.4:
    return "slight_imbalance_detected"
  return "looks_normal"


def _alert_severity(callback_risk_score: float, unsafe: bool) -> str:
  if unsafe:
    return "unsafe_urgent"
  if callback_risk_score >= 80:
    return "high_callback_risk"
  if callback_risk_score >= 60:
    return "schedule_service"
  if callback_risk_score >= 35:
    return "contact_customer"
  return "monitor"


def _recommended_action(severity: str) -> str:
  if severity == "unsafe_urgent":
    return "Advise the customer to stop using the door and arrange urgent professional service."
  if severity == "high_callback_risk":
    return "Prioritize proactive outreach and book a service visit before the customer experiences a failure."
  if severity == "schedule_service":
    return "Schedule service soon and inspect balance, lift symmetry, and abnormal noise sources."
  if severity == "contact_customer":
    return "Contact the customer and offer a preventive inspection window."
  return "Keep monitoring the next operating cycles for changes."


def _company_summary(video: dict[str, float], audio: dict[str, Any], severity: str, trend_direction: str) -> str:
  if severity == "unsafe_urgent":
    return "Possible unsafe motion pattern detected. Immediate company follow-up is recommended."
  if audio["hardLandingSeverity"] >= 0.55:
    return "Hard landing detected during closing."
  if audio["poppingSeverity"] >= 0.45 and trend_direction == "worsening":
    return "Repeated popping events are increasing over time."
  if (
    (video["normalizedLiftAsymmetry"] >= 0.08 or video.get("maxSlopeDeviationDeg", 0.0) >= 1.0)
    and trend_direction == "worsening"
  ):
    return "Increasing imbalance trend detected."
  if video["normalizedLiftAsymmetry"] >= 0.08 or video.get("maxSlopeDeviationDeg", 0.0) >= 1.0:
    return "Uneven lift detected."
  if audio["screechSeverity"] >= 0.5:
    return "Abnormal screech pattern detected."
  return "Monitor this door for the next operating cycles."


def _homeowner_summary(status: str) -> str:
  if status == "unsafe_condition":
    return "Possible unsafe condition detected. Professional service is recommended before further use."
  if status == "service_recommended":
    return "Service is recommended because the door shows possible wear or abnormal motion."
  if status == "uneven_lift_detected":
    return "Possible uneven lift detected during door travel."
  if status == "abnormal_sound_detected":
    return "An abnormal sound pattern was detected during door movement."
  if status == "slight_imbalance_detected":
    return "A slight imbalance pattern may be developing."
  return "Door activity looks normal in the most recent sample."


def _explanation(video: dict[str, float], audio: dict[str, Any], trend_direction: str) -> list[str]:
  reasons: list[str] = []
  if video["normalizedLiftAsymmetry"] >= 0.08 or video.get("maxSlopeDeviationDeg", 0.0) >= 1.0:
    reasons.append("Uneven left/right lift is above the watch threshold.")
  if video["jerkScore"] >= 0.45:
    reasons.append("Door motion shows increased jerk or binding.")
  if audio["poppingSeverity"] >= 0.45:
    reasons.append("Repeated popping suggests possible spring or load changes.")
  if audio["screechSeverity"] >= 0.5:
    reasons.append("High-frequency screeching suggests friction or wear.")
  if audio["hardLandingSeverity"] >= 0.55:
    reasons.append("Hard landing was detected during closing.")
  if trend_direction == "worsening":
    reasons.append("The overall health trend is worsening compared with the prior sample.")
  if not reasons:
    reasons.append("Current motion and sound patterns are within the normal watch range.")
  return reasons


def fuse_monitor_signals(
  video_metrics: dict[str, float],
  audio_metrics: dict[str, Any],
  previous_door_health_score: float | None = None,
  prior_high_alert_count: int = 0,
  unread_alert_count: int = 0,
) -> dict[str, Any]:
  asymmetry_penalty = _clamp(video_metrics["normalizedLiftAsymmetry"] * 45.0)
  twist_penalty = _clamp(video_metrics["twistSeverity"] * 18.0)
  jerk_penalty = _clamp(video_metrics["jerkScore"] * 16.0)
  variance_penalty = _clamp(video_metrics["varianceScore"] * 8.0)
  audio_penalty = _clamp(audio_metrics["overallSeverity"] * 24.0)
  hard_landing_penalty = _clamp(audio_metrics["hardLandingSeverity"] * 18.0)

  door_health_score = _clamp(
    100.0
    - asymmetry_penalty
    - twist_penalty
    - jerk_penalty
    - variance_penalty
    - audio_penalty
    - hard_landing_penalty
  )

  trend_direction = _trend(previous_door_health_score, door_health_score)
  health_drop = _clamp((previous_door_health_score or door_health_score) - door_health_score, 0.0, 25.0)

  unsafe = (
    video_metrics["normalizedLiftAsymmetry"] >= 0.22
    or video_metrics["twistSeverity"] >= 0.75
    or audio_metrics["hardLandingSeverity"] >= 0.8
    or any(
      event["soundType"] == "banging" and event["severity"] >= 0.8
      for event in audio_metrics["events"]
    )
  )

  callback_risk_score = _clamp(
    (100.0 - door_health_score) * 0.62
    + (audio_metrics["repeatedEventCount"] * 4.0)
    + (audio_metrics["hardLandingSeverity"] * 18.0)
    + health_drop
    + (12.0 if trend_direction == "worsening" else -6.0 if trend_direction == "improving" else 0.0)
    + (prior_high_alert_count * 5.0)
    + (unread_alert_count * 3.0)
  )

  severity = _alert_severity(callback_risk_score, unsafe)
  homeowner_status = _homeowner_status(callback_risk_score, video_metrics, audio_metrics, unsafe)

  return {
    "doorHealthScore": round(door_health_score),
    "callbackRiskScore": round(callback_risk_score),
    "doorHealthLevel": _risk_level(100.0 - door_health_score),
    "callbackRiskLevel": _risk_level(callback_risk_score),
    "trendDirection": trend_direction,
    "alertSeverity": severity,
    "homeownerStatus": homeowner_status,
    "recommendedAction": _recommended_action(severity),
    "companySummary": _company_summary(video_metrics, audio_metrics, severity, trend_direction),
    "homeownerSummary": _homeowner_summary(homeowner_status),
    "explanation": _explanation(video_metrics, audio_metrics, trend_direction),
    "safeNotice": SAFE_NOTICE,
  }
