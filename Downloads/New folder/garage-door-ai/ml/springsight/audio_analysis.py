from __future__ import annotations

from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

import librosa
import numpy as np
from scipy.signal import find_peaks


@dataclass
class AudioEvent:
  timestamp_sec: float
  sound_type: str
  severity: float

  def to_api_dict(self) -> dict[str, Any]:
    return {
      "timestampSec": round(self.timestamp_sec, 3),
      "soundType": self.sound_type,
      "severity": round(self.severity, 4),
    }


@dataclass
class AudioMetrics:
  overall_severity: float
  screech_severity: float
  grinding_severity: float
  popping_severity: float
  hard_landing_severity: float
  repeated_event_count: int
  events: list[AudioEvent]
  sample_rate: int
  duration_sec: float

  def to_api_metrics(self) -> dict[str, Any]:
    return {
      "overallSeverity": round(self.overall_severity, 4),
      "screechSeverity": round(self.screech_severity, 4),
      "grindingSeverity": round(self.grinding_severity, 4),
      "poppingSeverity": round(self.popping_severity, 4),
      "hardLandingSeverity": round(self.hard_landing_severity, 4),
      "repeatedEventCount": int(self.repeated_event_count),
      "events": [event.to_api_dict() for event in self.events],
    }

  def to_dict(self) -> dict[str, Any]:
    data = asdict(self)
    data["events"] = [event.to_api_dict() for event in self.events]
    data["api_metrics"] = self.to_api_metrics()
    return data


def _normalize(values: np.ndarray) -> np.ndarray:
  if values.size == 0:
    return values
  high = float(np.percentile(values, 95))
  if high <= 1e-6:
    return np.zeros_like(values)
  return np.clip(values / high, 0.0, 1.0)


def _group_runs(mask: np.ndarray) -> list[tuple[int, int]]:
  runs: list[tuple[int, int]] = []
  start: int | None = None
  for index, active in enumerate(mask.tolist()):
    if active and start is None:
      start = index
    elif not active and start is not None:
      runs.append((start, index - 1))
      start = None
  if start is not None:
    runs.append((start, len(mask) - 1))
  return runs


def _events_from_runs(
  runs: list[tuple[int, int]],
  times: np.ndarray,
  severity_signal: np.ndarray,
  sound_type: str,
) -> tuple[list[AudioEvent], float]:
  events: list[AudioEvent] = []
  peak_severity = 0.0
  for start, end in runs:
    event_severity = float(np.max(severity_signal[start : end + 1]))
    timestamp = float(times[start + ((end - start) // 2)])
    events.append(AudioEvent(timestamp_sec=timestamp, sound_type=sound_type, severity=event_severity))
    peak_severity = max(peak_severity, event_severity)
  return events, peak_severity


def analyze_audio(input_path: str | Path) -> dict[str, Any]:
  samples, sample_rate = librosa.load(str(input_path), sr=None, mono=True)
  duration_sec = float(len(samples) / sample_rate) if sample_rate else 0.0

  hop_length = 512
  rms = librosa.feature.rms(y=samples, frame_length=2048, hop_length=hop_length)[0]
  centroid = librosa.feature.spectral_centroid(y=samples, sr=sample_rate, hop_length=hop_length)[0]
  bandwidth = librosa.feature.spectral_bandwidth(y=samples, sr=sample_rate, hop_length=hop_length)[0]
  flatness = librosa.feature.spectral_flatness(y=samples, hop_length=hop_length)[0]
  onset = librosa.onset.onset_strength(y=samples, sr=sample_rate, hop_length=hop_length)

  times = librosa.frames_to_time(np.arange(len(rms)), sr=sample_rate, hop_length=hop_length)

  rms_norm = _normalize(rms)
  centroid_norm = _normalize(centroid)
  bandwidth_norm = _normalize(bandwidth)
  flatness_norm = _normalize(flatness)
  onset_norm = _normalize(onset)

  pop_peaks, _ = find_peaks(onset_norm, height=0.62, distance=3)
  pop_events = [
    AudioEvent(
      timestamp_sec=float(times[peak]),
      sound_type="popping",
      severity=float(min(1.0, (onset_norm[peak] * 0.7) + (rms_norm[peak] * 0.3))),
    )
    for peak in pop_peaks
    if rms_norm[peak] > 0.25
  ]
  popping_severity = max((event.severity for event in pop_events), default=0.0)

  screech_mask = (centroid > 3200.0) & (bandwidth > 1800.0) & (rms_norm > 0.18)
  screech_events, screech_severity = _events_from_runs(
    _group_runs(screech_mask),
    times,
    np.clip((centroid_norm * 0.6) + (bandwidth_norm * 0.25) + (rms_norm * 0.15), 0.0, 1.0),
    "screeching",
  )

  grinding_mask = (flatness > 0.22) & (bandwidth > 1200.0) & (rms_norm > 0.15)
  grinding_events, grinding_severity = _events_from_runs(
    _group_runs(grinding_mask),
    times,
    np.clip((flatness_norm * 0.5) + (bandwidth_norm * 0.3) + (rms_norm * 0.2), 0.0, 1.0),
    "grinding",
  )

  bang_peaks, _ = find_peaks(rms_norm, height=0.72, distance=4)
  bang_events = [
    AudioEvent(
      timestamp_sec=float(times[peak]),
      sound_type="banging",
      severity=float(min(1.0, (rms_norm[peak] * 0.65) + (onset_norm[peak] * 0.35))),
    )
    for peak in bang_peaks
    if onset_norm[peak] > 0.45
  ]

  hard_landing_events: list[AudioEvent] = []
  hard_landing_severity = 0.0
  if times.size:
    late_start = duration_sec * 0.75
    late_bangs = [event for event in bang_events if event.timestamp_sec >= late_start]
    if late_bangs:
      hard_landing_severity = max(event.severity for event in late_bangs)
      strongest = max(late_bangs, key=lambda event: event.severity)
      hard_landing_events.append(
        AudioEvent(
          timestamp_sec=strongest.timestamp_sec,
          sound_type="hard_landing",
          severity=float(hard_landing_severity),
        )
      )

  combined_events = pop_events + screech_events + grinding_events + bang_events + hard_landing_events
  combined_events.sort(key=lambda event: event.timestamp_sec)
  repeated_event_count = len([event for event in combined_events if event.severity >= 0.35])

  overall_severity = float(
    min(
      1.0,
      max(
        popping_severity * 0.35 + screech_severity * 0.2 + grinding_severity * 0.15 + hard_landing_severity * 0.3,
        repeated_event_count / 10.0,
      ),
    )
  )

  metrics = AudioMetrics(
    overall_severity=overall_severity,
    screech_severity=float(screech_severity),
    grinding_severity=float(grinding_severity),
    popping_severity=float(popping_severity),
    hard_landing_severity=float(hard_landing_severity),
    repeated_event_count=repeated_event_count,
    events=combined_events,
    sample_rate=int(sample_rate),
    duration_sec=duration_sec,
  )

  return {
    "audio_metrics": metrics.to_dict(),
  }
