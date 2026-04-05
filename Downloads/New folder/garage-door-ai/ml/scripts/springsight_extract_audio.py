from __future__ import annotations

import argparse
import subprocess
from pathlib import Path


DATASET_ROOT = Path(__file__).resolve().parent.parent / "datasets" / "springsight"
VIDEOS_DIR = DATASET_ROOT / "videos"
AUDIO_DIR = DATASET_ROOT / "audio"


def extract_audio(video_path: Path, audio_path: Path, sample_rate: int = 16000):
  audio_path.parent.mkdir(parents=True, exist_ok=True)
  command = [
    "ffmpeg",
    "-y",
    "-i",
    str(video_path),
    "-vn",
    "-ac",
    "1",
    "-ar",
    str(sample_rate),
    "-acodec",
    "pcm_s16le",
    str(audio_path),
  ]
  subprocess.run(command, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def main():
  parser = argparse.ArgumentParser(description="Extract WAV audio from SpringSight synthetic clips.")
  parser.add_argument("--videos", default=str(VIDEOS_DIR), help="Directory with MP4 clips.")
  parser.add_argument("--audio", default=str(AUDIO_DIR), help="Output WAV directory.")
  parser.add_argument("--clip-id", default="", help="Extract only this clip id.")
  parser.add_argument("--sample-rate", type=int, default=16000, help="Target sample rate.")
  args = parser.parse_args()

  videos_dir = Path(args.videos).resolve()
  audio_dir = Path(args.audio).resolve()

  targets = (
    [videos_dir / f"{args.clip_id}.mp4"]
    if args.clip_id
    else sorted(p for p in videos_dir.glob("*.mp4") if p.is_file())
  )

  for video_path in targets:
    if not video_path.exists():
      print(f"Skip missing {video_path}")
      continue
    clip_id = video_path.stem
    audio_path = audio_dir / f"{clip_id}.wav"
    extract_audio(video_path, audio_path, sample_rate=args.sample_rate)
    print(f"{clip_id}: wrote {audio_path}")


if __name__ == "__main__":
  main()
