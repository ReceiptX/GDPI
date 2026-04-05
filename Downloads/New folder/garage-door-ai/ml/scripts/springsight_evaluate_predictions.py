from __future__ import annotations

import argparse
import json
from collections import Counter
from pathlib import Path
from typing import Dict, List, Tuple


def load_json(path: Path):
  with path.open("r", encoding="utf-8") as f:
    return json.load(f)


def precision_recall_f1(tp: int, fp: int, fn: int) -> Tuple[float, float, float]:
  precision = tp / (tp + fp) if tp + fp > 0 else 0.0
  recall = tp / (tp + fn) if tp + fn > 0 else 0.0
  if precision + recall == 0:
    return precision, recall, 0.0
  f1 = 2 * precision * recall / (precision + recall)
  return precision, recall, f1


def evaluate(preds: List[dict], gts: List[dict]) -> Dict[str, float]:
  # Expect entries with {clip_id, label}
  gt_by_clip = {row["clip_id"]: row["label"] for row in gts}
  preds_by_clip = {row["clip_id"]: row["label"] for row in preds}

  labels = set(gt_by_clip.values()) | set(preds_by_clip.values())
  per_label = {}

  total_tp = total_fp = total_fn = 0

  for label in labels:
    tp = sum(1 for cid, l in preds_by_clip.items() if l == label and gt_by_clip.get(cid) == label)
    fp = sum(1 for cid, l in preds_by_clip.items() if l == label and gt_by_clip.get(cid) != label)
    fn = sum(1 for cid, l in gt_by_clip.items() if l == label and preds_by_clip.get(cid) != label)
    p, r, f1 = precision_recall_f1(tp, fp, fn)
    per_label[label] = {"precision": p, "recall": r, "f1": f1, "tp": tp, "fp": fp, "fn": fn}
    total_tp += tp
    total_fp += fp
    total_fn += fn

  micro_p, micro_r, micro_f1 = precision_recall_f1(total_tp, total_fp, total_fn)
  return {"micro_precision": micro_p, "micro_recall": micro_r, "micro_f1": micro_f1, "per_label": per_label}


def main():
  parser = argparse.ArgumentParser(description="Evaluate SpringSight predictions vs. ground truth labels.")
  parser.add_argument("--preds", required=True, help="Path to predictions JSON.")
  parser.add_argument("--gts", required=True, help="Path to ground-truth JSON.")
  parser.add_argument("--out", default="", help="Optional path to write metrics JSON.")
  args = parser.parse_args()

  preds = load_json(Path(args.preds))
  gts = load_json(Path(args.gts))
  metrics = evaluate(preds, gts)

  print(json.dumps(metrics, indent=2))
  if args.out:
    out_path = Path(args.out)
    out_path.write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print(f"Wrote metrics to {out_path}")


if __name__ == "__main__":
  main()
