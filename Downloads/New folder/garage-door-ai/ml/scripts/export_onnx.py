import argparse

from ultralytics import YOLO


def main():
  parser = argparse.ArgumentParser()
  parser.add_argument("--weights", required=True, help="Path to .pt weights")
  parser.add_argument("--imgsz", type=int, default=960)
  parser.add_argument("--opset", type=int, default=12)
  parser.add_argument("--dynamic", action="store_true")
  args = parser.parse_args()

  model = YOLO(args.weights)
  model.export(
    format="onnx",
    imgsz=args.imgsz,
    dynamic=args.dynamic,
    opset=args.opset,
    simplify=True,
  )


if __name__ == "__main__":
  main()
