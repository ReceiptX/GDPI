from __future__ import annotations

from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

import cv2
import numpy as np


@dataclass
class VideoMetrics:
  max_vertical_difference_px: float
  normalized_lift_asymmetry: float
  twist_severity: float
  jerk_score: float
  smoothness_score: float
  variance_score: float
  tracked_frames: int
  fps: float
  frame_width: int
  frame_height: int
  left_start: tuple[float, float]
  right_start: tuple[float, float]
  left_end: tuple[float, float]
  right_end: tuple[float, float]
  anchor_mode: str
  baseline_used: bool
  top_slope_deg: float
  baseline_top_slope_deg: float
  max_slope_deviation_deg: float
  slope_variance_deg: float
  inferred_lower_edge_skew_px: float
  left_travel_px: float
  right_travel_px: float
  travel_delta_px: float
  anchor_tracking_confidence: float
  initial_anchor_span_px: float

  def to_api_metrics(self) -> dict[str, float | str | bool]:
    return {
      "maxVerticalDifferencePx": round(self.max_vertical_difference_px, 3),
      "normalizedLiftAsymmetry": round(self.normalized_lift_asymmetry, 4),
      "twistSeverity": round(self.twist_severity, 4),
      "jerkScore": round(self.jerk_score, 4),
      "smoothnessScore": round(self.smoothness_score, 4),
      "varianceScore": round(self.variance_score, 4),
      "topSlopeDeg": round(self.top_slope_deg, 4),
      "baselineTopSlopeDeg": round(self.baseline_top_slope_deg, 4),
      "maxSlopeDeviationDeg": round(self.max_slope_deviation_deg, 4),
      "slopeVarianceDeg": round(self.slope_variance_deg, 4),
      "inferredLowerEdgeSkewPx": round(self.inferred_lower_edge_skew_px, 4),
      "leftTravelPx": round(self.left_travel_px, 4),
      "rightTravelPx": round(self.right_travel_px, 4),
      "travelDeltaPx": round(self.travel_delta_px, 4),
      "anchorTrackingConfidence": round(self.anchor_tracking_confidence, 4),
      "analysisMode": self.anchor_mode,
      "baselineUsed": self.baseline_used,
    }

  def to_dict(self) -> dict[str, Any]:
    data = asdict(self)
    data["api_metrics"] = self.to_api_metrics()
    return data


def _normalize_score(value: float, scale: float) -> float:
  if scale <= 0:
    return 0.0
  return float(max(0.0, min(1.0, value / scale)))


def _window_bounds(
  center: tuple[float, float],
  frame_width: int,
  frame_height: int,
  radius_x: int,
  radius_y: int,
) -> tuple[int, int, int, int]:
  x_center, y_center = center
  x1 = max(0, int(round(x_center - radius_x)))
  y1 = max(0, int(round(y_center - radius_y)))
  x2 = min(frame_width, int(round(x_center + radius_x)))
  y2 = min(frame_height, int(round(y_center + radius_y)))
  return x1, y1, x2, y2


def _detect_feature_cluster(
  gray_frame: np.ndarray,
  center: tuple[float, float],
  frame_width: int,
  frame_height: int,
  radius_x: int = 42,
  radius_y: int = 32,
  max_corners: int = 18,
) -> np.ndarray:
  x1, y1, x2, y2 = _window_bounds(center, frame_width, frame_height, radius_x, radius_y)
  roi = gray_frame[y1:y2, x1:x2]

  points: list[np.ndarray] = []
  if roi.size:
    corners = cv2.goodFeaturesToTrack(
      roi,
      maxCorners=max_corners,
      qualityLevel=0.01,
      minDistance=6,
      blockSize=7,
    )
    if corners is not None:
      for point in corners.reshape(-1, 2):
        points.append(np.array([[point[0] + x1, point[1] + y1]], dtype=np.float32))

  if not points:
    points.append(np.array([[center[0], center[1]]], dtype=np.float32))

  return np.asarray(points, dtype=np.float32)


def _cluster_centroid(points: np.ndarray) -> np.ndarray:
  if points.size == 0:
    return np.zeros((2,), dtype=np.float32)
  flattened = points.reshape(-1, 2)
  return np.median(flattened, axis=0).astype(np.float32)


def _auto_anchor_points(frame: np.ndarray) -> tuple[tuple[float, float], tuple[float, float]]:
  frame_height, frame_width = frame.shape[:2]
  gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)

  left_guess = (frame_width * 0.17, frame_height * 0.28)
  right_guess = (frame_width * 0.83, frame_height * 0.28)

  def pick_anchor(guess: tuple[float, float]) -> tuple[float, float]:
    cluster = _detect_feature_cluster(
      gray,
      guess,
      frame_width,
      frame_height,
      radius_x=max(36, frame_width // 10),
      radius_y=max(28, frame_height // 11),
      max_corners=24,
    ).reshape(-1, 2)
    target_x, target_y = guess
    scored = sorted(
      cluster.tolist(),
      key=lambda point: abs(point[1] - target_y) + (abs(point[0] - target_x) * 0.35),
    )
    anchor_x, anchor_y = scored[0]
    return float(anchor_x), float(anchor_y)

  return pick_anchor(left_guess), pick_anchor(right_guess)


def _draw_overlay(
  frame: np.ndarray,
  left_centroid: np.ndarray,
  right_centroid: np.ndarray,
  left_points: np.ndarray,
  right_points: np.ndarray,
  vertical_difference: float,
  slope_deg: float,
  slope_deviation_deg: float,
  frame_index: int,
) -> np.ndarray:
  overlay = frame.copy()
  left_xy = tuple(int(value) for value in left_centroid)
  right_xy = tuple(int(value) for value in right_centroid)

  for point in left_points.reshape(-1, 2):
    cv2.circle(overlay, tuple(int(value) for value in point), 3, (0, 140, 255), -1)
  for point in right_points.reshape(-1, 2):
    cv2.circle(overlay, tuple(int(value) for value in point), 3, (255, 180, 0), -1)

  cv2.circle(overlay, left_xy, 8, (0, 255, 0), -1)
  cv2.circle(overlay, right_xy, 8, (255, 210, 0), -1)
  cv2.line(overlay, left_xy, right_xy, (255, 255, 255), 2)
  cv2.putText(
    overlay,
    f"Frame {frame_index}",
    (24, 34),
    cv2.FONT_HERSHEY_SIMPLEX,
    0.75,
    (255, 255, 255),
    2,
    cv2.LINE_AA,
  )
  cv2.putText(
    overlay,
    f"Top diff: {vertical_difference:.1f}px",
    (24, 64),
    cv2.FONT_HERSHEY_SIMPLEX,
    0.64,
    (80, 220, 255),
    2,
    cv2.LINE_AA,
  )
  cv2.putText(
    overlay,
    f"Slope: {slope_deg:.2f} deg",
    (24, 94),
    cv2.FONT_HERSHEY_SIMPLEX,
    0.64,
    (190, 255, 190),
    2,
    cv2.LINE_AA,
  )
  cv2.putText(
    overlay,
    f"Slope delta: {slope_deviation_deg:.2f} deg",
    (24, 124),
    cv2.FONT_HERSHEY_SIMPLEX,
    0.64,
    (255, 210, 120),
    2,
    cv2.LINE_AA,
  )
  return overlay


def _forward_track_features(
  previous_gray: np.ndarray,
  current_gray: np.ndarray,
  points: np.ndarray,
) -> np.ndarray:
  if points.size == 0:
    return points

  next_points, status, _ = cv2.calcOpticalFlowPyrLK(
    previous_gray,
    current_gray,
    points,
    None,
    winSize=(31, 31),
    maxLevel=3,
    criteria=(cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 20, 0.03),
  )

  if next_points is None or status is None:
    return np.empty((0, 1, 2), dtype=np.float32)

  valid = status.reshape(-1) == 1
  return next_points[valid].reshape(-1, 1, 2).astype(np.float32)


def _refresh_cluster(
  gray_frame: np.ndarray,
  centroid: np.ndarray,
  frame_width: int,
  frame_height: int,
  min_features: int,
  current_cluster: np.ndarray,
) -> np.ndarray:
  if current_cluster.shape[0] >= min_features:
    return current_cluster

  refreshed = _detect_feature_cluster(
    gray_frame,
    (float(centroid[0]), float(centroid[1])),
    frame_width,
    frame_height,
    radius_x=44,
    radius_y=34,
    max_corners=18,
  )
  return refreshed


def _extract_baseline_video_metrics(baseline_metrics: dict[str, Any] | None) -> dict[str, float]:
  if not baseline_metrics:
    return {}

  if "video" in baseline_metrics and isinstance(baseline_metrics["video"], dict):
    baseline_metrics = baseline_metrics["video"]
  if "video_metrics" in baseline_metrics and isinstance(baseline_metrics["video_metrics"], dict):
    baseline_metrics = baseline_metrics["video_metrics"]

  api_metrics = baseline_metrics.get("api_metrics") if isinstance(baseline_metrics, dict) else None
  if isinstance(api_metrics, dict):
    return {
      key: float(value)
      for key, value in api_metrics.items()
      if isinstance(value, (int, float))
    }

  return {
    key: float(value)
    for key, value in baseline_metrics.items()
    if isinstance(value, (int, float))
  }


def analyze_video(
  video_path: str | Path,
  annotated_output_path: str | Path | None = None,
  left_point: tuple[float, float] | None = None,
  right_point: tuple[float, float] | None = None,
  max_frames: int | None = None,
  baseline_metrics: dict[str, Any] | None = None,
  anchor_mode: str = "top_anchor_geometry",
) -> dict[str, Any]:
  capture = cv2.VideoCapture(str(video_path))
  if not capture.isOpened():
    raise FileNotFoundError(f"Could not open video: {video_path}")

  ok, first_frame = capture.read()
  if not ok or first_frame is None:
    raise RuntimeError("Could not read the first frame from the video.")

  frame_height, frame_width = first_frame.shape[:2]
  fps = float(capture.get(cv2.CAP_PROP_FPS) or 30.0)

  if left_point is None or right_point is None:
    left_point, right_point = _auto_anchor_points(first_frame)

  previous_gray = cv2.cvtColor(first_frame, cv2.COLOR_BGR2GRAY)
  left_cluster = _detect_feature_cluster(previous_gray, left_point, frame_width, frame_height)
  right_cluster = _detect_feature_cluster(previous_gray, right_point, frame_width, frame_height)
  initial_left_cluster_count = max(1, left_cluster.shape[0])
  initial_right_cluster_count = max(1, right_cluster.shape[0])

  left_centroid = _cluster_centroid(left_cluster)
  right_centroid = _cluster_centroid(right_cluster)
  first_left_centroid = left_centroid.copy()
  first_right_centroid = right_centroid.copy()

  fourcc = cv2.VideoWriter_fourcc(*"mp4v")
  writer: cv2.VideoWriter | None = None
  if annotated_output_path:
    writer = cv2.VideoWriter(
      str(annotated_output_path),
      fourcc,
      fps,
      (frame_width, frame_height),
    )

  y_left: list[float] = [float(left_centroid[1])]
  y_right: list[float] = [float(right_centroid[1])]
  x_left: list[float] = [float(left_centroid[0])]
  x_right: list[float] = [float(right_centroid[0])]
  anchor_confidence_samples: list[float] = [
    float(
      ((left_cluster.shape[0] / initial_left_cluster_count) + (right_cluster.shape[0] / initial_right_cluster_count))
      / 2.0
    )
  ]
  frame_count = 1

  baseline_reference = _extract_baseline_video_metrics(baseline_metrics)
  initial_anchor_span_px = float(abs(right_centroid[0] - left_centroid[0])) or float(frame_width * 0.6)
  initial_top_slope_deg = float(
    np.degrees(
      np.arctan2(float(right_centroid[1] - left_centroid[1]), float((right_centroid[0] - left_centroid[0]) or 1.0))
    )
  )
  baseline_top_slope_deg = float(
    baseline_reference.get("topSlopeDeg", baseline_reference.get("baselineTopSlopeDeg", initial_top_slope_deg))
  )

  initial_slope_deviation_deg = abs(initial_top_slope_deg - baseline_top_slope_deg)
  initial_vertical_difference = abs(float(left_centroid[1]) - float(right_centroid[1]))
  if writer is not None:
    writer.write(
      _draw_overlay(
        first_frame,
        left_centroid,
        right_centroid,
        left_cluster,
        right_cluster,
        initial_vertical_difference,
        initial_top_slope_deg,
        initial_slope_deviation_deg,
        0,
      )
    )

  while True:
    if max_frames is not None and frame_count >= max_frames:
      break

    ok, frame = capture.read()
    if not ok or frame is None:
      break

    current_gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)

    left_cluster = _forward_track_features(previous_gray, current_gray, left_cluster)
    right_cluster = _forward_track_features(previous_gray, current_gray, right_cluster)

    if left_cluster.size == 0 or right_cluster.size == 0:
      break

    left_centroid = _cluster_centroid(left_cluster)
    right_centroid = _cluster_centroid(right_cluster)

    left_cluster = _refresh_cluster(
      current_gray,
      left_centroid,
      frame_width,
      frame_height,
      min_features=max(4, initial_left_cluster_count // 2),
      current_cluster=left_cluster,
    )
    right_cluster = _refresh_cluster(
      current_gray,
      right_centroid,
      frame_width,
      frame_height,
      min_features=max(4, initial_right_cluster_count // 2),
      current_cluster=right_cluster,
    )

    left_centroid = _cluster_centroid(left_cluster)
    right_centroid = _cluster_centroid(right_cluster)
    previous_gray = current_gray

    y_left.append(float(left_centroid[1]))
    y_right.append(float(right_centroid[1]))
    x_left.append(float(left_centroid[0]))
    x_right.append(float(right_centroid[0]))

    confidence = (
      (left_cluster.shape[0] / initial_left_cluster_count) +
      (right_cluster.shape[0] / initial_right_cluster_count)
    ) / 2.0
    anchor_confidence_samples.append(float(max(0.0, min(1.0, confidence))))

    vertical_difference = abs(float(left_centroid[1]) - float(right_centroid[1]))
    current_slope_deg = float(
      np.degrees(
        np.arctan2(
          float(right_centroid[1] - left_centroid[1]),
          float((right_centroid[0] - left_centroid[0]) or 1.0),
        )
      )
    )
    slope_deviation_deg = abs(current_slope_deg - baseline_top_slope_deg)

    if writer is not None:
      writer.write(
        _draw_overlay(
          frame,
          left_centroid,
          right_centroid,
          left_cluster,
          right_cluster,
          vertical_difference,
          current_slope_deg,
          slope_deviation_deg,
          frame_count,
        )
      )

    frame_count += 1

  capture.release()
  if writer is not None:
    writer.release()

  y_left_array = np.asarray(y_left, dtype=np.float32)
  y_right_array = np.asarray(y_right, dtype=np.float32)
  x_left_array = np.asarray(x_left, dtype=np.float32)
  x_right_array = np.asarray(x_right, dtype=np.float32)
  vertical_diff = np.abs(y_left_array - y_right_array)

  left_travel = y_left_array - y_left_array[0]
  right_travel = y_right_array - y_right_array[0]
  average_travel = (left_travel + right_travel) / 2.0
  travel_delta = np.abs(left_travel - right_travel)
  velocity = np.diff(average_travel, prepend=average_travel[0])
  acceleration = np.diff(velocity, prepend=velocity[0])
  jerk = np.diff(acceleration, prepend=acceleration[0])

  slope_series_deg = np.degrees(np.arctan2(y_right_array - y_left_array, np.maximum(1.0, x_right_array - x_left_array)))
  slope_deviation_deg = np.abs(slope_series_deg - baseline_top_slope_deg)

  max_vertical_difference_px = float(np.max(vertical_diff)) if vertical_diff.size else 0.0
  inferred_lower_edge_skew_px = float(
    np.max(np.abs(np.tan(np.radians(slope_deviation_deg)) * initial_anchor_span_px))
  ) if slope_deviation_deg.size else 0.0
  normalized_lift_asymmetry = _normalize_score(
    float(np.percentile(travel_delta, 95)) if travel_delta.size else 0.0,
    frame_height * 0.18,
  )
  twist_from_vertical = _normalize_score(
    float(np.percentile(vertical_diff, 95)) if vertical_diff.size else 0.0,
    frame_height * 0.18,
  )
  twist_from_slope = _normalize_score(
    float(np.percentile(slope_deviation_deg, 95)) if slope_deviation_deg.size else 0.0,
    5.0,
  )
  twist_severity = float(max(twist_from_vertical, twist_from_slope))
  jerk_score = _normalize_score(float(np.percentile(np.abs(jerk), 90)), frame_height * 0.015)
  slope_variance_score = _normalize_score(float(np.std(slope_series_deg)), 3.0)
  velocity_variance_score = _normalize_score(float(np.std(np.abs(velocity))), frame_height * 0.01)
  variance_score = float(max(velocity_variance_score, slope_variance_score))
  smoothness_score = float(
    max(0.0, min(1.0, 1.0 - ((jerk_score * 0.5) + (variance_score * 0.3) + (normalized_lift_asymmetry * 0.2))))
  )

  metrics = VideoMetrics(
    max_vertical_difference_px=max_vertical_difference_px,
    normalized_lift_asymmetry=normalized_lift_asymmetry,
    twist_severity=twist_severity,
    jerk_score=jerk_score,
    smoothness_score=smoothness_score,
    variance_score=variance_score,
    tracked_frames=frame_count,
    fps=fps,
    frame_width=frame_width,
    frame_height=frame_height,
    left_start=(float(first_left_centroid[0]), float(first_left_centroid[1])),
    right_start=(float(first_right_centroid[0]), float(first_right_centroid[1])),
    left_end=(float(left_centroid[0]), float(left_centroid[1])),
    right_end=(float(right_centroid[0]), float(right_centroid[1])),
    anchor_mode=anchor_mode,
    baseline_used=bool(baseline_reference),
    top_slope_deg=float(np.median(slope_series_deg)) if slope_series_deg.size else initial_top_slope_deg,
    baseline_top_slope_deg=baseline_top_slope_deg,
    max_slope_deviation_deg=float(np.max(slope_deviation_deg)) if slope_deviation_deg.size else 0.0,
    slope_variance_deg=float(np.std(slope_series_deg)) if slope_series_deg.size else 0.0,
    inferred_lower_edge_skew_px=inferred_lower_edge_skew_px,
    left_travel_px=float(np.max(np.abs(left_travel))) if left_travel.size else 0.0,
    right_travel_px=float(np.max(np.abs(right_travel))) if right_travel.size else 0.0,
    travel_delta_px=float(np.max(travel_delta)) if travel_delta.size else 0.0,
    anchor_tracking_confidence=float(np.mean(anchor_confidence_samples)),
    initial_anchor_span_px=initial_anchor_span_px,
  )

  return {
    "video_metrics": metrics.to_dict(),
    "annotated_video_path": str(annotated_output_path) if annotated_output_path else None,
  }
