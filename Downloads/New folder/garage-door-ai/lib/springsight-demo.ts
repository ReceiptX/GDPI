import {
  SpringSightAlertRecord,
  SpringSightAnalysisRecord,
  SpringSightDashboardData,
  SpringSightDeviceRecord,
  SpringSightHomeownerView,
} from "@/types";

const COMPANY_NAME = "GarageGuard AI Pilot";

const baseDevices: SpringSightDeviceRecord[] = [
  {
    id: "ssm_demo_001",
    serialNumber: "SSM-1001",
    installerCompanyId: "gg-demo",
    installerCompanyName: COMPANY_NAME,
    technicianName: "M. Ortega",
    customerName: "Parker Residence",
    propertyLabel: "North Phoenix",
    propertyAddress: "2141 W Deer Valley Rd",
    cityState: "Phoenix, AZ",
    homeownerEmail: "parker@example.com",
    monitoredAssetLabel: "Two-car sectional door",
    notes: "Installed spring set 18 months ago.",
    createdAt: "2026-03-20T15:00:00.000Z",
    sourceType: "phase1_video",
    doorHealthScore: 92,
    callbackRiskScore: 18,
    doorHealthLevel: "low",
    callbackRiskLevel: "low",
    homeownerStatus: "looks_normal",
    trendDirection: "stable",
    latestAlertSeverity: "monitor",
    latestAlertTitle: "Looks normal",
    latestAlertAt: "2026-03-31T14:25:00.000Z",
    lastAnalysisAt: "2026-03-31T14:25:00.000Z",
    recommendedAction: "Keep monitoring the next operating cycles for changes.",
    unreadAlertCount: 0,
  },
  {
    id: "ssm_demo_002",
    serialNumber: "SSM-1002",
    installerCompanyId: "gg-demo",
    installerCompanyName: COMPANY_NAME,
    technicianName: "J. Nguyen",
    customerName: "Canyon Ridge HOA",
    propertyLabel: "Unit 18",
    propertyAddress: "6014 N 7th Ave",
    cityState: "Phoenix, AZ",
    homeownerEmail: "hoa18@example.com",
    monitoredAssetLabel: "Steel door with opener",
    notes: "Customer reported occasional noise but no failure yet.",
    createdAt: "2026-03-18T17:10:00.000Z",
    sourceType: "phase1_video",
    doorHealthScore: 63,
    callbackRiskScore: 61,
    doorHealthLevel: "high",
    callbackRiskLevel: "high",
    homeownerStatus: "service_recommended",
    trendDirection: "worsening",
    latestAlertSeverity: "schedule_service",
    latestAlertTitle: "Increasing imbalance trend detected",
    latestAlertAt: "2026-03-31T16:10:00.000Z",
    lastAnalysisAt: "2026-03-31T16:10:00.000Z",
    recommendedAction:
      "Schedule service soon and inspect balance, lift symmetry, and abnormal noise sources.",
    unreadAlertCount: 1,
  },
  {
    id: "ssm_demo_003",
    serialNumber: "SSM-1003",
    installerCompanyId: "gg-demo",
    installerCompanyName: COMPANY_NAME,
    technicianName: "S. Alvarez",
    customerName: "Morgan Commercial Storage",
    propertyLabel: "Bay 3",
    propertyAddress: "4432 E University Dr",
    cityState: "Mesa, AZ",
    homeownerEmail: "ops@example.com",
    monitoredAssetLabel: "Commercial insulated door",
    notes: "Recent repeat service complaints.",
    createdAt: "2026-03-15T18:30:00.000Z",
    sourceType: "phase1_video",
    doorHealthScore: 29,
    callbackRiskScore: 91,
    doorHealthLevel: "critical",
    callbackRiskLevel: "critical",
    homeownerStatus: "unsafe_condition",
    trendDirection: "worsening",
    latestAlertSeverity: "unsafe_urgent",
    latestAlertTitle: "Possible unsafe motion pattern detected",
    latestAlertAt: "2026-03-31T17:45:00.000Z",
    lastAnalysisAt: "2026-03-31T17:45:00.000Z",
    recommendedAction:
      "Advise the customer to stop using the door and arrange urgent professional service.",
    unreadAlertCount: 2,
  },
];

const baseAlerts: SpringSightAlertRecord[] = [
  {
    id: "ssa_demo_001",
    deviceId: "ssm_demo_002",
    installerCompanyId: "gg-demo",
    title: "Increasing imbalance trend detected",
    detail:
      "Lift asymmetry and repeated popping events are higher than the last sample. Proactive outreach is recommended before failure.",
    severity: "schedule_service",
    recommendedAction:
      "Schedule service soon and inspect balance, lift symmetry, and abnormal noise sources.",
    homeownerStatus: "service_recommended",
    callbackRiskScore: 61,
    doorHealthScore: 63,
    trendDirection: "worsening",
    read: false,
    createdAt: "2026-03-31T16:10:00.000Z",
  },
  {
    id: "ssa_demo_002",
    deviceId: "ssm_demo_003",
    installerCompanyId: "gg-demo",
    title: "Hard landing detected during closing",
    detail:
      "The most recent sample includes a hard landing event and worsening door health. This is a high callback risk.",
    severity: "high_callback_risk",
    recommendedAction:
      "Prioritize proactive outreach and book a service visit before the customer experiences a failure.",
    homeownerStatus: "service_recommended",
    callbackRiskScore: 84,
    doorHealthScore: 41,
    trendDirection: "worsening",
    read: false,
    createdAt: "2026-03-29T18:25:00.000Z",
  },
  {
    id: "ssa_demo_003",
    deviceId: "ssm_demo_003",
    installerCompanyId: "gg-demo",
    title: "Possible unsafe motion pattern detected",
    detail:
      "Severe uneven lift and impact behavior were detected in the latest sample. Urgent service is recommended.",
    severity: "unsafe_urgent",
    recommendedAction:
      "Advise the customer to stop using the door and arrange urgent professional service.",
    homeownerStatus: "unsafe_condition",
    callbackRiskScore: 91,
    doorHealthScore: 29,
    trendDirection: "worsening",
    read: false,
    createdAt: "2026-03-31T17:45:00.000Z",
  },
];

const baseAnalyses: SpringSightAnalysisRecord[] = [
  {
    id: "ssa_record_001",
    deviceId: "ssm_demo_001",
    installerCompanyId: "gg-demo",
    capturedAt: "2026-03-31T14:25:00.000Z",
    createdAt: "2026-03-31T14:26:00.000Z",
    sourceType: "phase1_video",
    video: {
      maxVerticalDifferencePx: 7,
      normalizedLiftAsymmetry: 0.03,
      twistSeverity: 0.08,
      jerkScore: 0.15,
      smoothnessScore: 0.87,
      varianceScore: 0.12,
    },
    audio: {
      overallSeverity: 0.12,
      screechSeverity: 0.05,
      grindingSeverity: 0.05,
      poppingSeverity: 0.04,
      hardLandingSeverity: 0.05,
      repeatedEventCount: 0,
      events: [],
    },
    fused: {
      doorHealthScore: 92,
      callbackRiskScore: 18,
      doorHealthLevel: "low",
      callbackRiskLevel: "low",
      trendDirection: "stable",
      alertSeverity: "monitor",
      homeownerStatus: "looks_normal",
      recommendedAction: "Keep monitoring the next operating cycles for changes.",
      companySummary: "Monitor this door for the next operating cycles.",
      homeownerSummary: "Door activity looks normal in the most recent sample.",
      explanation: ["Current motion and sound patterns are within the normal watch range."],
      safeNotice:
        "Informational only. Do not adjust springs, torsion hardware, opener force settings, or safety sensors.",
    },
  },
  {
    id: "ssa_record_002",
    deviceId: "ssm_demo_002",
    installerCompanyId: "gg-demo",
    capturedAt: "2026-03-31T16:10:00.000Z",
    createdAt: "2026-03-31T16:12:00.000Z",
    sourceType: "phase1_video",
    video: {
      maxVerticalDifferencePx: 29,
      normalizedLiftAsymmetry: 0.14,
      twistSeverity: 0.41,
      jerkScore: 0.48,
      smoothnessScore: 0.49,
      varianceScore: 0.42,
    },
    audio: {
      overallSeverity: 0.51,
      screechSeverity: 0.16,
      grindingSeverity: 0.22,
      poppingSeverity: 0.63,
      hardLandingSeverity: 0.21,
      repeatedEventCount: 3,
      events: [
        { timestampSec: 1.8, soundType: "popping", severity: 0.54 },
        { timestampSec: 4.2, soundType: "popping", severity: 0.63 },
        { timestampSec: 6.7, soundType: "grinding", severity: 0.38 },
      ],
    },
    fused: {
      doorHealthScore: 63,
      callbackRiskScore: 61,
      doorHealthLevel: "high",
      callbackRiskLevel: "high",
      trendDirection: "worsening",
      alertSeverity: "schedule_service",
      homeownerStatus: "service_recommended",
      recommendedAction:
        "Schedule service soon and inspect balance, lift symmetry, and abnormal noise sources.",
      companySummary: "Increasing imbalance trend detected.",
      homeownerSummary:
        "Service is recommended because the door shows possible wear or abnormal motion.",
      explanation: [
        "Uneven left/right lift is above the watch threshold.",
        "Door motion shows increased jerk or binding.",
        "Repeated popping suggests possible spring or load changes.",
        "The overall health trend is worsening compared with the prior sample.",
      ],
      safeNotice:
        "Informational only. Do not adjust springs, torsion hardware, opener force settings, or safety sensors.",
    },
  },
  {
    id: "ssa_record_003",
    deviceId: "ssm_demo_003",
    installerCompanyId: "gg-demo",
    capturedAt: "2026-03-31T17:45:00.000Z",
    createdAt: "2026-03-31T17:46:00.000Z",
    sourceType: "phase1_video",
    video: {
      maxVerticalDifferencePx: 51,
      normalizedLiftAsymmetry: 0.27,
      twistSeverity: 0.82,
      jerkScore: 0.73,
      smoothnessScore: 0.18,
      varianceScore: 0.69,
    },
    audio: {
      overallSeverity: 0.79,
      screechSeverity: 0.52,
      grindingSeverity: 0.48,
      poppingSeverity: 0.61,
      hardLandingSeverity: 0.84,
      repeatedEventCount: 5,
      events: [
        { timestampSec: 1.1, soundType: "popping", severity: 0.58 },
        { timestampSec: 2.7, soundType: "screeching", severity: 0.52 },
        { timestampSec: 4.5, soundType: "grinding", severity: 0.48 },
        { timestampSec: 7.2, soundType: "banging", severity: 0.81 },
        { timestampSec: 7.4, soundType: "hard_landing", severity: 0.84 },
      ],
    },
    fused: {
      doorHealthScore: 29,
      callbackRiskScore: 91,
      doorHealthLevel: "critical",
      callbackRiskLevel: "critical",
      trendDirection: "worsening",
      alertSeverity: "unsafe_urgent",
      homeownerStatus: "unsafe_condition",
      recommendedAction:
        "Advise the customer to stop using the door and arrange urgent professional service.",
      companySummary: "Possible unsafe motion pattern detected. Immediate company follow-up is recommended.",
      homeownerSummary:
        "Possible unsafe condition detected. Professional service is recommended before further use.",
      explanation: [
        "Uneven left/right lift is above the watch threshold.",
        "Door motion shows increased jerk or binding.",
        "Repeated popping suggests possible spring or load changes.",
        "High-frequency screeching suggests friction or wear.",
        "Hard landing was detected during closing.",
        "The overall health trend is worsening compared with the prior sample.",
      ],
      safeNotice:
        "Informational only. Do not adjust springs, torsion hardware, opener force settings, or safety sensors.",
    },
  },
];

function withCompany<T extends { installerCompanyId: string }>(rows: T[], companyId: string) {
  return rows.map((row) => ({ ...row, installerCompanyId: companyId }));
}

function withCompanyName(rows: SpringSightDeviceRecord[], companyId: string) {
  return rows.map((row) => ({
    ...row,
    installerCompanyId: companyId,
    installerCompanyName: COMPANY_NAME,
  }));
}

export function getSpringSightDemoDashboard(companyId = "gg-demo"): SpringSightDashboardData {
  const devices = withCompanyName(baseDevices, companyId);
  const alerts = withCompany(baseAlerts, companyId);

  return {
    companyId,
    companyName: COMPANY_NAME,
    generatedAt: new Date().toISOString(),
    summary: {
      totalDevices: devices.length,
      unreadAlerts: alerts.filter((alert) => !alert.read).length,
      warningDevices: devices.filter(
        (device) =>
          device.latestAlertSeverity === "contact_customer" ||
          device.latestAlertSeverity === "schedule_service",
      ).length,
      urgentDevices: devices.filter(
        (device) =>
          device.latestAlertSeverity === "high_callback_risk" ||
          device.latestAlertSeverity === "unsafe_urgent",
      ).length,
      highCallbackRiskDevices: devices.filter((device) => device.callbackRiskScore >= 80).length,
      averageDoorHealthScore: Math.round(
        devices.reduce((sum, device) => sum + device.doorHealthScore, 0) / devices.length,
      ),
      averageCallbackRiskScore: Math.round(
        devices.reduce((sum, device) => sum + device.callbackRiskScore, 0) / devices.length,
      ),
    },
    devices,
    alerts,
  };
}

export function getSpringSightDemoHomeownerView(
  deviceId: string,
): SpringSightHomeownerView | null {
  const dashboard = getSpringSightDemoDashboard();
  const device = dashboard.devices.find((entry) => entry.id === deviceId);
  const latestAnalysis = baseAnalyses.find((entry) => entry.deviceId === deviceId);
  if (!device) {
    return null;
  }

  return {
    device,
    recentAlerts: dashboard.alerts.filter((entry) => entry.deviceId === deviceId).slice(0, 5),
    latestAnalysis,
  };
}
