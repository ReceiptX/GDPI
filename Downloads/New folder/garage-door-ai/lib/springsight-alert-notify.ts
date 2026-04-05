import {
  SpringSightAlertRecord,
  SpringSightAnalysisRecord,
  SpringSightDeviceRecord,
} from "@/types";
import { trackError, trackInfo } from "@/lib/telemetry";

const SPRINGSIGHT_ALERT_WEBHOOK_URL =
  process.env.SPRINGSIGHT_ALERT_WEBHOOK_URL || "";

function getDashboardUrl(companyId: string) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const url = new URL("/springsight/company", siteUrl);
  url.searchParams.set("company", companyId);
  return url.toString();
}

function getHomeownerUrl(deviceId: string) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const url = new URL("/springsight/homeowner", siteUrl);
  url.searchParams.set("device", deviceId);
  return url.toString();
}

export async function notifySpringSightAlert(args: {
  device: SpringSightDeviceRecord;
  analysis: SpringSightAnalysisRecord;
  alert: SpringSightAlertRecord;
}) {
  if (!SPRINGSIGHT_ALERT_WEBHOOK_URL) {
    return;
  }

  const { device, analysis, alert } = args;
  const payload = {
    event: "springsight_alert_created",
    companyId: device.installerCompanyId,
    companyName: device.installerCompanyName,
    deviceId: device.id,
    serialNumber: device.serialNumber,
    technicianName: device.technicianName,
    customerName: device.customerName,
    propertyLabel: device.propertyLabel,
    propertyAddress: device.propertyAddress,
    cityState: device.cityState,
    capturedAt: analysis.capturedAt,
    alertId: alert.id,
    severity: alert.severity,
    title: alert.title,
    detail: alert.detail,
    recommendedAction: alert.recommendedAction,
    homeownerStatus: alert.homeownerStatus,
    doorHealthScore: alert.doorHealthScore,
    callbackRiskScore: alert.callbackRiskScore,
    trendDirection: alert.trendDirection,
    dashboardUrl: getDashboardUrl(device.installerCompanyId),
    homeownerUrl: getHomeownerUrl(device.id),
    summary: `${device.propertyLabel} is now ${alert.severity} with callback risk ${alert.callbackRiskScore}.`,
  };

  try {
    const response = await fetch(SPRINGSIGHT_ALERT_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`SpringSight alert webhook failed with status ${response.status}`);
    }

    await trackInfo("springsight-alerts", "webhook-sent", {
      alertId: alert.id,
      deviceId: device.id,
      severity: alert.severity,
    });
  } catch (err) {
    await trackError("springsight-alerts", err, {
      stage: "webhook",
      alertId: alert.id,
      deviceId: device.id,
    });
  }
}
