from __future__ import annotations

"""
GarageGuard full dataset generator.

Example usage:
python tools/generate_full_dataset.py ^
  --input-dir raw_videos ^
  --output-dir dataset ^
  --labels-csv examples/dataset_labels_template.csv ^
  --clip-seconds 3.5 ^
  --stride-seconds 1.5 ^
  --fps 24 ^
  --frame-sample-rate 4 ^
  --audio-rate 16000 ^
  --val-ratio 0.15 ^
  --test-ratio 0.15
"""

import argparse
import json
import logging
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

# Ensure local python/ modules are importable
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from python.garageguard.dataset.ffmpeg_utils import (  # noqa: E402
    extract_audio,
    extract_clip,
    extract_frames,
    probe_video,
)
from python.garageguard.dataset.labels import LabelRecord, load_labels, match_label  # noqa: E402
from python.garageguard.dataset.splitter import assign_splits  # noqa: E402

log = logging.getLogger("generate_full_dataset")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Generate ML-ready garage door dataset from raw videos.")
    parser.add_argument("--input-dir", required=True, help="Directory with raw videos.")
    parser.add_argument("--output-dir", required=True, help="Dataset output directory.")
    parser.add_argument("--labels-csv", default="", help="Optional CSV with labels.")
    parser.add_argument("--clip-seconds", type=float, default=3.5, help="Window length for clips.")
    parser.add_argument("--stride-seconds", type=float, default=1.5, help="Stride between windows.")
    parser.add_argument("--fps", type=int, default=24, help="Target FPS for normalized clips.")
    parser.add_argument("--frame-sample-rate", type=int, default=4, help="Frames per second to sample for JPGs.")
    parser.add_argument("--audio-rate", type=int, default=16000, help="Audio sample rate for WAV.")
    parser.add_argument("--val-ratio", type=float, default=0.15, help="Validation split ratio.")
    parser.add_argument("--test-ratio", type=float, default=0.15, help="Test split ratio.")
    parser.add_argument("--seed", type=int, default=42, help="Random seed for deterministic splits.")
    return parser.parse_args()


def iter_video_files(input_dir: Path) -> List[Path]:
    exts = {".mp4", ".mov", ".mkv", ".avi", ".m4v"}
    files: List[Path] = []
    for path in sorted(input_dir.rglob("*")):
        if path.suffix.lower() in exts:
            files.append(path)
    return files


def make_sample_id(source: Path, idx: int) -> str:
    return f"{source.stem}_{idx:04d}"


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def window_starts(duration: float, clip_len: float, stride: float) -> List[float]:
    if duration <= 0:
        return []
    if stride <= 0:
        stride = max(0.5, clip_len / 2)
    starts: List[float] = []
    if duration <= clip_len:
        return [0.0]
    t = 0.0
    while t + clip_len <= duration + 1e-3:
        starts.append(round(t, 3))
        t += stride
    return starts


def build_manifest_entry(
    sample_id: str,
    source_file: Path,
    clip_path: Path,
    audio_path: Optional[Path],
    frame_dir: Path,
    split: str,
    start_sec: float,
    end_sec: float,
    video_meta: dict,
    label_rec: Optional[LabelRecord],
) -> Dict[str, Any]:
    label = label_rec.label if label_rec else "unlabeled"
    return {
        "sample_id": sample_id,
        "source_file": str(source_file),
        "clip_file": str(clip_path),
        "audio_file": str(audio_path) if audio_path else None,
        "frame_dir": str(frame_dir),
        "split": split,
        "start_sec": round(start_sec, 3),
        "end_sec": round(end_sec, 3),
        "duration_sec": round(end_sec - start_sec, 3),
        "width": video_meta.get("width", 0),
        "height": video_meta.get("height", 0),
        "fps": video_meta.get("fps", 0.0),
        "audio_sample_rate": video_meta.get("audio_sample_rate", 0),
        "label": label,
        "label_source": "csv" if label_rec else "unlabeled",
        "issue_tags": label_rec.issue_tags if label_rec else [],
        "confidence": label_rec.confidence if label_rec else None,
        "notes": label_rec.notes if label_rec else "",
        "created_at": now_iso(),
    }


def write_jsonl(path: Path, rows: List[Dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as f:
        for row in rows:
            f.write(json.dumps(row) + "\n")


def main() -> None:
    args = parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")

    input_dir = Path(args.input_dir).expanduser().resolve()
    output_dir = Path(args.output_dir).expanduser().resolve()
    clips_dir = output_dir / "clips"
    audio_dir = output_dir / "audio"
    frames_dir = output_dir / "frames"
    splits_dir = output_dir / "splits"
    review_path = output_dir / "review_queue.jsonl"
    manifest_path = output_dir / "manifest.jsonl"
    stats_path = output_dir / "stats.json"
    class_index_path = output_dir / "class_index.json"

    labels_map: Dict[str, List[LabelRecord]] = {}
    if args.labels_csv:
        csv_path = Path(args.labels_csv).expanduser()
        if csv_path.exists():
            labels_map = load_labels(csv_path)
            log.info("Loaded labels from %s (%d sources)", csv_path, len(labels_map))
        else:
            log.warning("Labels CSV not found: %s", csv_path)

    videos = iter_video_files(input_dir)
    log.info("Found %d video files", len(videos))

    manifest: List[Dict[str, Any]] = []
    failures: List[Dict[str, str]] = []

    for video in videos:
        try:
            meta = probe_video(video)
            audio_rate = args.audio_rate
            meta["audio_sample_rate"] = audio_rate
            starts = window_starts(meta["duration"], args.clip_seconds, args.stride_seconds)
            if not starts:
                log.warning("No windows for %s (duration %.2f)", video.name, meta["duration"])
                continue
            for idx, start in enumerate(starts):
                try:
                    end = min(start + args.clip_seconds, meta["duration"])
                    sample_id = make_sample_id(video, idx)
                    clip_path = clips_dir / f"{sample_id}.mp4"
                    frame_dir = frames_dir / sample_id
                    audio_path = audio_dir / f"{sample_id}.wav"

                    ok_clip = extract_clip(video, clip_path, start, end - start, args.fps, args.audio_rate)
                    if not ok_clip:
                        continue
                    audio_ok = extract_audio(clip_path, audio_path, args.audio_rate)
                    if not audio_ok:
                        audio_path = None
                    frames_ok = extract_frames(clip_path, frame_dir, args.frame_sample_rate)
                    if not frames_ok:
                        # keep clip even if frames fail
                        pass

                    label_rec = match_label(labels_map, video.name, start, end)
                    manifest.append(
                        build_manifest_entry(
                            sample_id=sample_id,
                            source_file=video,
                            clip_path=clip_path,
                            audio_path=audio_path,
                            frame_dir=frame_dir,
                            split="pending",  # filled later
                            start_sec=start,
                            end_sec=end,
                            video_meta=meta,
                            label_rec=label_rec,
                        )
                    )
                except Exception as exc:
                    log.warning("Failed clip %s window %.2f-%.2f: %s", video.name, start, end, exc)
                    continue
        except Exception as exc:
            log.exception("Failed processing %s", video)
            failures.append({"file": str(video), "error": str(exc)})

    if not manifest:
        log.error("No samples generated.")
        sys.exit(1)

    # Assign splits by source file
    sources = {m["source_file"] for m in manifest}
    split_map = assign_splits(sources, args.val_ratio, args.test_ratio, args.seed)
    for m in manifest:
        m["split"] = split_map.get(m["source_file"], "train")

    # Build review queue for unlabeled
    review_rows = [m for m in manifest if m["label"] == "unlabeled"]

    # Write manifest and splits
    write_jsonl(manifest_path, manifest)
    write_jsonl(review_path, review_rows)
    write_jsonl(splits_dir / "train.jsonl", [m for m in manifest if m["split"] == "train"])
    write_jsonl(splits_dir / "val.jsonl", [m for m in manifest if m["split"] == "val"])
    write_jsonl(splits_dir / "test.jsonl", [m for m in manifest if m["split"] == "test"])

    # Class index
    labels = sorted({m["label"] for m in manifest})
    if "unlabeled" not in labels:
        labels.insert(0, "unlabeled")
    class_index = {label: idx for idx, label in enumerate(labels)}
    class_index_path.write_text(json.dumps(class_index, indent=2), encoding="utf-8")

    # Stats
    stats: Dict[str, Any] = {
        "total_clips": len(manifest),
        "per_label": {},
        "per_split": {},
        "failed_files": failures,
    }
    for lbl in labels:
        stats["per_label"][lbl] = sum(1 for m in manifest if m["label"] == lbl)
    for split in ("train", "val", "test"):
        stats["per_split"][split] = sum(1 for m in manifest if m["split"] == split)
    stats_path.write_text(json.dumps(stats, indent=2), encoding="utf-8")

    log.info("Manifest: %s (%d rows)", manifest_path, len(manifest))
    log.info("Review queue: %s (%d rows)", review_path, len(review_rows))
    log.info("Splits written to %s", splits_dir)
    log.info("Class index: %s", class_index_path)
    log.info("Stats: %s", stats_path)


if __name__ == "__main__":
    main()
