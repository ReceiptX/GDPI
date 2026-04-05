import { promises as fs } from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { SpringSightDatasetStats } from "@/types";
import { trackError } from "@/lib/telemetry";

export const runtime = "nodejs";

const datasetRoot = path.join(process.cwd(), "ml", "datasets", "springsight");
const inventoryPath = path.join(datasetRoot, "metadata", "clip_inventory.csv");
const splitPath = path.join(datasetRoot, "metadata", "split_manifest.csv");

async function readCsv(filePath: string): Promise<string[][]> {
  try {
    const raw = await fs.readFile(filePath, "utf-8");
    return raw
      .trim()
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => line.split(","));
  } catch {
    return [];
  }
}

function parseInventory(rows: string[][]) {
  if (!rows.length) return [];
  const [header, ...rest] = rows;
  const cols = header;
  return rest.map((line) => {
    const row: Record<string, string> = {};
    line.forEach((value, idx) => {
      row[cols[idx]] = value;
    });
    return row;
  });
}

async function computeStats(): Promise<SpringSightDatasetStats> {
  const inventoryRows = parseInventory(await readCsv(inventoryPath));
  const splitRows = parseInventory(await readCsv(splitPath));
  const splitMap = splitRows.reduce<Record<string, string>>((acc, row) => {
    if (row.clip_id) acc[row.clip_id] = row.split || "";
    return acc;
  }, {});

  const splits: Record<string, number> = {};
  const scenarios: Record<string, number> = {};
  const missingVideo: string[] = [];
  const missingFrames: string[] = [];
  const missingAudio: string[] = [];

  for (const row of inventoryRows) {
    const clipId = row.clip_id;
    const scenarioId = row.scenario_id || "unknown";
    scenarios[scenarioId] = (scenarios[scenarioId] || 0) + 1;
    const split = splitMap[clipId] || row.split || "unassigned";
    splits[split] = (splits[split] || 0) + 1;

    const videoPath = path.join(datasetRoot, row.video_path || "");
    const framesDir = path.join(datasetRoot, "frames", clipId);
    const audioPath = path.join(datasetRoot, "audio", `${clipId}.wav`);

    if (!(await fileExists(videoPath))) missingVideo.push(clipId);
    if (!(await dirHasJpg(framesDir))) missingFrames.push(clipId);
    const wantsAudio = (row.has_audio || "").toLowerCase() in { true: true, yes: true, "1": true };
    if (wantsAudio && !(await fileExists(audioPath))) missingAudio.push(clipId);
  }

  return {
    totalClips: inventoryRows.length,
    splits,
    scenarios,
    missing: { video: missingVideo, frames: missingFrames, audio: missingAudio },
    files: {
      clipInventory: inventoryRows.length > 0,
      splitManifest: splitRows.length > 0,
    },
  };
}

async function fileExists(p: string) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

async function dirHasJpg(dirPath: string) {
  try {
    const entries = await fs.readdir(dirPath);
    return entries.some((name) => name.toLowerCase().endsWith(".jpg"));
  } catch {
    return false;
  }
}

export async function GET() {
  try {
    const stats = await computeStats();
    return NextResponse.json(stats);
  } catch (err) {
    await trackError("springsight-dataset-stats", err, {
      route: "GET /api/springsight/dataset/stats",
    });
    return NextResponse.json({ error: "Could not load dataset stats" }, { status: 500 });
  }
}
