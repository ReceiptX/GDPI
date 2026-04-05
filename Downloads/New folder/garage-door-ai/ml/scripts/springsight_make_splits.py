from __future__ import annotations

import argparse
import csv
import random
from collections import defaultdict
from pathlib import Path
from typing import Dict, List


DATASET_ROOT = Path(__file__).resolve().parent.parent / "datasets" / "springsight"
METADATA_DIR = DATASET_ROOT / "metadata"
INVENTORY_PATH = METADATA_DIR / "clip_inventory.csv"
SPLIT_PATH = METADATA_DIR / "split_manifest.csv"


def load_inventory() -> List[dict]:
  if not INVENTORY_PATH.exists():
    raise FileNotFoundError(f"Missing inventory {INVENTORY_PATH}")
  with INVENTORY_PATH.open("r", newline="", encoding="utf-8") as f:
    return list(csv.DictReader(f))


def write_splits(rows: List[dict]):
  METADATA_DIR.mkdir(parents=True, exist_ok=True)
  with SPLIT_PATH.open("w", newline="", encoding="utf-8") as f:
    writer = csv.DictWriter(f, fieldnames=["clip_id", "split"])
    writer.writeheader()
    for row in rows:
      writer.writerow(row)


def stratified_split(rows: List[dict], train_ratio=0.7, val_ratio=0.15) -> Dict[str, str]:
  rng = random.Random(42)
  by_scenario = defaultdict(list)
  for row in rows:
    by_scenario[row["scenario_id"]].append(row["clip_id"])

  assignment: Dict[str, str] = {}
  for scenario, clip_ids in by_scenario.items():
    rng.shuffle(clip_ids)
    n = len(clip_ids)
    train_end = max(1, int(n * train_ratio))
    val_end = max(train_end + 1, int(n * (train_ratio + val_ratio)))
    for clip_id in clip_ids[:train_end]:
      assignment[clip_id] = "train"
    for clip_id in clip_ids[train_end:val_end]:
      assignment[clip_id] = "val"
    for clip_id in clip_ids[val_end:]:
      assignment[clip_id] = "test"
  return assignment


def main():
  parser = argparse.ArgumentParser(description="Create train/val/test splits for SpringSight synthetic data.")
  parser.add_argument("--train", type=float, default=0.7, help="Train ratio.")
  parser.add_argument("--val", type=float, default=0.15, help="Val ratio.")
  parser.add_argument("--inventory", default=str(INVENTORY_PATH), help="Path to clip_inventory.csv.")
  args = parser.parse_args()

  global INVENTORY_PATH
  INVENTORY_PATH = Path(args.inventory).resolve()

  rows = load_inventory()
  assignment = stratified_split(rows, train_ratio=args.train, val_ratio=args.val)
  split_rows = [{"clip_id": clip_id, "split": split} for clip_id, split in sorted(assignment.items())]
  write_splits(split_rows)
  print(f"Wrote {len(split_rows)} split rows to {SPLIT_PATH}")


if __name__ == "__main__":
  main()
