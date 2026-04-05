import {
  SpringSightAlertRecord,
  SpringSightAlertSeverity,
  SpringSightAnalysisRecord,
  SpringSightAnalysisUploadInput,
  SpringSightFusionResult,
  SpringSightHomeownerStatus,
  SpringSightRiskLevel,
  SpringSightTrendDirection,
} from "@/types";

const SAFE_NOTICE =
  "Informational only. Do not adjust springs, torsion hardware, opener force settings, or safety sensors.";

function clamp(value: number, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

function toLevel(score: number): SpringSightRiskLevel {
  if (score >= 80) {
    return "critical";
  }
  if (score >= 60) {
    return "high";
  }
  if (score >= 35) {
    return "moderate";
  }
  return "low";
}

function getTrendDirection(
  previousScore: number | undefined,
  nextScore: number,
): SpringSightTrendDirection {
  if (typeof previousScore !== "number") {
    return "stable";
  }
  const delta = nextScore - previousScore;
  if (delta <= -8) {
    return "worsening";
  }
  if (delta >= 8) {
    return "improving";
  }
  return "stable";
}

function getAlertSeverity(
  callbackRiskScore: number,
  unsafeCondition: boolean,
): SpringSightAlertSeverity {
  if (unsafeCondition) {
    return "unsafe_urgent";
  }
  if (callbackRiskScore >= 80) {
    return "high_callback_risk";
  }
  if (callbackRiskScore >= 60) {
    return "schedule_service";
  }
  if (callbackRiskScore >= 35) {
    return "contact_customer";
  }
  return "monitor";
}

function getHomeownerStatus(
  input: SpringSightAnalysisUploadInput,
  callbackRiskScore: number,
  unsafeCondition: boolean,
): SpringSightHomeownerStatus {
  if (unsafeCondition) {
    return "unsafe_condition";
  }
  if (
    callbackRiskScore >= 65 ||
    input.video.normalizedLiftAsymmetry >= 0.18 ||
    input.audio.hardLandingSeverity >= 0.65
  ) {
    return "service_recommended";
  }
  if (
    input.video.normalizedLiftAsymmetry >= 0.1 ||
    input.video.twistSeverity >= 0.55 ||
    (input.video.maxSlopeDeviationDeg ?? 0) >= 1.5
  ) {
    return "uneven_lift_detected";
  }
  if (input.audio.overallSeverity >= 0.5) {
    return "abnormal_sound_detected";
  }
  if (input.video.normalizedLiftAsymmetry >= 0.05 || input.video.jerkScore >= 0.4) {
    return "slight_imbalance_detected";
  }
  return "looks_normal";
}

function getRecommendedAction(severity: SpringSightAlertSeverity) {
  if (severity === "unsafe_urgent") {
    return "Advise the customer to stop using the door and arrange urgent professional service.";
  }
  if (severity === "high_callback_risk") {
    return "Prioritize proactive outreach and book a service visit before the customer experiences a failure.";
  }
  if (severity === "schedule_service") {
    return "Schedule service soon and inspect balance, lift symmetry, and abnormal noise sources.";
  }
  if (severity === "contact_customer") {
    return "Contact the customer and offer a preventive inspection window.";
  }
  return "Keep monitoring the next operating cycles for changes.";
}

function getHomeownerSummary(status: SpringSightHomeownerStatus) {
  if (status === "unsafe_condition") {
    return "Possible unsafe condition detected. Professional service is recommended before further use.";
  }
  if (status === "service_recommended") {
    return "Service is recommended because the door shows possible wear or abnormal motion.";
  }
  if (status === "uneven_lift_detected") {
    return "Possible uneven lift detected during door travel.";
  }
  if (status === "abnormal_sound_detected") {
    return "An abnormal sound pattern was detected during door movement.";
  }
  if (status === "slight_imbalance_detected") {
    return "A slight imbalance pattern may be developing.";
  }
  return "Door activity looks normal in the most recent sample.";
}

function createExplanation(input: SpringSightAnalysisUploadInput, trendDirection: SpringSightTrendDirection) {
  const reasons: string[] = [];

  if (
    input.video.normalizedLiftAsymmetry >= 0.08 ||
    (input.video.maxSlopeDeviationDeg ?? 0) >= 1.0
  ) {
    reasons.push("Uneven left/right lift is above the watch threshold.");
  }
  if (input.video.jerkScore >= 0.45) {
    reasons.push("Door motion shows increased jerk or binding.");
  }
  if (input.audio.poppingSeverity >= 0.45) {
    reasons.push("Repeated popping suggests possible spring or load changes.");
  }
  if (input.audio.screechSeverity >= 0.5) {
    reasons.push("High-frequency screeching suggests friction or wear.");
  }
  if (input.audio.hardLandingSeverity >= 0.55) {
    reasons.push("Hard landing was detected during closing.");
  }
  if (trendDirection === "worsening") {
    reasons.push("The overall health trend is worsening compared with the prior sample.");
  }
  if (!reasons.length) {
    reasons.push("Current motion and sound patterns are within the normal watch range.");
  }
  return reasons;
}

function createCompanySummary(
  input: SpringSightAnalysisUploadInput,
  severity: SpringSightAlertSeverity,
  trendDirection: SpringSightTrendDirection,
) {
  if (severity === "unsafe_urgent") {
    return "Possible unsafe motion pattern detected. Immediate company follow-up is recommended.";
  }
  if (input.audio.hardLandingSeverity >= 0.55) {
    return "Hard landing detected during closing.";
  }
  if (input.audio.poppingSeverity >= 0.45 && trendDirection === "worsening") {
    return "Repeated popping events are increasing over time.";
  }
  if (input.video.normalizedLiftAsymmetry >= 0.12 && trendDirection === "worsening") {
    return "Increasing imbalance trend detected.";
  }
  if (
    input.video.normalizedLiftAsymmetry >= 0.08 ||
    (input.video.maxSlopeDeviationDeg ?? 0) >= 1.0
  ) {
    return "Uneven lift detected.";
  }
  if (input.audio.screechSeverity >= 0.5) {
    return "Abnormal screech pattern detected.";
  }
  return "Monitor this door for the next operating cycles.";
}

function countHighSeverityAlerts(alerts: SpringSightAlertRecord[]) {
  return alerts.filter(
    (alert) =>
      alert.severity === "schedule_service" ||
      alert.severity === "high_callback_risk" ||
      alert.severity === "unsafe_urgent",
  ).length;
}

export function scoreSpringSightAnalysis(args: {
  input: SpringSightAnalysisUploadInput;
  previousAnalysis?: SpringSightAnalysisRecord;
  priorAlerts?: SpringSightAlertRecord[];
}): SpringSightFusionResult {
  const { input, previousAnalysis, priorAlerts = [] } = args;

  const asymmetryPenalty = clamp(input.video.normalizedLiftAsymmetry * 45);
  const twistPenalty = clamp(input.video.twistSeverity * 18);
  const jerkPenalty = clamp(input.video.jerkScore * 16);
  const variancePenalty = clamp(input.video.varianceScore * 8);
  const audioPenalty = clamp(input.audio.overallSeverity * 24);
  const hardLandingPenalty = clamp(input.audio.hardLandingSeverity * 18);

  const doorHealthScore = clamp(
    100 -
      asymmetryPenalty -
      twistPenalty -
      jerkPenalty -
      variancePenalty -
      audioPenalty -
      hardLandingPenalty,
  );

  const trendDirection = getTrendDirection(
    previousAnalysis?.fused.doorHealthScore,
    doorHealthScore,
  );
  const healthDrop = previousAnalysis
    ? clamp(previousAnalysis.fused.doorHealthScore - doorHealthScore, 0, 25)
    : 0;

  const unsafeCondition =
    input.video.normalizedLiftAsymmetry >= 0.22 ||
    input.video.twistSeverity >= 0.75 ||
    input.audio.hardLandingSeverity >= 0.8 ||
    input.audio.events.some((event) => event.soundType === "banging" && event.severity >= 0.8);

  const callbackRiskScore = clamp(
    (100 - doorHealthScore) * 0.62 +
      input.audio.repeatedEventCount * 4 +
      input.audio.hardLandingSeverity * 18 +
      healthDrop +
      (trendDirection === "worsening" ? 12 : trendDirection === "improving" ? -6 : 0) +
      countHighSeverityAlerts(priorAlerts) * 5 +
      priorAlerts.filter((alert) => !alert.read).length * 3,
  );

  const alertSeverity = getAlertSeverity(callbackRiskScore, unsafeCondition);
  const homeownerStatus = getHomeownerStatus(input, callbackRiskScore, unsafeCondition);
  const companySummary = createCompanySummary(input, alertSeverity, trendDirection);
  const explanation = createExplanation(input, trendDirection);

  return {
    doorHealthScore: Math.round(doorHealthScore),
    callbackRiskScore: Math.round(callbackRiskScore),
    doorHealthLevel: toLevel(100 - doorHealthScore),
    callbackRiskLevel: toLevel(callbackRiskScore),
    trendDirection,
    alertSeverity,
    homeownerStatus,
    recommendedAction: getRecommendedAction(alertSeverity),
    companySummary,
    homeownerSummary: getHomeownerSummary(homeownerStatus),
    explanation,
    safeNotice: SAFE_NOTICE,
  };
}
