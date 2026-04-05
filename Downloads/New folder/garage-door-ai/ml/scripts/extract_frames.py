import argparse
from pathlib import Path

import cv2


def iter_video_files(input_path: Path):
  if input_path.is_file():
    yield input_path
    return

  patterns = ("*.mp4", "*.mov", "*.avi", "*.mkv", "*.webm")
  for pattern in patterns:
    for path in sorted(input_path.rglob(pattern)):
      yield path


def extract_frames(video_path: Path, output_dir: Path, every_n: int, max_frames: int):
  cap = cv2.VideoCapture(str(video_path))
  if not cap.isOpened():
    print(f"[skip] could not open {video_path}")
    return 0

  saved = 0
  frame_idx = 0
  stem = video_path.stem
  while True:
    ok, frame = cap.read()
    if not ok:
      break
    if frame_idx % every_n == 0:
      out_path = output_dir / f"{stem}_f{frame_idx:06d}.jpg"
      cv2.imwrite(str(out_path), frame)
      saved += 1
      if max_frames > 0 and saved >= max_frames:
        break
    frame_idx += 1

  cap.release()
  return saved


def main():
  parser = argparse.ArgumentParser()
  parser.add_argument("--input", required=True, help="Video file or folder")
  parser.add_argument("--output", required=True, help="Output frame folder")
  parser.add_argument("--every-n", type=int, default=15, help="Extract 1 frame per N frames")
  parser.add_argument(
    "--max-frames-per-video",
    type=int,
    default=0,
    help="0 means no cap",
  )
  args = parser.parse_args()

  input_path = Path(args.input)
  output_dir = Path(args.output)
  output_dir.mkdir(parents=True, exist_ok=True)

  total = 0
  files = list(iter_video_files(input_path))
  if not files:
    print("[error] no video files found")
    return

  for video in files:
    count = extract_frames(
      video_path=video,
      output_dir=output_dir,
      every_n=max(1, args.every_n),
      max_frames=max(0, args.max_frames_per_video),
    )
    total += count
    print(f"[ok] {video.name}: {count} frames")

  print(f"[done] extracted {total} frames to {output_dir}")


if __name__ == "__main__":
  main()
