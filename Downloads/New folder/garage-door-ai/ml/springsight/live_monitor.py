from __future__ import annotations

import json
import subprocess
import sys
import time
import urllib.error
import urllib.request
from collections import deque
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import cv2
import numpy as np
import soundfile as sf


@dataclass
class CropRegion:
  x: int
  y: int
  width: int
  height: int


@dataclass
class LiveMonitorConfig:
  device_id: str = ""
  api_base_url: str = "http://localhost:3000"
  camera_source: str = "0"
  audio_device: int | str | None = None
  capture_directory: str = "ml/output/live"
  baseline_json: str = ""
  crop: CropRegion | None = None
  motion_start_threshold: float = 8.5
  motion_stop_threshold: float = 4.5
  min_motion_frames: int = 4
  quiet_seconds_to_stop: float = 1.2
  min_clip_seconds: float = 3.5
  max_clip_seconds: float = 18.0
  cooldown_seconds: float = 1.0
  sample_rate: int = 16000
  pre_roll_seconds: float = 0.6

  def to_dict(self) -> dict[str, Any]:
    data = asdict(self)
    if self.crop is not None:
      data["crop"] = asdict(self.crop)
    return data


@dataclass
class CapturedClip:
  captured_at: str
  video_path: Path
  audio_path: Path | None
  frame_count: int
  fps: float
  duration_sec: float
  warnings: list[str]


def _parse_camera_source(camera_source: str) -> int | str:
  return int(camera_source) if camera_source.isdigit() else camera_source


def _crop_frame(frame: np.ndarray, crop: CropRegion | None) -> np.ndarray:
  if crop is None:
    return frame
  return frame[crop.y : crop.y + crop.height, crop.x : crop.x + crop.width]


def _open_capture(camera_source: str) -> cv2.VideoCapture:
  capture = cv2.VideoCapture(_parse_camera_source(camera_source))
  if not capture.isOpened():
    raise RuntimeError(f"Could not open camera source: {camera_source}")
  return capture


def load_config(config_path: str | Path) -> LiveMonitorConfig:
  path = Path(config_path)
  if not path.exists():
    return LiveMonitorConfig()
  data = json.loads(path.read_text(encoding="utf-8"))
  crop = data.get("crop")
  return LiveMonitorConfig(
    device_id=data.get("device_id", data.get("deviceId", "")),
    api_base_url=data.get("api_base_url", data.get("apiBaseUrl", "http://localhost:3000")),
    camera_source=str(data.get("camera_source", data.get("cameraSource", "0"))),
    audio_device=data.get("audio_device", data.get("audioDevice")),
    capture_directory=data.get("capture_directory", data.get("captureDirectory", "ml/output/live")),
    baseline_json=data.get("baseline_json", data.get("baselineJson", "")),
    crop=CropRegion(**crop) if isinstance(crop, dict) else None,
    motion_start_threshold=float(data.get("motion_start_threshold", data.get("motionStartThreshold", 8.5))),
    motion_stop_threshold=float(data.get("motion_stop_threshold", data.get("motionStopThreshold", 4.5))),
    min_motion_frames=int(data.get("min_motion_frames", data.get("minMotionFrames", 4))),
    quiet_seconds_to_stop=float(data.get("quiet_seconds_to_stop", data.get("quietSecondsToStop", 1.2))),
    min_clip_seconds=float(data.get("min_clip_seconds", data.get("minClipSeconds", 3.5))),
    max_clip_seconds=float(data.get("max_clip_seconds", data.get("maxClipSeconds", 18.0))),
    cooldown_seconds=float(data.get("cooldown_seconds", data.get("cooldownSeconds", 1.0))),
    sample_rate=int(data.get("sample_rate", data.get("sampleRate", 16000))),
    pre_roll_seconds=float(data.get("pre_roll_seconds", data.get("preRollSeconds", 0.6))),
  )


def save_config(config_path: str | Path, config: LiveMonitorConfig) -> None:
  path = Path(config_path)
  path.parent.mkdir(parents=True, exist_ok=True)
  path.write_text(json.dumps(config.to_dict(), indent=2), encoding="utf-8")


def select_roi(config: LiveMonitorConfig) -> CropRegion:
  capture = _open_capture(config.camera_source)
  frame = None
  for _ in range(15):
    ok, candidate = capture.read()
    if ok and candidate is not None:
      frame = candidate
  capture.release()
  if frame is None:
    raise RuntimeError("Could not read a frame for ROI selection.")

  x, y, width, height = cv2.selectROI(
    "SpringSight ROI",
    frame,
    showCrosshair=True,
    fromCenter=False,
  )
  cv2.destroyAllWindows()
  if width <= 0 or height <= 0:
    raise RuntimeError("ROI selection was cancelled.")
  return CropRegion(x=int(x), y=int(y), width=int(width), height=int(height))


class AudioRecorder:
  def __init__(self, sample_rate: int, device: int | str | None) -> None:
    self.sample_rate = sample_rate
    self.device = device
    self.frames: list[np.ndarray] = []
    self.stream = None
    self.warning = ""

  def start(self) -> None:
    try:
      import sounddevice as sd

      def callback(indata: np.ndarray, frames: int, time_info: Any, status: Any) -> None:
        del frames, time_info
        if status:
          self.warning = str(status)
        self.frames.append(indata.copy())

      self.stream = sd.InputStream(
        samplerate=self.sample_rate,
        channels=1,
        dtype="float32",
        device=self.device,
        callback=callback,
      )
      self.stream.start()
    except Exception as err:
      self.stream = None
      self.warning = f"Audio capture unavailable: {err}"

  def stop(self, output_path: Path) -> Path | None:
    if self.stream is not None:
      self.stream.stop()
      self.stream.close()
    if not self.frames:
      return None
    output_path.parent.mkdir(parents=True, exist_ok=True)
    samples = np.concatenate(self.frames, axis=0)
    sf.write(output_path, samples, self.sample_rate)
    return output_path


def capture_cycle(config: LiveMonitorConfig) -> CapturedClip:
  capture = _open_capture(config.camera_source)
  fps = float(capture.get(cv2.CAP_PROP_FPS) or 20.0)
  pre_roll = deque(maxlen=max(1, int(fps * config.pre_roll_seconds)))
  previous_gray = None
  moving_frames = 0
  quiet_seconds = 0.0
  writer = None
  audio_recorder = None
  clip_start = None
  captured_at = ""
  frame_count = 0
  warnings: list[str] = []
  output_dir = Path(config.capture_directory) / config.device_id
  output_dir.mkdir(parents=True, exist_ok=True)
  video_path = output_dir / "pending.mp4"

  try:
    while True:
      ok, frame = capture.read()
      if not ok or frame is None:
        if writer is not None:
          break
        raise RuntimeError("No live cycle was detected before the camera stopped.")

      working_frame = _crop_frame(frame, config.crop)
      gray = cv2.cvtColor(working_frame, cv2.COLOR_BGR2GRAY)
      gray = cv2.GaussianBlur(gray, (21, 21), 0)
      motion_score = 0.0 if previous_gray is None else float(np.mean(cv2.absdiff(gray, previous_gray)))
      previous_gray = gray

      if writer is None:
        pre_roll.append(working_frame.copy())
        moving_frames = moving_frames + 1 if motion_score >= config.motion_start_threshold else 0
        if moving_frames < config.min_motion_frames:
          continue

        captured_at = datetime.now(timezone.utc).isoformat()
        base_name = f"cycle-{captured_at.replace(':', '-').replace('.', '-')}"
        video_path = output_dir / f"{base_name}.mp4"
        writer = cv2.VideoWriter(
          str(video_path),
          cv2.VideoWriter_fourcc(*"mp4v"),
          fps,
          (working_frame.shape[1], working_frame.shape[0]),
        )
        for buffered_frame in pre_roll:
          writer.write(buffered_frame)
          frame_count += 1
        audio_recorder = AudioRecorder(config.sample_rate, config.audio_device)
        audio_recorder.start()
        clip_start = time.time()

      writer.write(working_frame)
      frame_count += 1
      elapsed = time.time() - clip_start if clip_start is not None else 0.0
      quiet_seconds = quiet_seconds + (1.0 / fps) if motion_score <= config.motion_stop_threshold else 0.0

      if elapsed >= config.max_clip_seconds:
        break
      if elapsed >= config.min_clip_seconds and quiet_seconds >= config.quiet_seconds_to_stop:
        break
  finally:
    capture.release()
    if writer is not None:
      writer.release()

  if writer is None or clip_start is None:
    raise RuntimeError("A door cycle was not captured.")

  audio_path = None
  if audio_recorder is not None:
    audio_path = audio_recorder.stop(video_path.with_suffix(".wav"))
    if audio_recorder.warning:
      warnings.append(audio_recorder.warning)

  return CapturedClip(
    captured_at=captured_at,
    video_path=video_path,
    audio_path=audio_path,
    frame_count=frame_count,
    fps=fps,
    duration_sec=frame_count / fps if fps else 0.0,
    warnings=warnings,
  )


def run_analysis(config: LiveMonitorConfig, clip: CapturedClip, use_baseline: bool = True) -> dict[str, Any]:
  output_dir = clip.video_path.parent
  json_output = output_dir / f"{clip.video_path.stem}.analysis.json"
  annotated_output = output_dir / f"{clip.video_path.stem}.annotated.mp4"
  command = [
    sys.executable,
    "-m",
    "ml.scripts.springsight_monitor_analyze",
    "--video",
    str(clip.video_path),
    "--json-output",
    str(json_output),
    "--annotated-output",
    str(annotated_output),
    "--device-id",
    config.device_id,
    "--captured-at",
    clip.captured_at,
    "--source-type",
    "phase2_live",
  ]
  if clip.audio_path is not None:
    command.extend(["--audio", str(clip.audio_path)])
  if use_baseline and config.baseline_json:
    command.extend(["--baseline-json", config.baseline_json])

  subprocess.run(command, check=True)
  result = json.loads(json_output.read_text(encoding="utf-8"))
  if clip.warnings:
    result["warnings"] = result.get("warnings", []) + clip.warnings
  return result


def upload_analysis(config: LiveMonitorConfig, analysis_result: dict[str, Any]) -> dict[str, Any]:
  payload = json.dumps(analysis_result["apiUploadPayload"]).encode("utf-8")
  request = urllib.request.Request(
    f"{config.api_base_url.rstrip('/')}/api/springsight/analyses/upload",
    data=payload,
    headers={"Content-Type": "application/json"},
    method="POST",
  )
  try:
    with urllib.request.urlopen(request, timeout=30) as response:
      return json.loads(response.read().decode("utf-8"))
  except urllib.error.HTTPError as err:
    detail = err.read().decode("utf-8", errors="replace")
    raise RuntimeError(f"Upload failed with status {err.code}: {detail}") from err


def capture_baseline(config: LiveMonitorConfig) -> dict[str, Any]:
  clip = capture_cycle(config)
  analysis = run_analysis(config, clip, use_baseline=False)
  baseline_path = Path(config.baseline_json or (Path(config.capture_directory) / config.device_id / "baseline.json"))
  baseline_path.parent.mkdir(parents=True, exist_ok=True)
  baseline_path.write_text(json.dumps(analysis, indent=2), encoding="utf-8")
  config.baseline_json = str(baseline_path)
  return analysis


def monitor_once(config: LiveMonitorConfig) -> dict[str, Any]:
  clip = capture_cycle(config)
  analysis = run_analysis(config, clip, use_baseline=True)
  upload_response = upload_analysis(config, analysis)
  return {
    "clip": {
      "videoPath": str(clip.video_path),
      "audioPath": str(clip.audio_path) if clip.audio_path else None,
      "capturedAt": clip.captured_at,
      "durationSec": round(clip.duration_sec, 3),
    },
    "analysis": analysis,
    "upload": upload_response,
  }


def monitor_loop(config: LiveMonitorConfig) -> None:
  while True:
    result = monitor_once(config)
    fused = result["analysis"]["fused"]
    print(
      f"[{result['clip']['capturedAt']}] "
      f"Door Health {fused['doorHealthScore']} / Callback Risk {fused['callbackRiskScore']} / {fused['alertSeverity']}"
    )
    time.sleep(max(0.0, config.cooldown_seconds))
