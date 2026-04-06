from __future__ import annotations

import argparse
import csv
import subprocess
from pathlib import Path

import cv2

DATASET_ROOT = Path(__file__).resolve().parent.parent / "datasets" / "springsight"


def inventory_clips(videos_dir: Path, inventory_path: Path):
    rows = []
    for mp4 in sorted(videos_dir.glob("*.mp4")):
        cap = cv2.VideoCapture(str(mp4))
        fps = cap.get(cv2.CAP_PROP_FPS) or 0
        frames = cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0
        duration = frames / fps if fps else 0
        cap.release()
        rows.append(
            {
                "clip_id": mp4.stem,
                "scenario_id": "",
                "prompt_id": "",
                "video_path": str(mp4.relative_to(DATASET_ROOT)),
                "duration_sec": f"{duration:.3f}",
                "has_audio": "true",
                "split": "",
                "generated_at": "",
                "notes": "",
            }
        )
    inventory_path.parent.mkdir(parents=True, exist_ok=True)
    with inventory_path.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(
            f,
            fieldnames=[
                "clip_id",
                "scenario_id",
                "prompt_id",
                "video_path",
                "duration_sec",
                "has_audio",
                "split",
                "generated_at",
                "notes",
            ],
        )
        writer.writeheader()
        for row in rows:
            writer.writerow(row)
    print(f"Inventory written: {inventory_path} ({len(rows)} rows)")


def extract_frames(videos_dir: Path, frames_dir: Path, stride: int):
    frames_dir.mkdir(parents=True, exist_ok=True)
    for mp4 in sorted(videos_dir.glob("*.mp4")):
        clip_id = mp4.stem
        out_dir = frames_dir / clip_id
        out_dir.mkdir(parents=True, exist_ok=True)
        cap = cv2.VideoCapture(str(mp4))
        idx = 0
        saved = 0
        while True:
            ok, frame = cap.read()
            if not ok or frame is None:
                break
            if idx % stride == 0:
                cv2.imwrite(str(out_dir / f"{idx:06d}.jpg"), frame)
                saved += 1
            idx += 1
        cap.release()
        print(f"{clip_id}: saved {saved} frames")


def extract_audio(videos_dir: Path, audio_dir: Path, sample_rate: int):
    audio_dir.mkdir(parents=True, exist_ok=True)
    for mp4 in sorted(videos_dir.glob("*.mp4")):
        wav = audio_dir / f"{mp4.stem}.wav"
        command = [
            "ffmpeg",
            "-y",
            "-i",
            str(mp4),
            "-vn",
            "-ac",
            "1",
            "-ar",
            str(sample_rate),
            "-acodec",
            "pcm_s16le",
            str(wav),
        ]
        subprocess.run(command, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        print(f"{mp4.stem}: wrote audio {wav}")


def main():
    parser = argparse.ArgumentParser(description="Prepare SpringSight synthetic dataset (inventory + frames + audio).")
    parser.add_argument("--dataset-root", default=str(DATASET_ROOT))
    parser.add_argument("--stride", type=int, default=1, help="Frame stride.")
    parser.add_argument("--sample-rate", type=int, default=16000)
    args = parser.parse_args()

    root = Path(args.dataset_root).resolve()
    videos_dir = root / "videos"
    frames_dir = root / "frames"
    audio_dir = root / "audio"
    inventory_path = root / "metadata" / "clip_inventory.csv"

    if not videos_dir.exists():
        raise SystemExit(f"No videos found at {videos_dir}")

    inventory_clips(videos_dir, inventory_path)
    extract_frames(videos_dir, frames_dir, stride=args.stride)
    extract_audio(videos_dir, audio_dir, sample_rate=args.sample_rate)
    print("Done.")


if __name__ == "__main__":
    main()
