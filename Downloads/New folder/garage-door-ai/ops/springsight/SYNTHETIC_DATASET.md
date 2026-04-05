# SpringSight Synthetic Dataset Workflow

This describes how to generate, index, and validate synthetic clips for SpringSight without touching production flows.

## Prereqs
- `python -m pip install -r ml/requirements.txt`
- `ffmpeg` available on PATH for audio extraction
- Place generated MP4 clips in `ml/datasets/springsight/videos/`

## Steps
1) **Index videos**
```
python -m ml.scripts.springsight_inventory_videos
```
Produces/updates `metadata/clip_inventory.csv` with duration and paths.

2) **Extract frames**
```
python -m ml.scripts.springsight_extract_frames --stride 1
```
Frames land in `frames/<clip_id>/`.

3) **Extract audio (optional)**
```
python -m ml.scripts.springsight_extract_audio
```
Writes `audio/<clip_id>.wav`.

4) **Create splits**
```
python -m ml.scripts.springsight_make_splits --train 0.7 --val 0.15
```
Writes `metadata/split_manifest.csv`.

5) **Validate**
```
python -m ml.scripts.springsight_validate_dataset
```
Reports missing videos/frames/audio and split counts.

6) **Evaluate models**
```
python -m ml.scripts.springsight_evaluate_predictions --preds preds.json --gts gts.json --out metrics.json
```

## Metadata conventions
- Keep clip ids filesystem-safe (no spaces).
- `metadata/prompts_used.csv` documents the generation prompts actually used.
- `metadata/scenarios.json` and `metadata/prompt_library.json` hold reusable building blocks.

## Door Fax diagnostic events
Model evaluation events can be written to Door Fax via `/api/springsight/dataset/log` so internal experiments stay tied to a door’s history.
