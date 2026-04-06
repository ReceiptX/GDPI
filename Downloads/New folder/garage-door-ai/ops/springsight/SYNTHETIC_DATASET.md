# SpringSight Synthetic Dataset Workflow

This describes how to generate, index, and validate synthetic clips for SpringSight without touching production flows.

## Prereqs
- `python -m pip install -r ml/requirements.txt`
- `ffmpeg` available on PATH for audio extraction
- Blender installed and callable via `blender` CLI for generation
- Place generated MP4 clips in `ml/datasets/springsight/videos/`

## Steps
0) **Generate synthetic clips (optional)**
```
blender -b -P ml/blender/springsight_garage.py -- --output //../datasets/springsight/videos --clip-id clip_0001 --scenario spring_failure
```
Writes MP4 + JSON label into `videos/`.

1) **One-shot prepare (inventory + frames + audio)**
```
python -m ml.scripts.springsight_prepare_dataset --stride 1 --sample-rate 16000
```
Creates/refreshes `metadata/clip_inventory.csv`, `frames/`, and `audio/`.

Manual path if you prefer discrete steps:
- `python -m ml.scripts.springsight_inventory_videos`
- `python -m ml.scripts.springsight_extract_frames --stride 1`
- `python -m ml.scripts.springsight_extract_audio`

2) **Create splits**
```
python -m ml.scripts.springsight_make_splits --train 0.7 --val 0.15
```
Writes `metadata/split_manifest.csv`.

3) **Validate**
```
python -m ml.scripts.springsight_validate_dataset
```
Reports missing videos/frames/audio and split counts.

4) **Train prototype classifier**
```
python -m ml.training.springsight_classifier --dataset-root ml/datasets/springsight --epochs 5 --batch-size 16 --output ml/output/models/springsight_cls.pt
```
Uses frames + splits to train a MobileNetV3 scenario classifier.

5) **Evaluate models**
```
python -m ml.scripts.springsight_evaluate_predictions --preds preds.json --gts gts.json --out metrics.json
```

## Metadata conventions
- Keep clip ids filesystem-safe (no spaces).
- `metadata/prompts_used.csv` documents the generation prompts actually used.
- `metadata/scenarios.json` and `metadata/prompt_library.json` hold reusable building blocks.

## Door Fax diagnostic events
Model evaluation events can be written to Door Fax via `/api/springsight/dataset/log` so internal experiments stay tied to a door's history.
