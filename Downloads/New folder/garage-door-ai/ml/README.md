# Custom Garage-Door Detector Pipeline

This folder contains a minimal workflow to train and serve a custom object detector for this app.

## SpringSight Monitor MVP

For predictive monitoring with prerecorded video and audio:

```bash
python ml/scripts/springsight_monitor_analyze.py --video path/to/door-cycle.mp4
```

Optional healthy baseline comparison:

```bash
python ml/scripts/springsight_monitor_analyze.py --video path/to/current-cycle.mp4 --baseline-json path/to/healthy-baseline.json
```

Outputs:

- annotated video
- multimodal JSON analysis
- API-ready payload for `/api/springsight/analyses/upload`

Live MVP capture:

```bash
python ml/scripts/springsight_live_monitor.py --config ml/configs/springsight-live.json --device-id <device-id> --api-base-url http://localhost:3000 --camera-source 0 --select-roi --capture-baseline --write-config
python ml/scripts/springsight_live_monitor.py --config ml/configs/springsight-live.json --run-once
```

This live worker:

- detects one open/close cycle from a fixed camera
- records video and a separate mic track
- runs the SpringSight analyzer in `phase2_live` mode
- uploads the result to `/api/springsight/analyses/upload`
- reuses a saved healthy baseline JSON when configured

Video tracking mode:

- top-anchor geometry tracking
- feature clusters near the top-left and top-right roller/anchor zones
- slope deviation and inferred lower-edge skew metrics

Core modules:

- `ml/springsight/video_analysis.py`
- `ml/springsight/audio_analysis.py`
- `ml/springsight/fusion.py`
- `ml/springsight/live_monitor.py`

## 1) Setup

From repo root:

```bash
python -m venv ml/.venv
ml/.venv/Scripts/activate
pip install --upgrade pip
pip install -r ml/requirements.txt
```

## 2) Prepare Dataset

- Label images in YOLO format (`.txt` per image).
- Use classes in `ml/data/classes.txt` (edit as needed).
- Build dataset structure:

```text
ml/datasets/garage-door/
  images/
    train/
    val/
    test/
  labels/
    train/
    val/
    test/
```

## Full Dataset Generator (video + audio)

To slice raw garage-door videos into model-ready clips with frames, audio, and splits:

```bash
python tools/generate_full_dataset.py ^
  --input-dir raw_videos ^
  --output-dir dataset ^
  --labels-csv examples/dataset_labels_template.csv ^
  --clip-seconds 3.5 ^
  --stride-seconds 1.5 ^
  --fps 24 ^
  --frame-sample-rate 4 ^
  --audio-rate 16000 ^
  --val-ratio 0.15 ^
  --test-ratio 0.15
```

Outputs land under `dataset/`:
- `manifest.jsonl`, class index, stats
- normalized clips, WAV audio, sampled frames
- deterministic train/val/test splits and an `review_queue.jsonl` for unlabeled windows

- Copy `ml/data/data.yaml.example` to `ml/data/data.yaml` and update paths if needed.

Optional: extract frames from service videos.

```bash
python ml/scripts/extract_frames.py --input ml/raw-videos --output ml/datasets/garage-door/images/train --every-n 15
```

## 3) Train

```bash
python ml/scripts/train_yolo.py --data ml/data/data.yaml --model yolo11n.pt --epochs 100 --imgsz 960
```

Weights will be in `ml/runs/.../weights/best.pt`.

## 4) Export ONNX (optional)

```bash
python ml/scripts/export_onnx.py --weights ml/runs/garage-door/weights/best.pt --imgsz 960
```

## 5) Start Detector Server

```bash
set CUSTOM_MODEL_PATH=ml/runs/garage-door/weights/best.pt
uvicorn ml.scripts.serve_detector:app --host 127.0.0.1 --port 8001 --reload
```

The server exposes:

- `GET /health`
- `POST /detect` with payload:

```json
{
  "image_data_url": "data:image/jpeg;base64,...",
  "confidence": 0.35,
  "iou": 0.45,
  "max_detections": 15
}
```

## 6) Connect to Next.js App

In `.env.local`:

```env
NEXT_PUBLIC_CUSTOM_DETECTOR=true
DETECTOR_URL=http://127.0.0.1:8001/detect
DETECTOR_TIMEOUT_MS=8000
```

Then restart Next dev server. In live camera UI, switch detector mode to `Custom Server`.
