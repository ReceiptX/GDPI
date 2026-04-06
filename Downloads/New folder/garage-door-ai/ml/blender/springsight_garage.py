"""
SpringSight Blender generator for synthetic garage-door clips.

Usage (inside Blender):
  blender -b -P ml/blender/springsight_garage.py -- \
    --output //../datasets/springsight/videos \
    --clip-id clip_1001 \
    --scenario balanced \
    --fps 24 \
    --duration 6.0

Scenarios:
- balanced: smooth open-close
- loose_cable: slight tilt and wobble on close
- spring_failure: opens, then drops and stalls mid-close

Each run renders a full open-close cycle and writes MP4 + JSON sidecar with scenario label.
"""

import argparse
import json
import math
import os
import random
import subprocess
import sys
from pathlib import Path

import bpy


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()
    for block in bpy.data.meshes:
        bpy.data.meshes.remove(block)
    for mat in bpy.data.materials:
        bpy.data.materials.remove(mat)


def create_sectional_door(panels=4, width=4.0, height=2.4, depth=0.05):
    panel_height = height / panels
    door_objects = []
    for i in range(panels):
        z = panel_height * (i + 0.5)
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, z))
        panel = bpy.context.object
        panel.scale = (width / 2, depth / 2, panel_height / 2)
        panel.name = f"panel_{i}"
        door_objects.append(panel)
    return door_objects


def create_tracks(width=4.2, height=2.6):
    mat = bpy.data.materials.new("TrackMat")
    mat.diffuse_color = (0.6, 0.6, 0.6, 1)
    for x in (-width / 2, width / 2):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, -0.2, height / 2))
        col = bpy.context.object
        col.scale = (0.04, 0.04, height / 2)
        col.data.materials.append(mat)


def create_camera(width=4.0, height=2.4, dist=5.5):
    bpy.ops.object.camera_add(location=(0, -dist, height / 2), rotation=(math.radians(90), 0, 0))
    cam = bpy.context.object
    cam.data.lens = 35
    cam.data.sensor_width = 32
    bpy.context.scene.camera = cam


def create_light():
    bpy.ops.object.light_add(type="AREA", location=(0, -3, 3))
    light = bpy.context.object
    light.data.energy = 600
    light.data.size = 6


def set_render(output_path: Path, fps: int, duration: float):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.render.image_settings.color_depth = "8"
    scene.render.resolution_x = 854
    scene.render.resolution_y = 480
    scene.render.fps = fps
    scene.frame_start = 1
    scene.frame_end = int(duration * fps)
    scene.render.filepath = str(output_path / "")

    # Render PNG frames; we'll stitch to MP4 via ffmpeg afterward. Blender build lacks FFMPEG.
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"


def animate_panels(panels, fps: int, duration: float, scenario: str):
    total_frames = int(duration * fps)
    open_frames = total_frames // 2
    close_frames = total_frames - open_frames

    def panel_offset(frame_idx, phase):
        # phase 0->1 for opening, 1->0 for closing
        return phase

    for idx, panel in enumerate(panels):
        panel.keyframe_insert(data_path="location", frame=1)
        # Opening
        for f in range(open_frames + 1):
            phase = f / open_frames
            lift = phase * (2.4 + 0.1)
            panel.location.z = (idx + 0.5) * (2.4 / len(panels)) + lift
            panel.keyframe_insert(data_path="location", frame=f + 1)
        # Closing
        for f in range(close_frames + 1):
            phase = 1 - f / close_frames
            lift = phase * (2.4 + 0.1)
            frame = open_frames + f + 1
            panel.location.z = (idx + 0.5) * (2.4 / len(panels)) + lift
            panel.keyframe_insert(data_path="location", frame=frame)

    if scenario == "loose_cable":
        wobble = 0.08
        for f in range(total_frames + 1):
          phase = f / total_frames
          tilt = math.sin(phase * math.pi * 2) * wobble
          for panel in panels:
            panel.rotation_euler[0] = tilt
            panel.keyframe_insert(data_path="rotation_euler", frame=f + 1)

    if scenario == "spring_failure":
        drop_frame = open_frames + int(close_frames * 0.3)
        for panel in panels:
            panel.keyframe_insert(data_path="location", frame=drop_frame)
            panel.location.z -= 0.8
            panel.keyframe_insert(data_path="location", frame=drop_frame + fps // 6)


def add_materials(panels):
    mat = bpy.data.materials.new("DoorMat")
    mat.diffuse_color = (0.75, 0.77, 0.8, 1)
    for panel in panels:
        panel.data.materials.append(mat)


def parse_args():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    parser = argparse.ArgumentParser(description="SpringSight Blender garage door generator")
    parser.add_argument("--output", required=True, help="Output directory for MP4")
    parser.add_argument("--clip-id", required=True, help="Clip id, e.g., clip_2001")
    parser.add_argument("--scenario", choices=["balanced", "loose_cable", "spring_failure"], default="balanced")
    parser.add_argument("--fps", type=int, default=24)
    parser.add_argument("--duration", type=float, default=6.0)
    return parser.parse_args(argv)


def main():
    args = parse_args()
    clear_scene()
    create_camera()
    create_light()
    panels = create_sectional_door()
    create_tracks()
    add_materials(panels)

    output_dir = Path(bpy.path.abspath(args.output))
    output_dir.mkdir(parents=True, exist_ok=True)
    video_path = output_dir / f"{args.clip_id}.mp4"
    label_path = output_dir / f"{args.clip_id}.json"

    animate_panels(panels, fps=args.fps, duration=args.duration, scenario=args.scenario)
    set_render(video_path, fps=args.fps, duration=args.duration)

    # Render PNG frames, then stitch into MP4 with ffmpeg.
    frames_dir = output_dir / f"{args.clip_id}_frames"
    frames_dir.mkdir(parents=True, exist_ok=True)
    bpy.context.scene.render.filepath = str(frames_dir / args.clip_id)
    bpy.ops.render.render(animation=True)
    pattern = str(frames_dir / f"{args.clip_id}####.png")
    cmd = [
        "ffmpeg",
        "-y",
        "-framerate",
        str(args.fps),
        "-i",
        pattern,
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        str(video_path),
    ]
    subprocess.run(cmd, check=True)
    # Clean up frames to save space
    for png in frames_dir.glob("*.png"):
        png.unlink()
    frames_dir.rmdir()

    meta = {
        "clip_id": args.clip_id,
        "scenario": args.scenario,
        "fps": args.fps,
        "duration_sec": args.duration,
        "video_path": str(video_path),
    }
    with label_path.open("w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)
    print(f"Rendered {video_path} with label {args.scenario}")


if __name__ == "__main__":
    main()
