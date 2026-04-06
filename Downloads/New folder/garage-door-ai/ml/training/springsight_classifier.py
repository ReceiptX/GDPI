"""
SpringSight scenario classifier (PyTorch) using frame-level sampling.

Inputs:
- clip_inventory.csv and split_manifest.csv under ml/datasets/springsight/metadata
- frames under ml/datasets/springsight/frames/<clip_id>/*.jpg

Usage:
  python -m ml.training.springsight_classifier \
    --dataset-root ml/datasets/springsight \
    --epochs 5 \
    --batch-size 16 \
    --output ml/output/models/springsight_cls.pt
"""

from __future__ import annotations

import argparse
import csv
import random
from pathlib import Path
from typing import Dict, List, Tuple

import torch
import torch.nn as nn
import torch.optim as optim
from PIL import Image
from torch.utils.data import DataLoader, Dataset
from torchvision import models, transforms


def load_inventory(dataset_root: Path):
  inv_path = dataset_root / "metadata" / "clip_inventory.csv"
  split_path = dataset_root / "metadata" / "split_manifest.csv"
  with inv_path.open("r", newline="", encoding="utf-8") as f:
    inv_rows = list(csv.DictReader(f))
  split_map = {}
  if split_path.exists():
    with split_path.open("r", newline="", encoding="utf-8") as f:
      for row in csv.DictReader(f):
        split_map[row["clip_id"]] = row["split"]
  records = []
  for row in inv_rows:
    clip_id = row["clip_id"]
    split = split_map.get(clip_id, row.get("split", "train"))
    scenario = row.get("scenario_id", "")
    if not scenario:
      continue
    records.append({"clip_id": clip_id, "scenario": scenario, "split": split})
  return records


class FrameDataset(Dataset):
  def __init__(self, dataset_root: Path, records: List[dict], labels: Dict[str, int], transform):
    self.dataset_root = dataset_root
    self.records = records
    self.labels = labels
    self.transform = transform
    self.frame_index: List[Tuple[str, Path]] = []
    for rec in records:
      frames_dir = dataset_root / "frames" / rec["clip_id"]
      for jpg in sorted(frames_dir.glob("*.jpg")):
        self.frame_index.append((rec["scenario"], jpg))

  def __len__(self):
    return len(self.frame_index)

  def __getitem__(self, idx):
    scenario, jpg = self.frame_index[idx]
    img = Image.open(jpg).convert("RGB")
    return self.transform(img), self.labels[scenario]


def train_epoch(model, loader, criterion, optimizer, device):
  model.train()
  total = correct = 0
  loss_sum = 0.0
  for x, y in loader:
    x, y = x.to(device), y.to(device)
    optimizer.zero_grad()
    out = model(x)
    loss = criterion(out, y)
    loss.backward()
    optimizer.step()
    loss_sum += loss.item() * x.size(0)
    preds = out.argmax(dim=1)
    total += y.size(0)
    correct += (preds == y).sum().item()
  return loss_sum / max(total, 1), correct / max(total, 1)


def eval_epoch(model, loader, criterion, device):
  model.eval()
  total = correct = 0
  loss_sum = 0.0
  with torch.no_grad():
    for x, y in loader:
      x, y = x.to(device), y.to(device)
      out = model(x)
      loss = criterion(out, y)
      loss_sum += loss.item() * x.size(0)
      preds = out.argmax(dim=1)
      total += y.size(0)
      correct += (preds == y).sum().item()
  return loss_sum / max(total, 1), correct / max(total, 1)


def main():
  parser = argparse.ArgumentParser(description="Train a SpringSight scenario classifier.")
  parser.add_argument("--dataset-root", default="ml/datasets/springsight")
  parser.add_argument("--epochs", type=int, default=5)
  parser.add_argument("--batch-size", type=int, default=16)
  parser.add_argument("--lr", type=float, default=1e-4)
  parser.add_argument("--output", default="ml/output/models/springsight_cls.pt")
  parser.add_argument("--img-size", type=int, default=224)
  args = parser.parse_args()

  device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
  root = Path(args.dataset_root)
  records = load_inventory(root)
  labels = {s: i for i, s in enumerate(sorted({r["scenario"] for r in records}))}

  train_recs = [r for r in records if r["split"] == "train"]
  val_recs = [r for r in records if r["split"] != "train"]

  transform = transforms.Compose([
    transforms.Resize((args.img_size, args.img_size)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
  ])

  train_ds = FrameDataset(root, train_recs, labels, transform)
  val_ds = FrameDataset(root, val_recs if val_recs else train_recs[: len(train_recs) // 4], labels, transform)

  train_loader = DataLoader(train_ds, batch_size=args.batch_size, shuffle=True, num_workers=2)
  val_loader = DataLoader(val_ds, batch_size=args.batch_size, shuffle=False, num_workers=2)

  model = models.mobilenet_v3_small(weights=models.MobileNet_V3_Small_Weights.DEFAULT)
  model.classifier[3] = nn.Linear(model.classifier[3].in_features, len(labels))
  model = model.to(device)

  criterion = nn.CrossEntropyLoss()
  optimizer = optim.Adam(model.parameters(), lr=args.lr)

  for epoch in range(1, args.epochs + 1):
    tr_loss, tr_acc = train_epoch(model, train_loader, criterion, optimizer, device)
    va_loss, va_acc = eval_epoch(model, val_loader, criterion, device)
    print(f"Epoch {epoch}: train loss {tr_loss:.4f}, acc {tr_acc:.3f} | val loss {va_loss:.4f}, acc {va_acc:.3f}")

  out_path = Path(args.output)
  out_path.parent.mkdir(parents=True, exist_ok=True)
  torch.save(
    {
      "state_dict": model.state_dict(),
      "labels": labels,
      "args": vars(args),
    },
    out_path,
  )
  print(f"Saved model to {out_path}")


if __name__ == "__main__":
  main()
