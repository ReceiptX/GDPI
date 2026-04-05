import { getRedisClient } from "@/lib/redis";
import {
  hasSupabaseRestConfig,
  selectSupabaseRows,
  upsertSupabaseRow,
} from "@/lib/supabase-rest";
import {
  DoorFaxDoorRecord,
  DoorFaxEventRecord,
  DoorFaxIdentityInput,
  DoorFaxLink,
  DoorFaxPropertyRecord,
  DoorFaxTimeline,
} from "@/types";

type DoorFaxResolveInput = DoorFaxIdentityInput & {
  installerCompanyId?: string;
  customerName?: string;
  monitoredAssetLabel?: string;
  sourceHint?: string;
};

type DoorFaxEventInput = {
  doorId: string;
  propertyId: string;
  sourceType:
    | "balance_check"
    | "tech_submission"
    | "springsight_device"
    | "springsight_analysis"
    | "model_event";
  sourceRecordId: string;
  title: string;
  summary: string;
  payload?: Record<string, unknown>;
};

type PropertyRow = {
  id: string;
  property_key: string;
  property_label: string;
  property_address: string | null;
  city_state: string | null;
  contact_name: string | null;
  contact_email: string | null;
  created_at: string;
  updated_at: string;
};

type DoorRow = {
  id: string;
  door_number: string;
  property_id: string;
  canonical_key: string;
  property_label: string;
  door_label: string;
  installer_company_id: string | null;
  customer_name: string | null;
  monitored_asset_label: string | null;
  created_at: string;
  updated_at: string;
  last_seen_at: string;
};

type EventRow = {
  id: string;
  door_id: string;
  property_id: string;
  source_type: string;
  source_record_id: string;
  title: string;
  summary: string;
  payload: Record<string, unknown> | null;
  created_at: string;
};

const memoryProperties = new Map<string, DoorFaxPropertyRecord>();
const memoryDoors = new Map<string, DoorFaxDoorRecord>();
const memoryEvents = new Map<string, EventRow>();
const memoryPropertyByKey = new Map<string, string>();
const memoryDoorByCanonicalKey = new Map<string, string>();
const memoryDoorByNumber = new Map<string, string>();
const memoryDoorEvents = new Map<string, string[]>();

function makeId(prefix: string) {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function makeDoorNumber() {
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `GGD-${Date.now().toString().slice(-8)}-${suffix}`;
}

function normalizeText(value: string | undefined) {
  return (value || "").trim().replace(/\s+/g, " ");
}

function slug(value: string) {
  return normalizeText(value).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function derivePropertyLabel(input: DoorFaxResolveInput) {
  return (
    normalizeText(input.propertyLabel) ||
    normalizeText(input.propertyAddress) ||
    normalizeText(input.cityState) ||
    "Unclaimed property"
  );
}

function deriveDoorLabel(input: DoorFaxResolveInput) {
  return (
    normalizeText(input.doorLabel) ||
    normalizeText(input.monitoredAssetLabel) ||
    "Main door"
  );
}

function buildPropertyKey(input: DoorFaxResolveInput) {
  const address = slug(input.propertyAddress || "");
  const cityState = slug(input.cityState || "");
  const propertyLabel = slug(input.propertyLabel || "");
  if (address) {
    return `address:${address}${cityState ? `:${cityState}` : ""}`;
  }
  if (propertyLabel) {
    return `label:${propertyLabel}${cityState ? `:${cityState}` : ""}`;
  }
  return `provisional:${makeId("dfproperty")}`;
}

function isProvisionalPropertyKey(propertyKey: string) {
  return propertyKey.startsWith("provisional:");
}

function buildCanonicalKey(propertyKey: string, doorLabel: string) {
  if (isProvisionalPropertyKey(propertyKey)) {
    return `${propertyKey}|door:${slug(doorLabel) || "main-door"}`;
  }
  return `${propertyKey}|door:${slug(doorLabel) || "main-door"}`;
}

function propertyByKeyRedisKey(propertyKey: string) {
  return `doorfax:property-key:${propertyKey}`;
}

function propertyRedisKey(id: string) {
  return `doorfax:property:${id}`;
}

function doorByCanonicalKeyRedisKey(canonicalKey: string) {
  return `doorfax:door-key:${canonicalKey}`;
}

function doorByNumberRedisKey(doorNumber: string) {
  return `doorfax:door-number:${doorNumber}`;
}

function doorRedisKey(id: string) {
  return `doorfax:door:${id}`;
}

function eventRedisKey(id: string) {
  return `doorfax:event:${id}`;
}

function doorEventsRedisKey(doorId: string) {
  return `doorfax:door:${doorId}:events`;
}

function mapPropertyRow(row: PropertyRow): DoorFaxPropertyRecord {
  return {
    id: row.id,
    propertyKey: row.property_key,
    propertyLabel: row.property_label,
    propertyAddress: row.property_address || undefined,
    cityState: row.city_state || undefined,
    contactName: row.contact_name || undefined,
    contactEmail: row.contact_email || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPropertyRecordToRow(record: DoorFaxPropertyRecord): PropertyRow {
  return {
    id: record.id,
    property_key: record.propertyKey,
    property_label: record.propertyLabel,
    property_address: record.propertyAddress || null,
    city_state: record.cityState || null,
    contact_name: record.contactName || null,
    contact_email: record.contactEmail || null,
    created_at: record.createdAt,
    updated_at: record.updatedAt,
  };
}

function mapDoorRow(row: DoorRow): DoorFaxDoorRecord {
  return {
    id: row.id,
    doorNumber: row.door_number,
    propertyId: row.property_id,
    canonicalKey: row.canonical_key,
    propertyLabel: row.property_label,
    doorLabel: row.door_label,
    installerCompanyId: row.installer_company_id || undefined,
    customerName: row.customer_name || undefined,
    monitoredAssetLabel: row.monitored_asset_label || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastSeenAt: row.last_seen_at,
  };
}

function mapDoorRecordToRow(record: DoorFaxDoorRecord): DoorRow {
  return {
    id: record.id,
    door_number: record.doorNumber,
    property_id: record.propertyId,
    canonical_key: record.canonicalKey,
    property_label: record.propertyLabel,
    door_label: record.doorLabel,
    installer_company_id: record.installerCompanyId || null,
    customer_name: record.customerName || null,
    monitored_asset_label: record.monitoredAssetLabel || null,
    created_at: record.createdAt,
    updated_at: record.updatedAt,
    last_seen_at: record.lastSeenAt,
  };
}

async function getPropertyByKey(propertyKey: string) {
  if (hasSupabaseRestConfig()) {
    const rows = await selectSupabaseRows<PropertyRow>("door_fax_properties", {
      select: "*",
      property_key: `eq.${propertyKey}`,
      limit: 1,
    });
    return rows[0] ? mapPropertyRow(rows[0]) : null;
  }

  const redis = getRedisClient();
  if (redis) {
    const propertyId = await redis.get(propertyByKeyRedisKey(propertyKey));
    if (!propertyId) {
      return null;
    }
    const raw = await redis.get(propertyRedisKey(String(propertyId)));
    if (!raw || typeof raw !== "string") {
      return null;
    }
    return JSON.parse(raw) as DoorFaxPropertyRecord;
  }

  const propertyId = memoryPropertyByKey.get(propertyKey);
  return propertyId ? memoryProperties.get(propertyId) || null : null;
}

async function getPropertyById(id: string) {
  if (hasSupabaseRestConfig()) {
    const rows = await selectSupabaseRows<PropertyRow>("door_fax_properties", {
      select: "*",
      id: `eq.${id}`,
      limit: 1,
    });
    return rows[0] ? mapPropertyRow(rows[0]) : null;
  }

  const redis = getRedisClient();
  if (redis) {
    const raw = await redis.get(propertyRedisKey(id));
    if (!raw || typeof raw !== "string") {
      return null;
    }
    return JSON.parse(raw) as DoorFaxPropertyRecord;
  }

  return memoryProperties.get(id) || null;
}

async function saveProperty(record: DoorFaxPropertyRecord) {
  if (hasSupabaseRestConfig()) {
    await upsertSupabaseRow<PropertyRow>(
      "door_fax_properties",
      mapPropertyRecordToRow(record),
      "id",
    );
    return;
  }

  const redis = getRedisClient();
  if (redis) {
    await redis.set(propertyRedisKey(record.id), JSON.stringify(record));
    await redis.set(propertyByKeyRedisKey(record.propertyKey), record.id);
    return;
  }

  memoryProperties.set(record.id, record);
  memoryPropertyByKey.set(record.propertyKey, record.id);
}

async function getDoorByCanonicalKey(canonicalKey: string) {
  if (hasSupabaseRestConfig()) {
    const rows = await selectSupabaseRows<DoorRow>("door_fax_doors", {
      select: "*",
      canonical_key: `eq.${canonicalKey}`,
      limit: 1,
    });
    return rows[0] ? mapDoorRow(rows[0]) : null;
  }

  const redis = getRedisClient();
  if (redis) {
    const doorId = await redis.get(doorByCanonicalKeyRedisKey(canonicalKey));
    if (!doorId) {
      return null;
    }
    const raw = await redis.get(doorRedisKey(String(doorId)));
    if (!raw || typeof raw !== "string") {
      return null;
    }
    return JSON.parse(raw) as DoorFaxDoorRecord;
  }

  const doorId = memoryDoorByCanonicalKey.get(canonicalKey);
  return doorId ? memoryDoors.get(doorId) || null : null;
}

async function getDoorByNumber(doorNumber: string) {
  if (hasSupabaseRestConfig()) {
    const rows = await selectSupabaseRows<DoorRow>("door_fax_doors", {
      select: "*",
      door_number: `eq.${doorNumber}`,
      limit: 1,
    });
    return rows[0] ? mapDoorRow(rows[0]) : null;
  }

  const redis = getRedisClient();
  if (redis) {
    const doorId = await redis.get(doorByNumberRedisKey(doorNumber));
    if (!doorId) {
      return null;
    }
    const raw = await redis.get(doorRedisKey(String(doorId)));
    if (!raw || typeof raw !== "string") {
      return null;
    }
    return JSON.parse(raw) as DoorFaxDoorRecord;
  }

  const doorId = memoryDoorByNumber.get(doorNumber);
  return doorId ? memoryDoors.get(doorId) || null : null;
}

async function saveDoor(record: DoorFaxDoorRecord) {
  if (hasSupabaseRestConfig()) {
    await upsertSupabaseRow<DoorRow>("door_fax_doors", mapDoorRecordToRow(record), "id");
    return;
  }

  const redis = getRedisClient();
  if (redis) {
    await redis.set(doorRedisKey(record.id), JSON.stringify(record));
    await redis.set(doorByCanonicalKeyRedisKey(record.canonicalKey), record.id);
    await redis.set(doorByNumberRedisKey(record.doorNumber), record.id);
    return;
  }

  memoryDoors.set(record.id, record);
  memoryDoorByCanonicalKey.set(record.canonicalKey, record.id);
  memoryDoorByNumber.set(record.doorNumber, record.id);
}

async function saveEvent(record: EventRow) {
  if (hasSupabaseRestConfig()) {
    await upsertSupabaseRow<EventRow>("door_fax_events", record, "id");
    return;
  }

  const redis = getRedisClient();
  if (redis) {
    await redis.set(eventRedisKey(record.id), JSON.stringify(record));
    await redis.lrem(doorEventsRedisKey(record.door_id), 0, record.id).catch(() => undefined);
    await redis.lpush(doorEventsRedisKey(record.door_id), record.id);
    await redis.ltrim(doorEventsRedisKey(record.door_id), 0, 99);
    return;
  }

  memoryEvents.set(record.id, record);
  const current = memoryDoorEvents.get(record.door_id) || [];
  memoryDoorEvents.set(
    record.door_id,
    [record.id, ...current.filter((id) => id !== record.id)].slice(0, 100),
  );
}

function buildDoorFaxLink(property: DoorFaxPropertyRecord, door: DoorFaxDoorRecord): DoorFaxLink {
  return {
    propertyId: property.id,
    doorId: door.id,
    doorNumber: door.doorNumber,
    propertyLabel: property.propertyLabel,
    doorLabel: door.doorLabel,
  };
}

function mapEventRow(row: EventRow): DoorFaxEventRecord {
  return {
    id: row.id,
    doorId: row.door_id,
    propertyId: row.property_id,
    sourceType: row.source_type as DoorFaxEventRecord["sourceType"],
    sourceRecordId: row.source_record_id,
    title: row.title,
    summary: row.summary,
    payload: row.payload || undefined,
    createdAt: row.created_at,
  };
}

async function listDoorEvents(doorId: string, limit = 100) {
  if (hasSupabaseRestConfig()) {
    const rows = await selectSupabaseRows<EventRow>("door_fax_events", {
      select: "*",
      door_id: `eq.${doorId}`,
      order: "created_at.desc",
      limit,
    });
    return rows.map(mapEventRow);
  }

  const redis = getRedisClient();
  if (redis) {
    const ids = await redis.lrange(doorEventsRedisKey(doorId), 0, limit - 1);
    const events: DoorFaxEventRecord[] = [];
    for (const id of ids) {
      const raw = await redis.get(eventRedisKey(String(id)));
      if (!raw || typeof raw !== "string") {
        continue;
      }
      events.push(mapEventRow(JSON.parse(raw) as EventRow));
    }
    return events.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }

  const indexedIds = memoryDoorEvents.get(doorId) || [];
  const events = indexedIds.length
    ? indexedIds
        .map((id) => memoryEvents.get(id))
        .filter((row): row is EventRow => Boolean(row))
        .map(mapEventRow)
    : [...memoryEvents.values()]
        .filter((row) => row.door_id === doorId)
        .map(mapEventRow);
  return events
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .slice(0, limit);
}

function buildSourceCounts(events: DoorFaxEventRecord[]) {
  return {
    balanceChecks: events.filter((event) => event.sourceType === "balance_check").length,
    techSubmissions: events.filter((event) => event.sourceType === "tech_submission").length,
    springSightDevices: events.filter((event) => event.sourceType === "springsight_device").length,
    springSightAnalyses: events.filter((event) => event.sourceType === "springsight_analysis").length,
    modelEvents: events.filter((event) => event.sourceType === "model_event").length,
  };
}

export async function resolveDoorFaxRecord(input: DoorFaxResolveInput): Promise<DoorFaxLink> {
  const now = new Date().toISOString();
  const propertyKey = buildPropertyKey(input);
  const propertyLabel = derivePropertyLabel(input);
  const doorLabel = deriveDoorLabel(input);
  const canonicalKey = buildCanonicalKey(propertyKey, doorLabel);

  let property = await getPropertyByKey(propertyKey);
  if (!property) {
    property = {
      id: makeId("dfp"),
      propertyKey,
      propertyLabel,
      propertyAddress: normalizeText(input.propertyAddress) || undefined,
      cityState: normalizeText(input.cityState) || undefined,
      contactName: normalizeText(input.contactName) || undefined,
      contactEmail: normalizeText(input.contactEmail) || undefined,
      createdAt: now,
      updatedAt: now,
    };
  } else {
    property = {
      ...property,
      propertyLabel: property.propertyLabel || propertyLabel,
      propertyAddress: property.propertyAddress || normalizeText(input.propertyAddress) || undefined,
      cityState: property.cityState || normalizeText(input.cityState) || undefined,
      contactName: property.contactName || normalizeText(input.contactName) || undefined,
      contactEmail: property.contactEmail || normalizeText(input.contactEmail) || undefined,
      updatedAt: now,
    };
  }
  await saveProperty(property);

  let door = await getDoorByCanonicalKey(canonicalKey);
  if (!door) {
    door = {
      id: makeId("dfd"),
      doorNumber: makeDoorNumber(),
      propertyId: property.id,
      canonicalKey,
      propertyLabel: property.propertyLabel,
      doorLabel,
      installerCompanyId: normalizeText(input.installerCompanyId) || undefined,
      customerName: normalizeText(input.customerName) || undefined,
      monitoredAssetLabel: normalizeText(input.monitoredAssetLabel) || undefined,
      createdAt: now,
      updatedAt: now,
      lastSeenAt: now,
    };
  } else {
    door = {
      ...door,
      propertyId: property.id,
      propertyLabel: property.propertyLabel || door.propertyLabel,
      doorLabel: door.doorLabel || doorLabel,
      installerCompanyId: door.installerCompanyId || normalizeText(input.installerCompanyId) || undefined,
      customerName: door.customerName || normalizeText(input.customerName) || undefined,
      monitoredAssetLabel:
        door.monitoredAssetLabel || normalizeText(input.monitoredAssetLabel) || undefined,
      updatedAt: now,
      lastSeenAt: now,
    };
  }
  await saveDoor(door);

  return buildDoorFaxLink(property, door);
}

export async function appendDoorFaxEvent(input: DoorFaxEventInput) {
  const record: EventRow = {
    id: makeId("dfe"),
    door_id: input.doorId,
    property_id: input.propertyId,
    source_type: input.sourceType,
    source_record_id: input.sourceRecordId,
    title: input.title,
    summary: input.summary,
    payload: input.payload || null,
    created_at: new Date().toISOString(),
  };
  await saveEvent(record);
}

export async function appendDoorFaxModelEvent(doorNumber: string, input: Omit<DoorFaxEventInput, "doorId" | "propertyId" | "sourceType">) {
  const timeline = await getDoorFaxTimeline(doorNumber);
  if (!timeline) {
    throw new Error(`Door Fax record not found for ${doorNumber}`);
  }
  await appendDoorFaxEvent({
    doorId: timeline.door.id,
    propertyId: timeline.property.id,
    sourceType: "model_event",
    ...input,
  });
}

export async function getDoorFaxTimeline(doorNumber: string): Promise<DoorFaxTimeline | null> {
  const normalizedDoorNumber = normalizeText(doorNumber);
  if (!normalizedDoorNumber) {
    return null;
  }

  const door = await getDoorByNumber(normalizedDoorNumber);
  if (!door) {
    return null;
  }

  const property = await getPropertyById(door.propertyId);
  if (!property) {
    return null;
  }

  const events = await listDoorEvents(door.id, 100);
  return {
    link: buildDoorFaxLink(property, door),
    property,
    door,
    events,
    sourceCounts: buildSourceCounts(events),
  };
}
