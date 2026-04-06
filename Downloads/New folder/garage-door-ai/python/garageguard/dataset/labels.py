from __future__ import annotations

import csv
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Optional


@dataclass
class LabelRecord:
    source_file: str
    start_sec: float
    end_sec: float
    label: str
    issue_tags: List[str]
    confidence: Optional[float]
    notes: str


def load_labels(csv_path: Path) -> Dict[str, List[LabelRecord]]:
    labels: Dict[str, List[LabelRecord]] = {}
    with csv_path.open("r", newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            try:
                source = Path(row["source_file"]).name
                start = float(row.get("start_sec", 0))
                end = float(row.get("end_sec", 0))
                label = row.get("label", "").strip()
                tags_raw = row.get("issue_tags", "") or ""
                tags = [t.strip() for t in tags_raw.replace(";", ",").split(",") if t.strip()]
                conf_raw = row.get("confidence", "").strip()
                conf = float(conf_raw) if conf_raw else None
                notes = row.get("notes", "").strip()
                record = LabelRecord(
                    source_file=source,
                    start_sec=start,
                    end_sec=end,
                    label=label or "unlabeled",
                    issue_tags=tags,
                    confidence=conf,
                    notes=notes,
                )
                labels.setdefault(source, []).append(record)
            except Exception:
                continue
    # sort by start time for deterministic matching
    for key in labels:
        labels[key].sort(key=lambda r: r.start_sec)
    return labels


def match_label(
    labels_by_source: Dict[str, List[LabelRecord]],
    source_file: str,
    window_start: float,
    window_end: float,
) -> Optional[LabelRecord]:
    records = labels_by_source.get(Path(source_file).name, [])
    best: Optional[LabelRecord] = None
    best_overlap = 0.0
    for rec in records:
        overlap = min(window_end, rec.end_sec) - max(window_start, rec.start_sec)
        if overlap <= 0:
            continue
        if overlap > best_overlap:
            best_overlap = overlap
            best = rec
    return best
