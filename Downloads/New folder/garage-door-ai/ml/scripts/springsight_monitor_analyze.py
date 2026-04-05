from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from ml.springsight.audio_analysis import analyze_audio
from ml.springsight.fusion import fuse_monitor_signals
from ml.springsight.video_analysis import analyze_video


def parse_args() -> argparse.Namespace:
  parser = argparse.ArgumentParser(
    description="Analyze prerecorded garage door video+audio for SpringSight Monitor MVP."
  )
  parser.add_argument("--video", required=True, help="Path to the input video file.")
  parser.add_argument(
    "--audio",
    default="",
    help="Optional separate audio file path for live capture workflows.",
  )
  parser.add_argument(
    "--json-output",
    default="ml/output/springsight-analysis.json",
    help="Where to write the JSON result.",
  )
  parser.add_argument(
    "--annotated-output",
    default="ml/output/springsight-annotated.mp4",
    help="Where to write the annotated video.",
  )
  parser.add_argument(
    "--baseline-json",
    default="",
    help="Optional prior SpringSight JSON result from a healthy baseline cycle.",
  )
  parser.add_argument("--device-id", default="ssm_demo_002")
  parser.add_argument("--captured-at", default="")
  parser.add_argument(
    "--source-type",
    default="phase1_video",
    choices=["phase1_video", "phase2_live", "phase3_device"],
  )
  parser.add_argument("--left-x", type=float)
  parser.add_argument("--left-y", type=float)
  parser.add_argument("--right-x", type=float)
  parser.add_argument("--right-y", type=float)
  parser.add_argument("--max-frames", type=int, default=None)
  parser.add_argument("--previous-door-health-score", type=float, default=None)
  parser.add_argument("--prior-high-alert-count", type=int, default=0)
  parser.add_argument("--unread-alert-count", type=int, default=0)
  return parser.parse_args()


def ensure_parent(path_str: str) -> Path:
  path = Path(path_str)
  path.parent.mkdir(parents=True, exist_ok=True)
  return path


def main() -> None:
  args = parse_args()

  left_point = None
  right_point = None
  if None not in (args.left_x, args.left_y, args.right_x, args.right_y):
    left_point = (args.left_x, args.left_y)
    right_point = (args.right_x, args.right_y)

  json_output_path = ensure_parent(args.json_output)
  annotated_output_path = ensure_parent(args.annotated_output)
  captured_at = args.captured_at or datetime.now(timezone.utc).isoformat()
  baseline_metrics = None
  if args.baseline_json:
    baseline_metrics = json.loads(Path(args.baseline_json).read_text(encoding="utf-8"))

  video_result = analyze_video(
    video_path=args.video,
    annotated_output_path=annotated_output_path,
    left_point=left_point,
    right_point=right_point,
    max_frames=args.max_frames,
    baseline_metrics=baseline_metrics,
  )

  audio_warning = None
  try:
    audio_result = analyze_audio(args.audio or args.video)
  except Exception as err:
    audio_warning = str(err)
    audio_result = {
      "audio_metrics": {
        "overall_severity": 0.0,
        "screech_severity": 0.0,
        "grinding_severity": 0.0,
        "popping_severity": 0.0,
        "hard_landing_severity": 0.0,
        "repeated_event_count": 0,
        "events": [],
        "sample_rate": 0,
        "duration_sec": 0.0,
        "api_metrics": {
          "overallSeverity": 0.0,
          "screechSeverity": 0.0,
          "grindingSeverity": 0.0,
          "poppingSeverity": 0.0,
          "hardLandingSeverity": 0.0,
          "repeatedEventCount": 0,
          "events": [],
        },
      }
    }

  fused = fuse_monitor_signals(
    video_metrics=video_result["video_metrics"]["api_metrics"],
    audio_metrics=audio_result["audio_metrics"]["api_metrics"],
    previous_door_health_score=args.previous_door_health_score,
    prior_high_alert_count=args.prior_high_alert_count,
    unread_alert_count=args.unread_alert_count,
  )

  payload: dict[str, Any] = {
    "deviceId": args.device_id,
    "capturedAt": captured_at,
    "sourceType": args.source_type,
    "video": video_result["video_metrics"]["api_metrics"],
    "audio": audio_result["audio_metrics"]["api_metrics"],
  }

  result = {
    "inputVideoPath": str(Path(args.video).resolve()),
    "inputAudioPath": str(Path(args.audio).resolve()) if args.audio else None,
    "annotatedVideoPath": str(annotated_output_path.resolve()),
    "capturedAt": captured_at,
    "video": video_result["video_metrics"],
    "audio": audio_result["audio_metrics"],
    "fused": fused,
    "apiUploadPayload": payload,
    "warnings": [audio_warning] if audio_warning else [],
  }

  json_output_path.write_text(json.dumps(result, indent=2), encoding="utf-8")

  print("SpringSight Monitor analysis complete")
  print(f"Door Health Score: {fused['doorHealthScore']}")
  print(f"Callback Risk Score: {fused['callbackRiskScore']}")
  print(f"Alert Severity: {fused['alertSeverity']}")
  print(f"JSON: {json_output_path}")
  print(f"Annotated video: {annotated_output_path}")
  if audio_warning:
    print(f"Audio warning: {audio_warning}")


if __name__ == "__main__":
  main()
