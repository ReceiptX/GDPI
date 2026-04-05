import { getRedisClient } from "@/lib/redis";
import { appendDoorFaxEvent, resolveDoorFaxRecord } from "@/lib/door-fax";
import { notifySpringSightAlert } from "@/lib/springsight-alert-notify";
import {
  hasSupabaseRestConfig,
  patchSupabaseRows,
  selectSupabaseRows,
  upsertSupabaseRow,
} from "@/lib/supabase-rest";
import { scoreSpringSightAnalysis } from "@/lib/springsight-scoring";
import {
  getSpringSightDemoDashboard,
  getSpringSightDemoHomeownerView,
} from "@/lib/springsight-demo";
import { trackInfo } from "@/lib/telemetry";
import {
  SpringSightAlertRecord,
  SpringSightAlertSeverity,
  SpringSightAnalysisRecord,
  SpringSightAnalysisUploadInput,
  SpringSightDashboardData,
  SpringSightDeviceRecord,
  SpringSightDeviceRegistrationInput,
  SpringSightHomeownerView,
} from "@/types";

const DEVICE_LIMIT = Number(process.env.SPRINGSIGHT_DEVICE_LIMIT || 500);
const ALERT_LIMIT = Number(process.env.SPRINGSIGHT_ALERT_LIMIT || 1000);
const ANALYSIS_LIMIT = Number(process.env.SPRINGSIGHT_ANALYSIS_LIMIT || 365);

const memoryDevices = new Map<string, SpringSightDeviceRecord>();
const memoryAlerts = new Map<string, SpringSightAlertRecord>();
const memoryAnalyses = new Map<string, SpringSightAnalysisRecord>();
const memoryCompanyDevices = new Map<string, string[]>();
const memoryCompanyAlerts = new Map<string, string[]>();
const memoryDeviceAnalyses = new Map<string, string[]>();

type DeviceRow = {
  id: string;
  serial_number: string;
  installer_company_id: string;
  installer_company_name: string;
  technician_name: string;
  customer_name: string;
  property_label: string;
  property_address: string;
  city_state: string;
  homeowner_email: string | null;
  monitored_asset_label: string | null;
  notes: string | null;
  door_fax_property_id: string | null;
  door_fax_door_id: string | null;
  door_fax_door_number: string | null;
  door_fax_property_label: string | null;
  door_fax_door_label: string | null;
  source_type: SpringSightDeviceRecord["sourceType"];
  door_health_score: number;
  callback_risk_score: number;
  door_health_level: SpringSightDeviceRecord["doorHealthLevel"];
  callback_risk_level: SpringSightDeviceRecord["callbackRiskLevel"];
  homeowner_status: SpringSightDeviceRecord["homeownerStatus"];
  trend_direction: SpringSightDeviceRecord["trendDirection"];
  latest_alert_severity: SpringSightAlertSeverity;
  latest_alert_title: string;
  latest_alert_at: string | null;
  last_analysis_at: string | null;
  recommended_action: string;
  unread_alert_count: number;
  created_at: string;
};

type AnalysisRow = {
  id: string;
  device_id: string;
  installer_company_id: string;
  source_type: SpringSightAnalysisRecord["sourceType"];
  captured_at: string;
  video_metrics: SpringSightAnalysisRecord["video"];
  audio_metrics: SpringSightAnalysisRecord["audio"];
  fused_result: SpringSightAnalysisRecord["fused"];
  created_at: string;
};

type AlertRow = {
  id: string;
  device_id: string;
  installer_company_id: string;
  title: string;
  detail: string;
  severity: SpringSightAlertSeverity;
  recommended_action: string;
  homeowner_status: SpringSightAlertRecord["homeownerStatus"];
  callback_risk_score: number;
  door_health_score: number;
  trend_direction: SpringSightAlertRecord["trendDirection"];
  read: boolean;
  created_at: string;
};

function makeId(prefix: string) {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function deviceKey(id: string) {
  return `springsight:device:${id}`;
}

function analysisKey(id: string) {
  return `springsight:analysis:${id}`;
}

function alertKey(id: string) {
  return `springsight:alert:${id}`;
}

function companyDevicesKey(companyId: string) {
  return `springsight:company:${companyId}:devices`;
}

function companyAlertsKey(companyId: string) {
  return `springsight:company:${companyId}:alerts`;
}

function deviceAnalysesKey(deviceId: string) {
  return `springsight:device:${deviceId}:analyses`;
}

function parseJson<T>(raw: unknown) {
  if (!raw) {
    return null;
  }
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }
  if (typeof raw === "object") {
    return raw as T;
  }
  return null;
}

function upsertIndex(map: Map<string, string[]>, key: string, id: string, limit: number) {
  const current = map.get(key) || [];
  const next = [id, ...current.filter((entry) => entry !== id)].slice(0, limit);
  map.set(key, next);
}

function sortDevices(rows: SpringSightDeviceRecord[]) {
  return rows.sort(
    (left, right) =>
      (right.latestAlertAt || right.lastAnalysisAt || right.createdAt).localeCompare(
        left.latestAlertAt || left.lastAnalysisAt || left.createdAt,
      ),
  );
}

function sortAlerts(rows: SpringSightAlertRecord[]) {
  return rows.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

function mapDeviceRecordToRow(record: SpringSightDeviceRecord): DeviceRow {
  return {
    id: record.id,
    serial_number: record.serialNumber,
    installer_company_id: record.installerCompanyId,
    installer_company_name: record.installerCompanyName,
    technician_name: record.technicianName,
    customer_name: record.customerName,
    property_label: record.propertyLabel,
    property_address: record.propertyAddress,
    city_state: record.cityState,
    homeowner_email: record.homeownerEmail || null,
    monitored_asset_label: record.monitoredAssetLabel || null,
    notes: record.notes || null,
    door_fax_property_id: record.doorFax?.propertyId || null,
    door_fax_door_id: record.doorFax?.doorId || null,
    door_fax_door_number: record.doorFax?.doorNumber || null,
    door_fax_property_label: record.doorFax?.propertyLabel || null,
    door_fax_door_label: record.doorFax?.doorLabel || null,
    source_type: record.sourceType,
    door_health_score: record.doorHealthScore,
    callback_risk_score: record.callbackRiskScore,
    door_health_level: record.doorHealthLevel,
    callback_risk_level: record.callbackRiskLevel,
    homeowner_status: record.homeownerStatus,
    trend_direction: record.trendDirection,
    latest_alert_severity: record.latestAlertSeverity,
    latest_alert_title: record.latestAlertTitle,
    latest_alert_at: record.latestAlertAt || null,
    last_analysis_at: record.lastAnalysisAt || null,
    recommended_action: record.recommendedAction,
    unread_alert_count: record.unreadAlertCount,
    created_at: record.createdAt,
  };
}

function mapDeviceRow(row: DeviceRow): SpringSightDeviceRecord {
  return {
    id: row.id,
    serialNumber: row.serial_number,
    installerCompanyId: row.installer_company_id,
    installerCompanyName: row.installer_company_name,
    technicianName: row.technician_name,
    customerName: row.customer_name,
    propertyLabel: row.property_label,
    propertyAddress: row.property_address,
    cityState: row.city_state,
    homeownerEmail: row.homeowner_email || undefined,
    monitoredAssetLabel: row.monitored_asset_label || undefined,
    notes: row.notes || undefined,
    doorFax:
      row.door_fax_property_id && row.door_fax_door_id && row.door_fax_door_number
        ? {
            propertyId: row.door_fax_property_id,
            doorId: row.door_fax_door_id,
            doorNumber: row.door_fax_door_number,
            propertyLabel: row.door_fax_property_label || row.property_label,
            doorLabel:
              row.door_fax_door_label ||
              row.monitored_asset_label ||
              "Main door",
          }
        : undefined,
    sourceType: row.source_type,
    doorHealthScore: row.door_health_score,
    callbackRiskScore: row.callback_risk_score,
    doorHealthLevel: row.door_health_level,
    callbackRiskLevel: row.callback_risk_level,
    homeownerStatus: row.homeowner_status,
    trendDirection: row.trend_direction,
    latestAlertSeverity: row.latest_alert_severity,
    latestAlertTitle: row.latest_alert_title,
    latestAlertAt: row.latest_alert_at || undefined,
    lastAnalysisAt: row.last_analysis_at || undefined,
    recommendedAction: row.recommended_action,
    unreadAlertCount: row.unread_alert_count,
    createdAt: row.created_at,
  };
}

function mapAnalysisRecordToRow(record: SpringSightAnalysisRecord): AnalysisRow {
  return {
    id: record.id,
    device_id: record.deviceId,
    installer_company_id: record.installerCompanyId,
    source_type: record.sourceType,
    captured_at: record.capturedAt,
    video_metrics: record.video,
    audio_metrics: record.audio,
    fused_result: record.fused,
    created_at: record.createdAt,
  };
}

function mapAnalysisRow(row: AnalysisRow): SpringSightAnalysisRecord {
  return {
    id: row.id,
    deviceId: row.device_id,
    installerCompanyId: row.installer_company_id,
    sourceType: row.source_type,
    capturedAt: row.captured_at,
    video: row.video_metrics,
    audio: row.audio_metrics,
    fused: row.fused_result,
    createdAt: row.created_at,
  };
}

function mapAlertRecordToRow(record: SpringSightAlertRecord): AlertRow {
  return {
    id: record.id,
    device_id: record.deviceId,
    installer_company_id: record.installerCompanyId,
    title: record.title,
    detail: record.detail,
    severity: record.severity,
    recommended_action: record.recommendedAction,
    homeowner_status: record.homeownerStatus,
    callback_risk_score: record.callbackRiskScore,
    door_health_score: record.doorHealthScore,
    trend_direction: record.trendDirection,
    read: record.read,
    created_at: record.createdAt,
  };
}

function mapAlertRow(row: AlertRow): SpringSightAlertRecord {
  return {
    id: row.id,
    deviceId: row.device_id,
    installerCompanyId: row.installer_company_id,
    title: row.title,
    detail: row.detail,
    severity: row.severity,
    recommendedAction: row.recommended_action,
    homeownerStatus: row.homeowner_status,
    callbackRiskScore: row.callback_risk_score,
    doorHealthScore: row.door_health_score,
    trendDirection: row.trend_direction,
    read: row.read,
    createdAt: row.created_at,
  };
}

async function pushRedisList(key: string, id: string, limit: number) {
  const redis = getRedisClient();
  if (!redis) {
    return false;
  }
  await redis.lrem(key, 0, id).catch(() => undefined);
  await redis.lpush(key, id);
  await redis.ltrim(key, 0, limit - 1);
  return true;
}

async function saveDevice(record: SpringSightDeviceRecord) {
  if (hasSupabaseRestConfig()) {
    await upsertSupabaseRow<DeviceRow>("springsight_devices", mapDeviceRecordToRow(record), "id");
    return;
  }

  const redis = getRedisClient();
  if (redis) {
    await redis.set(deviceKey(record.id), JSON.stringify(record));
    return;
  }
  memoryDevices.set(record.id, record);
}

async function saveAnalysis(record: SpringSightAnalysisRecord) {
  if (hasSupabaseRestConfig()) {
    await upsertSupabaseRow<AnalysisRow>(
      "springsight_analyses",
      mapAnalysisRecordToRow(record),
      "id",
    );
    return;
  }

  const redis = getRedisClient();
  if (redis) {
    await redis.set(analysisKey(record.id), JSON.stringify(record));
    return;
  }
  memoryAnalyses.set(record.id, record);
}

async function saveAlert(record: SpringSightAlertRecord) {
  if (hasSupabaseRestConfig()) {
    await upsertSupabaseRow<AlertRow>("springsight_alerts", mapAlertRecordToRow(record), "id");
    return;
  }

  const redis = getRedisClient();
  if (redis) {
    await redis.set(alertKey(record.id), JSON.stringify(record));
    return;
  }
  memoryAlerts.set(record.id, record);
}

async function getDevice(deviceId: string) {
  if (hasSupabaseRestConfig()) {
    const rows = await selectSupabaseRows<DeviceRow>("springsight_devices", {
      select: "*",
      id: `eq.${deviceId}`,
      limit: 1,
    });
    return rows[0] ? mapDeviceRow(rows[0]) : null;
  }

  const redis = getRedisClient();
  if (redis) {
    return parseJson<SpringSightDeviceRecord>(await redis.get(deviceKey(deviceId)));
  }
  return memoryDevices.get(deviceId) || null;
}

async function getAlert(alertId: string) {
  if (hasSupabaseRestConfig()) {
    const rows = await selectSupabaseRows<AlertRow>("springsight_alerts", {
      select: "*",
      id: `eq.${alertId}`,
      limit: 1,
    });
    return rows[0] ? mapAlertRow(rows[0]) : null;
  }

  const redis = getRedisClient();
  if (redis) {
    return parseJson<SpringSightAlertRecord>(await redis.get(alertKey(alertId)));
  }
  return memoryAlerts.get(alertId) || null;
}

async function getAnalysis(analysisId: string) {
  if (hasSupabaseRestConfig()) {
    const rows = await selectSupabaseRows<AnalysisRow>("springsight_analyses", {
      select: "*",
      id: `eq.${analysisId}`,
      limit: 1,
    });
    return rows[0] ? mapAnalysisRow(rows[0]) : null;
  }

  const redis = getRedisClient();
  if (redis) {
    return parseJson<SpringSightAnalysisRecord>(await redis.get(analysisKey(analysisId)));
  }
  return memoryAnalyses.get(analysisId) || null;
}

async function getListIds(key: string, memoryMap: Map<string, string[]>, limit: number) {
  const redis = getRedisClient();
  if (redis) {
    const ids = await redis.lrange(key, 0, limit - 1);
    return ids.map((id) => String(id));
  }
  return (memoryMap.get(key) || []).slice(0, limit);
}

async function listDeviceAnalyses(deviceId: string, limit = ANALYSIS_LIMIT) {
  if (hasSupabaseRestConfig()) {
    const rows = await selectSupabaseRows<AnalysisRow>("springsight_analyses", {
      select: "*",
      device_id: `eq.${deviceId}`,
      order: "captured_at.desc",
      limit,
    });
    return rows.map(mapAnalysisRow);
  }

  const ids = await getListIds(deviceAnalysesKey(deviceId), memoryDeviceAnalyses, limit);
  const rows: SpringSightAnalysisRecord[] = [];
  for (const id of ids) {
    const analysis = await getAnalysis(id);
    if (analysis) {
      rows.push(analysis);
    }
  }
  return rows.sort((left, right) => right.capturedAt.localeCompare(left.capturedAt));
}

async function listCompanyDevices(companyId: string) {
  if (hasSupabaseRestConfig()) {
    const rows = await selectSupabaseRows<DeviceRow>("springsight_devices", {
      select: "*",
      installer_company_id: `eq.${companyId}`,
      order: "latest_alert_at.desc.nullslast",
      limit: DEVICE_LIMIT,
    });
    return sortDevices(rows.map(mapDeviceRow));
  }

  const ids = await getListIds(companyDevicesKey(companyId), memoryCompanyDevices, DEVICE_LIMIT);
  const rows: SpringSightDeviceRecord[] = [];
  for (const id of ids) {
    const device = await getDevice(id);
    if (device) {
      rows.push(device);
    }
  }
  return sortDevices(rows);
}

export async function listSpringSightAlerts(args: {
  companyId: string;
  unreadOnly?: boolean;
  severity?: SpringSightAlertSeverity;
  limit?: number;
}) {
  if (hasSupabaseRestConfig()) {
    const rows = await selectSupabaseRows<AlertRow>("springsight_alerts", {
      select: "*",
      installer_company_id: `eq.${args.companyId}`,
      ...(args.unreadOnly ? { read: "eq.false" } : {}),
      ...(args.severity ? { severity: `eq.${args.severity}` } : {}),
      order: "created_at.desc",
      limit: args.limit || ALERT_LIMIT,
    });
    return sortAlerts(rows.map(mapAlertRow));
  }

  const ids = await getListIds(
    companyAlertsKey(args.companyId),
    memoryCompanyAlerts,
    args.limit || ALERT_LIMIT,
  );
  const rows: SpringSightAlertRecord[] = [];
  for (const id of ids) {
    const alert = await getAlert(id);
    if (alert) {
      rows.push(alert);
    }
  }

  const filtered = rows.filter((alert) => {
    if (args.unreadOnly && alert.read) {
      return false;
    }
    if (args.severity && alert.severity !== args.severity) {
      return false;
    }
    return true;
  });

  if (!filtered.length && args.companyId === "gg-demo") {
    const demo = getSpringSightDemoDashboard(args.companyId);
    return demo.alerts.filter((alert) => {
      if (args.unreadOnly && alert.read) {
        return false;
      }
      if (args.severity && alert.severity !== args.severity) {
        return false;
      }
      return true;
    });
  }

  return sortAlerts(filtered);
}

function buildDashboardSummary(
  devices: SpringSightDeviceRecord[],
  alerts: SpringSightAlertRecord[],
) {
  const totalDevices = devices.length;
  if (!totalDevices) {
    return {
      totalDevices: 0,
      unreadAlerts: alerts.filter((alert) => !alert.read).length,
      warningDevices: 0,
      urgentDevices: 0,
      highCallbackRiskDevices: 0,
      averageDoorHealthScore: 0,
      averageCallbackRiskScore: 0,
    };
  }

  return {
    totalDevices,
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
      devices.reduce((sum, device) => sum + device.doorHealthScore, 0) / totalDevices,
    ),
    averageCallbackRiskScore: Math.round(
      devices.reduce((sum, device) => sum + device.callbackRiskScore, 0) / totalDevices,
    ),
  };
}

function createLatestAlertTitle(
  severity: SpringSightAlertSeverity,
  companySummary: string,
  homeownerStatus: SpringSightDeviceRecord["homeownerStatus"],
) {
  if (severity === "monitor" && homeownerStatus === "looks_normal") {
    return "Looks normal";
  }
  return companySummary;
}

export async function registerSpringSightDevice(input: SpringSightDeviceRegistrationInput) {
  const createdAt = new Date().toISOString();
  const deviceId = makeId("ssd");
  const serialNumber = `SSM-${Date.now().toString().slice(-6)}`;
  const doorFax = await resolveDoorFaxRecord({
    contactName: input.customerName,
    contactEmail: input.homeownerEmail,
    propertyAddress: input.propertyAddress,
    cityState: input.cityState,
    propertyLabel: input.propertyLabel,
    doorLabel: input.monitoredAssetLabel,
    installerCompanyId: input.installerCompanyId,
    customerName: input.customerName,
    monitoredAssetLabel: input.monitoredAssetLabel,
    sourceHint: "springsight_device",
  });
  const device: SpringSightDeviceRecord = {
    ...input,
    id: deviceId,
    serialNumber,
    createdAt,
    doorFax,
    sourceType: "phase1_video",
    doorHealthScore: 100,
    callbackRiskScore: 0,
    doorHealthLevel: "low",
    callbackRiskLevel: "low",
    homeownerStatus: "looks_normal",
    trendDirection: "stable",
    latestAlertSeverity: "monitor",
    latestAlertTitle: "Looks normal",
    recommendedAction: "Keep monitoring the next operating cycles for changes.",
    unreadAlertCount: 0,
  };

  await saveDevice(device);

  if (!hasSupabaseRestConfig()) {
    const redisPushed = await pushRedisList(
      companyDevicesKey(device.installerCompanyId),
      device.id,
      DEVICE_LIMIT,
    );
    if (!redisPushed) {
      upsertIndex(
        memoryCompanyDevices,
        companyDevicesKey(device.installerCompanyId),
        device.id,
        DEVICE_LIMIT,
      );
    }
  }

  await trackInfo("springsight", "device-registered", {
    deviceId: device.id,
    installerCompanyId: device.installerCompanyId,
    doorNumber: device.doorFax?.doorNumber || null,
    persistence: hasSupabaseRestConfig() ? "supabase" : getRedisClient() ? "redis" : "memory",
  });

  await appendDoorFaxEvent({
    doorId: doorFax.doorId,
    propertyId: doorFax.propertyId,
    sourceType: "springsight_device",
    sourceRecordId: device.id,
    title: "SpringSight device registered",
    summary: `${device.installerCompanyName} / ${device.serialNumber}`,
    payload: {
      installerCompanyId: device.installerCompanyId,
      technicianName: device.technicianName,
      customerName: device.customerName,
      monitoredAssetLabel: device.monitoredAssetLabel || null,
      serialNumber: device.serialNumber,
    },
  });

  return device;
}

export async function uploadSpringSightAnalysis(input: SpringSightAnalysisUploadInput) {
  const device = await getDevice(input.deviceId);
  if (!device) {
    return null;
  }

  const previousAnalyses = await listDeviceAnalyses(device.id, 5);
  const priorAlerts = await listSpringSightAlerts({
    companyId: device.installerCompanyId,
    limit: 25,
  });
  const deviceAlerts = priorAlerts.filter((alert) => alert.deviceId === device.id);

  const fused = scoreSpringSightAnalysis({
    input,
    previousAnalysis: previousAnalyses[0],
    priorAlerts: deviceAlerts,
  });

  const analysis: SpringSightAnalysisRecord = {
    ...input,
    id: makeId("ssa"),
    installerCompanyId: device.installerCompanyId,
    createdAt: new Date().toISOString(),
    fused,
  };
  await saveAnalysis(analysis);

  if (!hasSupabaseRestConfig()) {
    const analysisPushed = await pushRedisList(
      deviceAnalysesKey(device.id),
      analysis.id,
      ANALYSIS_LIMIT,
    );
    if (!analysisPushed) {
      upsertIndex(memoryDeviceAnalyses, deviceAnalysesKey(device.id), analysis.id, ANALYSIS_LIMIT);
    }
  }

  let alert: SpringSightAlertRecord | null = null;
  if (fused.alertSeverity !== "monitor" || fused.homeownerStatus !== "looks_normal") {
    alert = {
      id: makeId("ssalert"),
      deviceId: device.id,
      installerCompanyId: device.installerCompanyId,
      title: fused.companySummary,
      detail: fused.explanation.join(" "),
      severity: fused.alertSeverity,
      recommendedAction: fused.recommendedAction,
      homeownerStatus: fused.homeownerStatus,
      callbackRiskScore: fused.callbackRiskScore,
      doorHealthScore: fused.doorHealthScore,
      trendDirection: fused.trendDirection,
      read: false,
      createdAt: analysis.capturedAt,
    };

    await saveAlert(alert);

    if (!hasSupabaseRestConfig()) {
      const alertPushed = await pushRedisList(
        companyAlertsKey(device.installerCompanyId),
        alert.id,
        ALERT_LIMIT,
      );
      if (!alertPushed) {
        upsertIndex(
          memoryCompanyAlerts,
          companyAlertsKey(device.installerCompanyId),
          alert.id,
          ALERT_LIMIT,
        );
      }
    }
  }

  const unreadAlertCount = alert ? device.unreadAlertCount + 1 : device.unreadAlertCount;
  const updatedDevice: SpringSightDeviceRecord = {
    ...device,
    sourceType: input.sourceType,
    doorHealthScore: fused.doorHealthScore,
    callbackRiskScore: fused.callbackRiskScore,
    doorHealthLevel: fused.doorHealthLevel,
    callbackRiskLevel: fused.callbackRiskLevel,
    homeownerStatus: fused.homeownerStatus,
    trendDirection: fused.trendDirection,
    latestAlertSeverity: fused.alertSeverity,
    latestAlertTitle: createLatestAlertTitle(
      fused.alertSeverity,
      fused.companySummary,
      fused.homeownerStatus,
    ),
    latestAlertAt: analysis.capturedAt,
    lastAnalysisAt: analysis.capturedAt,
    recommendedAction: fused.recommendedAction,
    unreadAlertCount,
  };
  await saveDevice(updatedDevice);

  if (alert) {
    await notifySpringSightAlert({
      device: updatedDevice,
      analysis,
      alert,
    });
  }

  await trackInfo("springsight", "analysis-uploaded", {
    deviceId: device.id,
    callbackRiskScore: fused.callbackRiskScore,
    doorHealthScore: fused.doorHealthScore,
    alertSeverity: fused.alertSeverity,
    sourceType: input.sourceType,
  });

  if (updatedDevice.doorFax) {
    await appendDoorFaxEvent({
      doorId: updatedDevice.doorFax.doorId,
      propertyId: updatedDevice.doorFax.propertyId,
      sourceType: "springsight_analysis",
      sourceRecordId: analysis.id,
      title: "SpringSight analysis recorded",
      summary: `${fused.companySummary} / Door health ${fused.doorHealthScore}`,
      payload: {
        capturedAt: analysis.capturedAt,
        sourceType: analysis.sourceType,
        doorHealthScore: fused.doorHealthScore,
        callbackRiskScore: fused.callbackRiskScore,
        homeownerStatus: fused.homeownerStatus,
        alertSeverity: fused.alertSeverity,
      },
    });
  }

  return { device: updatedDevice, analysis, alert };
}

export async function getSpringSightDashboardData(
  companyId: string,
): Promise<SpringSightDashboardData> {
  const devices = await listCompanyDevices(companyId);
  const alerts = await listSpringSightAlerts({ companyId, limit: 100 });

  if (!devices.length && companyId === "gg-demo") {
    return getSpringSightDemoDashboard(companyId);
  }

  return {
    companyId,
    companyName: devices[0]?.installerCompanyName || "GarageGuard AI",
    generatedAt: new Date().toISOString(),
    summary: buildDashboardSummary(devices, alerts),
    devices,
    alerts,
  };
}

export async function markSpringSightAlertRead(companyId: string, alertId: string) {
  const alert = await getAlert(alertId);
  if (!alert || alert.installerCompanyId !== companyId) {
    return null;
  }

  if (alert.read) {
    return alert;
  }

  const updatedAlert: SpringSightAlertRecord = {
    ...alert,
    read: true,
  };

  if (hasSupabaseRestConfig()) {
    const rows = await patchSupabaseRows<AlertRow>(
      "springsight_alerts",
      { id: `eq.${alertId}` },
      { read: true },
    );
    await saveAlert(rows[0] ? mapAlertRow(rows[0]) : updatedAlert);
  } else {
    await saveAlert(updatedAlert);
  }

  const device = await getDevice(alert.deviceId);
  if (device) {
    await saveDevice({
      ...device,
      unreadAlertCount: Math.max(0, device.unreadAlertCount - 1),
    });
  }

  await trackInfo("springsight", "alert-read", {
    alertId,
    companyId,
  });

  return updatedAlert;
}

export async function getSpringSightHomeownerView(
  deviceId: string,
): Promise<SpringSightHomeownerView | null> {
  const device = await getDevice(deviceId);
  if (!device) {
    return getSpringSightDemoHomeownerView(deviceId);
  }

  const recentAlerts = (
    await listSpringSightAlerts({
      companyId: device.installerCompanyId,
      limit: 50,
    })
  )
    .filter((alert) => alert.deviceId === device.id)
    .slice(0, 5);
  const analyses = await listDeviceAnalyses(device.id, 1);

  return {
    device,
    recentAlerts,
    latestAnalysis: analyses[0],
  };
}
