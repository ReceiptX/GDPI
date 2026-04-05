import argparse

from ultralytics import YOLO


def main():
  parser = argparse.ArgumentParser()
  parser.add_argument("--data", required=True, help="Path to dataset yaml")
  parser.add_argument("--model", default="yolo11n.pt", help="Base model or checkpoint")
  parser.add_argument("--imgsz", type=int, default=960)
  parser.add_argument("--epochs", type=int, default=100)
  parser.add_argument("--batch", type=int, default=16)
  parser.add_argument("--device", default="0", help="0,1 or cpu")
  parser.add_argument("--project", default="ml/runs")
  parser.add_argument("--name", default="garage-door")
  parser.add_argument("--workers", type=int, default=8)
  args = parser.parse_args()

  model = YOLO(args.model)
  model.train(
    data=args.data,
    imgsz=args.imgsz,
    epochs=args.epochs,
    batch=args.batch,
    device=args.device,
    project=args.project,
    name=args.name,
    workers=args.workers,
    cache=False,
    verbose=True,
  )


if __name__ == "__main__":
  main()
