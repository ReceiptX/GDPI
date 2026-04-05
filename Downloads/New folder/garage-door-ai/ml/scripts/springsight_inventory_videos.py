from __future__ import annotations

import argparse
import csv
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Tuple

import cv2


DATASET_ROOT = Path(__file__).resolve().parent.parent / "datasets" / "springsight"
VIDEOS_DIR = DATASET_ROOT / "videos"
METADATA_DIR = DATASET_ROOT / "metadata"
INVENTORY_PATH = METADATA_DIR / "clip_inventory.csv"


def list_videos() -> List[Path]:
  return sorted([p for p in VIDEOS_DIR.glob("*.mp4") if p.is_file()])


def get_duration_sec(video_path: Path) -> float:
  capture = cv2.VideoCapture(str(video_path))
  try:
    fps = capture.get(cv2.CAP_PROP_FPS) or 0
    frame_count = capture.get(cv2.CAP_PROP_FRAME_COUNT) or 0
    if fps > 0:
      return round(frame_count / fps, 3)
    return 0.0
  finally:
    capture.release()


def load_existing() -> List[dict]:
  if not INVENTORY_PATH.exists():
    return []
  with INVENTORY_PATH.open("r", newline="", encoding="utf-8") as f:
    reader = csv.DictReader(f)
    return list(reader)


def merge_entries(existing: List[dict], new_rows: List[dict]) -> List[dict]:
  merged = {row["clip_id"]: row for row in existing}
  for row in new_rows:
    merged[row["clip_id"]] = row
  return list(merged.values())


def build_row(video_path: Path) -> Tuple[str, dict]:
  clip_id = video_path.stem
  duration = get_duration_sec(video_path)
  now_iso = datetime.now(timezone.utc).isoformat()
  row = {
    "clip_id": clip_id,
    "scenario_id": "",
    "prompt_id": "",
    "video_path": str(video_path.relative_to(DATASET_ROOT)),
    "duration_sec": f"{duration:.3f}",
    "has_audio": "unknown",
    "split": "",
    "generated_at": now_iso,
    "notes": "",
  }
  return clip_id, row


def write_inventory(rows: List[dict]):
  METADATA_DIR.mkdir(parents=True, exist_ok=True)
  fieldnames = [
    "clip_id",
    "scenario_id",
    "prompt_id",
    "video_path",
    "duration_sec",
    "has_audio",
    "split",
    "generated_at",
    "notes",
  ]
  with INVENTORY_PATH.open("w", newline="", encoding="utf-8") as f:
    writer = csv.DictWriter(f, fieldnames=fieldnames)
    writer.writeheader()
    for row in sorted(rows, key=lambda r: r["clip_id"]):
      writer.writerow(row)


def main():
  parser = argparse.ArgumentParser(description="Index synthetic SpringSight videos.")
  parser.add_argument("--videos", default=str(VIDEOS_DIR), help="Directory containing MP4 clips.")
  args = parser.parse_args()

  global VIDEOS_DIR
  VIDEOS_DIR = Path(args.videos).resolve()

  videos = list_videos()
  if not videos:
    print("No videos found.")
    return

  existing = load_existing()
  new_rows = []
  for video in videos:
    clip_id, row = build_row(video)
    new_rows.append(row)
    print(f"Indexed {clip_id} ({row['duration_sec']}s)")

  merged = merge_entries(existing, new_rows)
  write_inventory(merged)
  print(f"Wrote inventory to {INVENTORY_PATH}")


if __name__ == "__main__":
  main()
