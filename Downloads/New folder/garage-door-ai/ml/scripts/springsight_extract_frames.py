from __future__ import annotations

import argparse
from pathlib import Path
from typing import Iterable

import cv2


DATASET_ROOT = Path(__file__).resolve().parent.parent / "datasets" / "springsight"
VIDEOS_DIR = DATASET_ROOT / "videos"
FRAMES_DIR = DATASET_ROOT / "frames"


def extract_frames(video_path: Path, output_dir: Path, stride: int = 1):
  output_dir.mkdir(parents=True, exist_ok=True)
  cap = cv2.VideoCapture(str(video_path))
  index = 0
  saved = 0
  while True:
    ok, frame = cap.read()
    if not ok or frame is None:
      break
    if index % stride == 0:
      frame_id = f"{index:06d}"
      cv2.imwrite(str(output_dir / f"{frame_id}.jpg"), frame)
      saved += 1
    index += 1
  cap.release()
  return saved


def iter_videos(videos_dir: Path) -> Iterable[Path]:
  return sorted([p for p in videos_dir.glob("*.mp4") if p.is_file()])


def main():
  parser = argparse.ArgumentParser(description="Extract frames from synthetic SpringSight clips.")
  parser.add_argument("--videos", default=str(VIDEOS_DIR), help="Directory with source MP4s.")
  parser.add_argument("--frames", default=str(FRAMES_DIR), help="Output frames root.")
  parser.add_argument("--clip-id", default="", help="Extract only this clip id (without extension).")
  parser.add_argument("--stride", type=int, default=1, help="Save every Nth frame.")
  args = parser.parse_args()

  videos_dir = Path(args.videos).resolve()
  frames_root = Path(args.frames).resolve()

  targets = (
    [videos_dir / f"{args.clip_id}.mp4"]
    if args.clip_id
    else list(iter_videos(videos_dir))
  )

  for video_path in targets:
    if not video_path.exists():
      print(f"Skip missing {video_path}")
      continue
    clip_id = video_path.stem
    out_dir = frames_root / clip_id
    saved = extract_frames(video_path, out_dir, stride=args.stride)
    print(f"{clip_id}: saved {saved} frames -> {out_dir}")


if __name__ == "__main__":
  main()
