"use client";

import { useEffect, useRef, useState } from "react";
import type { DetectResponse } from "@/types";

/* eslint-disable react-hooks/exhaustive-deps */

type Props = { files: File[]; onFiles: (files: File[]) => void };

type DetectionBox = {
  id: string;
  className: string;
  score: number;
  bbox: [number, number, number, number];
};

const MAX_FILES = 6;
const AUTO_CAPTURE_INTERVAL_MS = 1200;
const DETECTION_INTERVAL_MS = 450;
const DETECTION_MIN_SCORE = 0.35;
const DETECTION_MAX_BOXES = 8;
const VIDEO_AUTO_STOP_MS = 20000;
const CUSTOM_SERVER_DETECTOR_ENABLED = process.env.NEXT_PUBLIC_CUSTOM_DETECTOR === "true";
const IMAGE_EXTENSIONS = new Set([
  "jpg",
  "jpeg",
  "png",
  "webp",
  "gif",
  "bmp",
  "heic",
  "heif",
  "tif",
  "tiff",
]);
const VIDEO_EXTENSIONS = new Set(["mp4", "mov", "webm", "m4v", "avi", "mkv"]);

function getFileExtension(filename: string) {
  const dot = filename.lastIndexOf(".");
  if (dot < 0 || dot === filename.length - 1) {
    return "";
  }
  return filename.slice(dot + 1).toLowerCase();
}

function isSupportedMedia(file: File) {
  if (file.type.startsWith("image/") || file.type.startsWith("video/")) {
    return true;
  }
  const ext = getFileExtension(file.name);
  return IMAGE_EXTENSIONS.has(ext) || VIDEO_EXTENSIONS.has(ext);
}

function getSupportedVideoMimeType() {
  if (typeof MediaRecorder === "undefined") {
    return "";
  }
  const candidates = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || "";
}

export default function PhotoDropzone({ files, onFiles }: Props) {
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const autoCaptureTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const detectionTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const filesRef = useRef<File[]>(files);
  const captureInFlightRef = useRef(false);
  const detectInFlightRef = useRef(false);
  const detectorRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const discardRecordingOnStopRef = useRef(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [autoCaptureActive, setAutoCaptureActive] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [detectorMode, setDetectorMode] = useState<"custom" | "coco">(
    CUSTOM_SERVER_DETECTOR_ENABLED ? "custom" : "coco",
  );
  const [customModelName, setCustomModelName] = useState("");
  const [detectorLoading, setDetectorLoading] = useState(false);
  const [detectorError, setDetectorError] = useState("");
  const [detections, setDetections] = useState<DetectionBox[]>([]);
  const [frameSize, setFrameSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    filesRef.current = files;
  }, [files]);

  // Intentionally run once; cleanup handles any current refs.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    return () => {
      clearAutoCaptureTimer();
      clearDetectionTimer();
      clearRecordingTimeout();
      stopRecorder(true);
      stopStream();
    };
  }, []);

  // Timer lifecycle is keyed to these state flags; captureFrame uses refs for latest values.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!autoCaptureActive || !cameraActive || isRecording) {
      clearAutoCaptureTimer();
      return;
    }

    clearAutoCaptureTimer();
    autoCaptureTimerRef.current = setInterval(() => {
      if (captureInFlightRef.current) {
        return;
      }
      captureInFlightRef.current = true;
      void captureFrame().finally(() => {
        captureInFlightRef.current = false;
      });
    }, AUTO_CAPTURE_INTERVAL_MS);

    return () => clearAutoCaptureTimer();
  }, [autoCaptureActive, cameraActive, isRecording]);

  // Detection loop is keyed by camera + mode; detectFrame reads latest refs/state.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!cameraActive) {
      clearDetectionTimer();
      setDetections([]);
      return;
    }

    let cancelled = false;
    async function startDetection() {
      if (detectorMode === "coco") {
        const detector = await ensureDetector();
        if (!detector || cancelled) {
          return;
        }
      }

      await detectFrame();
      const loopIntervalMs = detectorMode === "custom" ? 1200 : DETECTION_INTERVAL_MS;
      detectionTimerRef.current = setInterval(() => {
        if (detectInFlightRef.current) {
          return;
        }
        void detectFrame();
      }, loopIntervalMs);
    }

    void startDetection();

    return () => {
      cancelled = true;
      clearDetectionTimer();
      setDetections([]);
    };
  }, [cameraActive, detectorMode]);

  function clearAutoCaptureTimer() {
    if (autoCaptureTimerRef.current) {
      clearInterval(autoCaptureTimerRef.current);
      autoCaptureTimerRef.current = null;
    }
  }

  function clearDetectionTimer() {
    if (detectionTimerRef.current) {
      clearInterval(detectionTimerRef.current);
      detectionTimerRef.current = null;
    }
  }

  function clearRecordingTimeout() {
    if (recordingTimeoutRef.current) {
      clearTimeout(recordingTimeoutRef.current);
      recordingTimeoutRef.current = null;
    }
  }

  function stopStream() {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }

  function addFile(file: File) {
    const currentFiles = filesRef.current;
    if (currentFiles.length >= MAX_FILES) {
      setAutoCaptureActive(false);
      setCameraError(`You can upload up to ${MAX_FILES} files.`);
      return false;
    }
    const next = [...currentFiles, file].slice(0, MAX_FILES);
    filesRef.current = next;
    onFiles(next);
    return true;
  }

  function mergeSelectedFiles(list: File[]) {
    const filtered = list.filter(isSupportedMedia);
    if (!filtered.length) {
      setCameraError("No supported media found in selection.");
      return;
    }

    setCameraError("");
    let next = [...filesRef.current];
    for (const file of filtered) {
      if (next.length >= MAX_FILES) {
        break;
      }
      next = [...next, file];
    }
    filesRef.current = next;
    onFiles(next);
  }

  function handleSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const list = e.target.files ? Array.from(e.target.files) : [];
    mergeSelectedFiles(list);
    e.target.value = "";
  }

  function openUploadPicker() {
    uploadInputRef.current?.click();
  }

  function openGalleryPicker() {
    galleryInputRef.current?.click();
  }

  async function ensureDetector() {
    if (detectorRef.current) {
      return detectorRef.current;
    }
    setDetectorLoading(true);
    setDetectorError("");
    try {
      const tf = await import("@tensorflow/tfjs");
      await tf.setBackend("webgl").catch(() => undefined);
      await tf.ready();
      const coco = await import("@tensorflow-models/coco-ssd");
      const model = await coco.load({ base: "lite_mobilenet_v2" });
      detectorRef.current = model;
      return model;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load neural detector.";
      setDetectorError(message);
      return null;
    } finally {
      setDetectorLoading(false);
    }
  }

  async function startCamera() {
    try {
      setCameraError("");
      setDetectorError("");
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Camera is not supported in this browser.");
      }

      stopStream();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        // Video recording includes microphone audio by default.
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setCameraActive(true);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to start camera.";
      setCameraError(message);
      setCameraActive(false);
      setAutoCaptureActive(false);
      setIsRecording(false);
    }
  }

  function stopRecorder(discard: boolean) {
    const recorder = mediaRecorderRef.current;
    if (!recorder) {
      return;
    }
    discardRecordingOnStopRef.current = discard;
    clearRecordingTimeout();
    if (recorder.state !== "inactive") {
      recorder.stop();
    } else {
      mediaRecorderRef.current = null;
      setIsRecording(false);
      recordedChunksRef.current = [];
    }
  }

  function stopCamera() {
    clearAutoCaptureTimer();
    clearDetectionTimer();
    stopRecorder(false);
    stopStream();
    setCameraActive(false);
    setAutoCaptureActive(false);
    setIsRecording(false);
    setDetections([]);
    setCustomModelName("");
  }

  async function startVideoRecording() {
    try {
      if (!cameraActive || !streamRef.current) {
        setCameraError("Start camera before recording video.");
        return;
      }
      if (isRecording) {
        return;
      }
      if (filesRef.current.length >= MAX_FILES) {
        setCameraError(`You can upload up to ${MAX_FILES} files.`);
        return;
      }
      if (typeof MediaRecorder === "undefined") {
        setCameraError("Video recording is not supported in this browser.");
        return;
      }

      const mimeType = getSupportedVideoMimeType();
      const recorder = mimeType
        ? new MediaRecorder(streamRef.current, { mimeType })
        : new MediaRecorder(streamRef.current);

      setCameraError("");
      setAutoCaptureActive(false);
      recordedChunksRef.current = [];
      discardRecordingOnStopRef.current = false;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        setCameraError("Video recording failed.");
      };

      recorder.onstop = () => {
        clearRecordingTimeout();
        const discard = discardRecordingOnStopRef.current;
        discardRecordingOnStopRef.current = false;
        mediaRecorderRef.current = null;
        setIsRecording(false);

        if (discard) {
          recordedChunksRef.current = [];
          return;
        }

        if (!recordedChunksRef.current.length) {
          setCameraError("No video data captured.");
          return;
        }

        const blobType = mimeType || "video/webm";
        const blob = new Blob(recordedChunksRef.current, { type: blobType });
        recordedChunksRef.current = [];

        const timestamp = Date.now();
        const ext = blobType.includes("mp4") ? "mp4" : "webm";
        const videoFile = new File([blob], `camera-video-${timestamp}.${ext}`, {
          type: blobType,
          lastModified: timestamp,
        });
        addFile(videoFile);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(400);
      setIsRecording(true);
      recordingTimeoutRef.current = setTimeout(() => {
        stopRecorder(false);
      }, VIDEO_AUTO_STOP_MS);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not start video recording.";
      setCameraError(message);
      setIsRecording(false);
    }
  }

  function stopVideoRecording() {
    stopRecorder(false);
  }

  async function captureFrame() {
    if (!cameraActive || !videoRef.current || !canvasRef.current) {
      return;
    }
    if (isRecording) {
      setCameraError("Stop video recording before capturing frame images.");
      return;
    }
    if (filesRef.current.length >= MAX_FILES) {
      setAutoCaptureActive(false);
      setCameraError(`You can upload up to ${MAX_FILES} files.`);
      return;
    }

    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video.videoWidth || !video.videoHeight) {
      setCameraError("Camera feed is not ready yet. Try again in a second.");
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setCameraError("Could not access camera frame buffer.");
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.9),
    );
    if (!blob) {
      setCameraError("Could not capture image from camera.");
      return;
    }

    const timestamp = Date.now();
    const frameFile = new File([blob], `camera-frame-${timestamp}.jpg`, {
      type: "image/jpeg",
      lastModified: timestamp,
    });
    addFile(frameFile);
  }

  async function detectFrameWithCoco(video: HTMLVideoElement) {
    if (!detectorRef.current) {
      return;
    }
    const predictions = await detectorRef.current.detect(
      video,
      DETECTION_MAX_BOXES,
      DETECTION_MIN_SCORE,
    );

    const nextDetections = Array.isArray(predictions)
      ? predictions
          .filter((item: any) => Array.isArray(item?.bbox) && typeof item?.score === "number")
          .slice(0, DETECTION_MAX_BOXES)
          .map((item: any, idx: number) => {
            const [x, y, w, h] = item.bbox as [number, number, number, number];
            return {
              id: `${item.class}-${idx}`,
              className: String(item.class || "object"),
              score: Number(item.score || 0),
              bbox: [x, y, w, h] as [number, number, number, number],
            };
          })
      : [];

    setFrameSize({ width: video.videoWidth, height: video.videoHeight });
    setDetections(nextDetections);
    setCustomModelName("");
  }

  async function detectFrameWithCustomServer(video: HTMLVideoElement) {
    if (!canvasRef.current) {
      return;
    }

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }

    const sourceWidth = video.videoWidth;
    const sourceHeight = video.videoHeight;
    const maxWidth = 640;
    const scale = sourceWidth > maxWidth ? maxWidth / sourceWidth : 1;
    const inferWidth = Math.max(1, Math.round(sourceWidth * scale));
    const inferHeight = Math.max(1, Math.round(sourceHeight * scale));

    canvas.width = inferWidth;
    canvas.height = inferHeight;
    ctx.drawImage(video, 0, 0, inferWidth, inferHeight);
    const imageDataUrl = canvas.toDataURL("image/jpeg", 0.72);

    const res = await fetch("/api/detect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        imageDataUrl,
        confidence: DETECTION_MIN_SCORE,
        iou: 0.45,
        maxDetections: 15,
      }),
    });
    const json = (await res.json()) as DetectResponse;
    if (!res.ok) {
      throw new Error(json.error || "Custom detector service failed");
    }

    const scaleX = sourceWidth / inferWidth;
    const scaleY = sourceHeight / inferHeight;

    const mapped = (json.detections || []).map((item, idx) => ({
      id: `${item.label}-${idx}`,
      className: item.label,
      score: item.score,
      bbox: [
        item.x * scaleX,
        item.y * scaleY,
        item.width * scaleX,
        item.height * scaleY,
      ] as [number, number, number, number],
    }));

    setFrameSize({ width: sourceWidth, height: sourceHeight });
    setDetections(mapped);
    setCustomModelName(json.model || "");
  }

  async function detectFrame() {
    if (!cameraActive || !videoRef.current) {
      return;
    }
    const video = videoRef.current;
    if (!video.videoWidth || !video.videoHeight) {
      return;
    }

    detectInFlightRef.current = true;
    try {
      if (detectorMode === "custom") {
        await detectFrameWithCustomServer(video);
      } else {
        await detectFrameWithCoco(video);
      }
      setDetectorError("");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Neural detection failed.";
      setDetectorError(message);
      clearDetectionTimer();
    } finally {
      detectInFlightRef.current = false;
    }
  }

  function bboxStyle(bbox: [number, number, number, number]) {
    const [x, y, w, h] = bbox;
    const width = frameSize.width || 1;
    const height = frameSize.height || 1;
    const clamp = (value: number) => Math.max(0, Math.min(100, value));

    return {
      left: `${clamp((x / width) * 100)}%`,
      top: `${clamp((y / height) * 100)}%`,
      width: `${clamp((w / width) * 100)}%`,
      height: `${clamp((h / height) * 100)}%`,
    };
  }

  const reachedLimit = files.length >= MAX_FILES;

  return (
    <div className="rounded-[1.75rem] border border-white/10 bg-slate-950/55 p-5 space-y-4">
      <div>
        <p className="text-lg font-semibold text-white">Upload media</p>
        <p className="text-sm leading-6 text-slate-400">
          Up to {MAX_FILES} files. The strongest balance check usually comes from one short
          open-close video with audio, but photos still work.
        </p>
      </div>

      <div className="flex flex-col items-center justify-center gap-3 rounded-[1.5rem] border border-dashed border-white/15 bg-slate-900/40 px-3 py-7 hover:border-emerald-400">
        <input
          ref={uploadInputRef}
          type="file"
          multiple
          accept="image/*,video/*"
          className="hidden"
          onChange={handleSelect}
          disabled={reachedLimit}
        />
        <input
          ref={galleryInputRef}
          type="file"
          multiple
          accept="image/*,video/*"
          className="hidden"
          onChange={handleSelect}
          disabled={reachedLimit}
        />
        <span className="font-semibold text-emerald-300">Add photos or a short video</span>
        <span className="text-xs text-slate-500">Phone gallery, files, and camera capture supported (photos or videos)</span>
        <div className="flex gap-2 flex-wrap justify-center">
          <button
            type="button"
            onClick={openGalleryPicker}
            className="btn btn-primary text-sm"
            disabled={reachedLimit}
          >
            Choose From Gallery
          </button>
          <button
            type="button"
            onClick={openUploadPicker}
            className="btn btn-ghost text-sm"
            disabled={reachedLimit}
          >
            Browse Files
          </button>
          {files.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                filesRef.current = [];
                onFiles([]);
                setCameraError("");
              }}
              className="btn btn-ghost text-sm"
            >
              Clear Selected
            </button>
          ) : null}
        </div>
      </div>

      <div className="rounded-[1.5rem] border border-white/10 bg-slate-900/40 p-4 space-y-3">
        <p className="text-sm font-semibold text-emerald-300">Live camera capture</p>
        <p className="text-xs leading-5 text-slate-400">
          Optional. If your browser supports it, you can take photos or record a short video here
          instead of uploading from your phone.
        </p>

        <div className="flex gap-2 flex-wrap">
          {!cameraActive ? (
            <button
              type="button"
              onClick={startCamera}
              className="btn btn-ghost text-sm"
              disabled={reachedLimit}
            >
              Open Camera
            </button>
          ) : (
            <button type="button" onClick={stopCamera} className="btn btn-ghost text-sm">
              Stop Camera
            </button>
          )}

          <button
            type="button"
            onClick={() => void captureFrame()}
            className="btn btn-primary text-sm"
            disabled={!cameraActive || reachedLimit || isRecording}
          >
            Take Photo
          </button>

          {!isRecording ? (
            <button
              type="button"
              onClick={() => void startVideoRecording()}
              className="btn btn-primary text-sm"
              disabled={!cameraActive || reachedLimit}
            >
              Record Short Video
            </button>
          ) : (
            <button type="button" onClick={stopVideoRecording} className="btn btn-ghost text-sm">
              Stop Video Recording
            </button>
          )}

          <button
            type="button"
            onClick={() => setAutoCaptureActive((v) => !v)}
            className="btn btn-ghost text-sm"
            disabled={!cameraActive || reachedLimit || isRecording}
          >
            {autoCaptureActive ? "Stop Auto-Capture" : "Auto-Capture Frames"}
          </button>
        </div>

        <div className="flex gap-2 flex-wrap text-[11px]">
          <span className="rounded-full border border-white/10 bg-slate-950/70 px-2.5 py-1 text-slate-300">
            {cameraActive ? "Camera live" : "Camera off"}
          </span>
          <span className="rounded-full border border-white/10 bg-slate-950/70 px-2.5 py-1 text-slate-300">
            {isRecording ? "Recording video" : "Photo mode"}
          </span>
          {detectorLoading ? (
            <span className="rounded-full border border-white/10 bg-slate-950/70 px-2.5 py-1 text-slate-300">
              Preparing analysis
            </span>
          ) : null}
          {cameraActive ? (
            <span className="rounded-full border border-white/10 bg-slate-950/70 px-2.5 py-1 text-slate-300">
              Door overlay active
            </span>
          ) : null}
          {customModelName ? (
            <span className="rounded-full border border-white/10 bg-slate-950/70 px-2.5 py-1 text-slate-300">
              {customModelName}
            </span>
          ) : null}
        </div>

        <div className="relative rounded-md overflow-hidden border border-slate-800 bg-black/40">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`w-full aspect-video object-contain ${cameraActive ? "block" : "hidden"}`}
          />
          {!cameraActive && (
            <div className="flex aspect-video w-full items-center justify-center text-xs text-slate-500">
              Camera preview is off.
            </div>
          )}

          {cameraActive && frameSize.width > 0 && frameSize.height > 0 && (
            <div className="absolute inset-0 pointer-events-none">
              {detections.map((item) => (
                <div
                  key={item.id}
                  className="absolute border border-emerald-400 bg-emerald-500/10"
                  style={bboxStyle(item.bbox)}
                >
                  <span className="absolute -top-5 left-0 text-[10px] px-1 py-0.5 rounded bg-emerald-400 text-slate-900 font-semibold whitespace-nowrap">
                    {item.className} {Math.round(item.score * 100)}%
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="absolute left-2 top-2 rounded-full border border-white/10 bg-slate-950/80 px-2 py-1 text-[10px]">
            Try to keep the full door and both sides in frame
          </div>
          {cameraActive && autoCaptureActive && (
            <div className="absolute right-2 top-2 text-[10px] px-2 py-1 rounded bg-emerald-500/90 text-slate-900 font-semibold">
              LIVE CAPTURE ON
            </div>
          )}
          {cameraActive && isRecording && (
            <div className="absolute right-2 bottom-2 text-[10px] px-2 py-1 rounded bg-red-500/90 text-white font-semibold">
              REC (AUTO STOP 20s)
            </div>
          )}
        </div>

        {cameraError ? <p className="text-xs text-red-300">{cameraError}</p> : null}
        {detectorError ? <p className="text-xs text-red-300">{detectorError}</p> : null}
      </div>

      {files.length > 0 && (
        <ul className="text-sm text-slate-200 space-y-1">
          {files.map((f) => (
            <li key={`${f.name}-${f.lastModified}`}>
              {f.name}{" "}
              <span className="text-xs text-slate-400">({Math.round(f.size / 1024)} KB)</span>
            </li>
          ))}
        </ul>
      )}

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
