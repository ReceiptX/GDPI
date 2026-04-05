from __future__ import annotations

import argparse
import json
from pathlib import Path

from ml.springsight.live_monitor import (
  LiveMonitorConfig,
  capture_baseline,
  load_config,
  monitor_loop,
  monitor_once,
  save_config,
  select_roi,
)


def parse_args() -> argparse.Namespace:
  parser = argparse.ArgumentParser(
    description="Capture live garage-door cycles, analyze them, and upload SpringSight results.",
  )
  parser.add_argument("--config", required=True, help="Path to the live-monitor config JSON.")
  parser.add_argument("--device-id", default="")
  parser.add_argument("--api-base-url", default="")
  parser.add_argument("--camera-source", default="")
  parser.add_argument("--audio-device", default="")
  parser.add_argument("--capture-directory", default="")
  parser.add_argument("--baseline-json", default="")
  parser.add_argument("--select-roi", action="store_true")
  parser.add_argument("--capture-baseline", action="store_true")
  parser.add_argument("--run-once", action="store_true")
  parser.add_argument("--write-config", action="store_true")
  return parser.parse_args()


def merge_config(base: LiveMonitorConfig, args: argparse.Namespace) -> LiveMonitorConfig:
  if args.device_id:
    base.device_id = args.device_id
  if args.api_base_url:
    base.api_base_url = args.api_base_url
  if args.camera_source:
    base.camera_source = args.camera_source
  if args.audio_device:
    base.audio_device = args.audio_device
  if args.capture_directory:
    base.capture_directory = args.capture_directory
  if args.baseline_json:
    base.baseline_json = args.baseline_json
  return base


def validate_config(config: LiveMonitorConfig) -> None:
  if not config.device_id:
    raise SystemExit("A device ID is required. Pass --device-id or set it in the config file.")
  if not config.api_base_url:
    raise SystemExit("An API base URL is required.")


def main() -> None:
  args = parse_args()
  config = merge_config(load_config(args.config), args)
  validate_config(config)

  if args.select_roi:
    config.crop = select_roi(config)
    print(f"Selected ROI: {config.crop}")

  should_write_config = args.write_config or args.select_roi or not Path(args.config).exists()

  if args.capture_baseline:
    baseline = capture_baseline(config)
    should_write_config = True
    print("Baseline captured")
    print(json.dumps({
      "baselineJson": config.baseline_json,
      "doorHealthScore": baseline["fused"]["doorHealthScore"],
      "callbackRiskScore": baseline["fused"]["callbackRiskScore"],
    }, indent=2))

  if should_write_config:
    save_config(args.config, config)
    print(f"Config saved to {args.config}")

  if args.capture_baseline:
    return

  if args.run_once:
    result = monitor_once(config)
    print(json.dumps(result, indent=2))
    return

  monitor_loop(config)


if __name__ == "__main__":
  main()
