import base64
import os
import time
from pathlib import Path
from typing import Any

import cv2
import numpy as np
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from ultralytics import YOLO


class DetectRequest(BaseModel):
  image_data_url: str
  confidence: float = Field(default=0.35, ge=0, le=1)
  iou: float = Field(default=0.45, ge=0, le=1)
  max_detections: int = Field(default=15, ge=1, le=100)


app = FastAPI(title="Garage Door Detector")
_model: YOLO | None = None
_model_name = ""


def _load_model() -> YOLO:
  global _model
  global _model_name
  if _model is not None:
    return _model

  model_path = os.getenv("CUSTOM_MODEL_PATH", "ml/runs/garage-door/weights/best.pt")
  if not Path(model_path).exists():
    raise RuntimeError(
      f"Model not found at {model_path}. Set CUSTOM_MODEL_PATH to your trained weights."
    )

  _model = YOLO(model_path)
  _model_name = Path(model_path).name
  return _model


def _decode_data_url(data_url: str) -> np.ndarray:
  if "," not in data_url:
    raise ValueError("Invalid data URL")
  header, encoded = data_url.split(",", 1)
  if not header.startswith("data:image/"):
    raise ValueError("Only image data URLs are supported")

  raw = base64.b64decode(encoded)
  arr = np.frombuffer(raw, dtype=np.uint8)
  image = cv2.imdecode(arr, cv2.IMREAD_COLOR)
  if image is None:
    raise ValueError("Failed to decode image bytes")
  return image


def _to_detection(box: Any, names: Any):
  x1, y1, x2, y2 = box.xyxy[0].tolist()
  conf = float(box.conf[0].item())
  cls_id = int(box.cls[0].item())

  if isinstance(names, dict):
    label = str(names.get(cls_id, cls_id))
  elif isinstance(names, list) and 0 <= cls_id < len(names):
    label = str(names[cls_id])
  else:
    label = str(cls_id)

  return {
    "label": label,
    "score": conf,
    "x": float(x1),
    "y": float(y1),
    "width": float(max(0.0, x2 - x1)),
    "height": float(max(0.0, y2 - y1)),
  }


@app.get("/health")
def health():
  try:
    _load_model()
  except Exception as err:
    return {"ok": False, "error": str(err)}
  return {"ok": True, "model": _model_name}


@app.post("/detect")
def detect(payload: DetectRequest):
  try:
    model = _load_model()
    image = _decode_data_url(payload.image_data_url)
  except Exception as err:
    raise HTTPException(status_code=400, detail=str(err)) from err

  started = time.perf_counter()
  try:
    result = model.predict(
      source=image,
      conf=payload.confidence,
      iou=payload.iou,
      max_det=payload.max_detections,
      verbose=False,
    )[0]
  except Exception as err:
    raise HTTPException(status_code=500, detail=f"Inference failed: {err}") from err

  elapsed_ms = round((time.perf_counter() - started) * 1000.0, 2)
  boxes = result.boxes or []
  detections = [_to_detection(box, result.names) for box in boxes]

  return {
    "detections": detections,
    "model": _model_name,
    "elapsedMs": elapsed_ms,
  }
