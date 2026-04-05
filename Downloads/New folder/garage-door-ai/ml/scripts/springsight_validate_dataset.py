from __future__ import annotations

import argparse
import csv
from collections import Counter, defaultdict
from pathlib import Path


DATASET_ROOT = Path(__file__).resolve().parent.parent / "datasets" / "springsight"
METADATA_DIR = DATASET_ROOT / "metadata"
INVENTORY_PATH = METADATA_DIR / "clip_inventory.csv"
SPLIT_PATH = METADATA_DIR / "split_manifest.csv"
FRAMES_DIR = DATASET_ROOT / "frames"
AUDIO_DIR = DATASET_ROOT / "audio"
VIDEOS_DIR = DATASET_ROOT / "videos"


def load_csv(path: Path) -> list[dict]:
  if not path.exists():
    return []
  with path.open("r", newline="", encoding="utf-8") as f:
    return list(csv.DictReader(f))


def main():
  parser = argparse.ArgumentParser(description="Validate SpringSight synthetic dataset coverage.")
  parser.add_argument("--dataset", default=str(DATASET_ROOT), help="Dataset root.")
  args = parser.parse_args()

  dataset_root = Path(args.dataset).resolve()
  inventory = load_csv(dataset_root / "metadata" / "clip_inventory.csv")
  splits = {row["clip_id"]: row["split"] for row in load_csv(dataset_root / "metadata" / "split_manifest.csv")}

  if not inventory:
    print("No inventory found.")
    return

  missing_video = []
  missing_frames = []
  missing_audio = []

  by_split = Counter()
  by_scenario = Counter()

  for row in inventory:
    clip_id = row["clip_id"]
    scenario = row.get("scenario_id") or "unknown"
    by_scenario[scenario] += 1
    split = splits.get(clip_id, row.get("split", ""))
    by_split[split or "unassigned"] += 1

    video_path = dataset_root / row["video_path"]
    if not video_path.exists():
      missing_video.append(clip_id)

    frames_dir = dataset_root / "frames" / clip_id
    if not frames_dir.exists() or not any(frames_dir.glob("*.jpg")):
      missing_frames.append(clip_id)

    audio_path = dataset_root / "audio" / f"{clip_id}.wav"
    if row.get("has_audio", "false").lower() in ("true", "1", "yes") and not audio_path.exists():
      missing_audio.append(clip_id)

  print("=== SpringSight synthetic dataset validation ===")
  print(f"Inventory rows: {len(inventory)}")
  print("By split:", dict(by_split))
  print("By scenario:", dict(by_scenario))
  if missing_video:
    print(f"Missing videos ({len(missing_video)}): {', '.join(missing_video)}")
  if missing_frames:
    print(f"Missing frames ({len(missing_frames)}): {', '.join(missing_frames)}")
  if missing_audio:
    print(f"Missing audio ({len(missing_audio)}): {', '.join(missing_audio)}")


if __name__ == "__main__":
  main()
