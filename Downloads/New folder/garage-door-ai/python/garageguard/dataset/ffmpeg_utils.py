from __future__ import annotations

import json
import logging
import subprocess
from pathlib import Path
from typing import Optional

log = logging.getLogger(__name__)


def _run_ffprobe(path: Path, select: str) -> dict:
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-select_streams",
        select,
        "-show_entries",
        "stream=width,height,r_frame_rate,duration,sample_rate",
        "-of",
        "json",
        str(path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(res.stderr.strip())
    return json.loads(res.stdout)


def probe_video(path: Path) -> dict:
    """Return width, height, fps, duration in seconds (float)."""
    info = _run_ffprobe(path, "v:0")
    streams = info.get("streams") or []
    if not streams:
        raise RuntimeError("No video stream found")
    s = streams[0]
    width = int(s.get("width", 0))
    height = int(s.get("height", 0))
    fps_raw = s.get("r_frame_rate", "0/0")
    try:
        num, den = fps_raw.split("/")
        fps = float(num) / float(den) if float(den) != 0 else 0.0
    except Exception:
        fps = 0.0
    try:
        duration = float(s.get("duration", 0.0))
    except Exception:
        duration = 0.0
    return {"width": width, "height": height, "fps": fps, "duration": duration}


def probe_audio_sample_rate(path: Path) -> Optional[int]:
    try:
        info = _run_ffprobe(path, "a:0")
        streams = info.get("streams") or []
        if not streams:
            return None
        rate = streams[0].get("sample_rate")
        return int(rate) if rate else None
    except Exception:
        return None


def extract_clip(
    source: Path,
    dest: Path,
    start_sec: float,
    duration_sec: float,
    fps: int,
    audio_rate: int,
) -> bool:
    dest.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg",
        "-y",
        "-ss",
        f"{start_sec:.3f}",
        "-t",
        f"{duration_sec:.3f}",
        "-i",
        str(source),
        "-vf",
        f"fps={fps}",
        "-c:v",
        "libx264",
        "-preset",
        "fast",
        "-crf",
        "20",
        "-c:a",
        "aac",
        "-ac",
        "1",
        "-ar",
        str(audio_rate),
        str(dest),
    ]
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if res.returncode != 0:
        log.warning("Failed to extract clip %s: %s", dest.name, res.stderr.decode(errors="ignore"))
        return False
    return True


def extract_audio(source: Path, dest: Path, sample_rate: int) -> bool:
    dest.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(source),
        "-vn",
        "-ac",
        "1",
        "-ar",
        str(sample_rate),
        "-acodec",
        "pcm_s16le",
        str(dest),
    ]
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if res.returncode != 0:
        log.warning("Failed to extract audio %s: %s", dest.name, res.stderr.decode(errors="ignore"))
        return False
    return True


def extract_frames(source: Path, dest_dir: Path, frame_rate: int) -> bool:
    dest_dir.mkdir(parents=True, exist_ok=True)
    pattern = dest_dir / "%06d.jpg"
    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(source),
        "-vf",
        f"fps={frame_rate}",
        "-q:v",
        "3",
        str(pattern),
    ]
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if res.returncode != 0:
        log.warning("Failed to extract frames for %s: %s", source.name, res.stderr.decode(errors="ignore"))
        return False
    return True
