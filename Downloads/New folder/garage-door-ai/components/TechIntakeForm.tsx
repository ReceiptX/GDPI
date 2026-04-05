"use client";

import NextImage from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { DoorFaxLink, TechIssueType, TechPhotoInput, TechSubmissionPayload } from "@/types";

const MAX_PHOTOS = 4;

const ISSUE_OPTIONS: Array<{ value: TechIssueType; label: string }> = [
  { value: "broken_spring", label: "Broken spring" },
  { value: "off_track", label: "Off track" },
  { value: "cable_issue", label: "Cable issue" },
  { value: "opener_issue", label: "Opener issue" },
  { value: "panel_damage", label: "Panel damage" },
  { value: "routine_service", label: "Routine service" },
  { value: "other", label: "Other" },
];

const SAFETY_OPTIONS: Array<{ value: "safe" | "caution" | "unsafe"; label: string }> = [
  { value: "safe", label: "Safe to use" },
  { value: "caution", label: "Use caution" },
  { value: "unsafe", label: "Unsafe" },
];

type FormState = Omit<TechSubmissionPayload, "photos"> & { photos: TechPhotoInput[] };

type SubmitResponse = {
  submissionId?: string;
  doorFax?: DoorFaxLink | null;
  error?: string;
};

const initialState: FormState = {
  techName: "",
  jobReference: "",
  location: "",
  doorLabel: "",
  issueType: "broken_spring",
  safetyRisk: "caution",
  findings: "",
  recommendedWork: "",
  quoteAmount: "",
  notes: "",
  photos: [],
};

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === "string") {
        resolve(result);
        return;
      }
      reject(new Error("Could not read image."));
    };
    reader.onerror = () => reject(new Error("Could not read image."));
    reader.readAsDataURL(file);
  });
}

function loadImage(dataUrl: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load image."));
    img.src = dataUrl;
  });
}

async function compressImage(file: File) {
  const originalDataUrl = await readFileAsDataUrl(file);
  const image = await loadImage(originalDataUrl);
  const canvas = document.createElement("canvas");
  const maxDimension = 1600;
  const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Could not prepare photo.");
  }

  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.76),
  );
  if (!blob) {
    throw new Error("Could not compress photo.");
  }

  const dataUrl = await readFileAsDataUrl(
    new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }),
  );

  return {
    name: file.name,
    type: "image/jpeg",
    size: blob.size,
    dataUrl,
  } satisfies TechPhotoInput;
}

function cleanPayload(state: FormState): TechSubmissionPayload {
  return {
    techName: state.techName,
    jobReference: state.jobReference,
    location: state.location,
    doorLabel: state.doorLabel || undefined,
    issueType: state.issueType,
    safetyRisk: state.safetyRisk,
    findings: state.findings,
    recommendedWork: state.recommendedWork,
    quoteAmount: state.quoteAmount || undefined,
    notes: state.notes || undefined,
    photos: state.photos,
  };
}

export default function TechIntakeForm() {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const [form, setForm] = useState<FormState>(initialState);
  const [processingPhotos, setProcessingPhotos] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successId, setSuccessId] = useState("");
  const [successDoorFax, setSuccessDoorFax] = useState<DoorFaxLink | null>(null);

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleFiles(list: File[]) {
    const remainingSlots = MAX_PHOTOS - form.photos.length;
    const nextFiles = list.filter((file) => file.type.startsWith("image/")).slice(0, remainingSlots);

    if (!nextFiles.length) {
      setError(`Add up to ${MAX_PHOTOS} clear photos.`);
      return;
    }

    setError("");
    setProcessingPhotos(true);
    try {
      const prepared: TechPhotoInput[] = [];
      for (const file of nextFiles) {
        prepared.push(await compressImage(file));
      }
      setForm((current) => ({ ...current, photos: [...current.photos, ...prepared].slice(0, MAX_PHOTOS) }));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not prepare photos.";
      setError(message);
    } finally {
      setProcessingPhotos(false);
    }
  }

  async function submitForm(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccessId("");
    setSuccessDoorFax(null);

    if (!form.techName || !form.jobReference || !form.location || !form.findings || !form.recommendedWork) {
      setError("Complete the required fields first.");
      return;
    }
    if (!form.photos.length) {
      setError("Add at least one photo.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/tech-intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cleanPayload(form)),
      });
      const json = (await res.json()) as SubmitResponse;
      if (!res.ok || !json.submissionId) {
        throw new Error(json.error || "Could not submit form.");
      }

      setSuccessId(json.submissionId);
      setSuccessDoorFax(json.doorFax || null);
      setForm(initialState);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not submit form.";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submitForm} className="space-y-6">
      <section className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
        <div className="space-y-1">
          <p className="text-lg font-semibold">Quick job upload</p>
          <p className="text-sm text-slate-300">
            Fill the basics, add a few photos, and submit once. Admin reviews it from the back office.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Field label="Tech name" required>
            <input
              className="field text-base py-3"
              value={form.techName}
              onChange={(e) => setField("techName", e.target.value)}
              placeholder="Your name"
            />
          </Field>
          <Field label="Job or customer ref" required>
            <input
              className="field text-base py-3"
              value={form.jobReference}
              onChange={(e) => setField("jobReference", e.target.value)}
              placeholder="Work order or customer name"
            />
          </Field>
          <Field label="City / area" required>
            <input
              className="field text-base py-3"
              value={form.location}
              onChange={(e) => setField("location", e.target.value)}
              placeholder="Phoenix, AZ"
            />
          </Field>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Which door?">
            <input
              className="field text-base py-3"
              value={form.doorLabel || ""}
              onChange={(e) => setField("doorLabel", e.target.value)}
              placeholder="Example: left bay, main door, detached shop"
            />
          </Field>
          <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-3 text-sm text-slate-300">
            This helps Door Fax keep service history tied to the correct door at the property.
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium text-slate-200">What is the main issue?</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {ISSUE_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setField("issueType", option.value)}
                className={`rounded-2xl border px-4 py-3 text-left text-sm transition ${
                  form.issueType === option.value
                    ? "border-emerald-400 bg-emerald-500/15 text-emerald-200"
                    : "border-slate-700 bg-slate-950/70 text-slate-200"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium text-slate-200">Safety status</p>
          <div className="grid gap-2 sm:grid-cols-3">
            {SAFETY_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setField("safetyRisk", option.value)}
                className={`rounded-2xl border px-4 py-3 text-sm transition ${
                  form.safetyRisk === option.value
                    ? "border-emerald-400 bg-emerald-500/15 text-emerald-200"
                    : "border-slate-700 bg-slate-950/70 text-slate-200"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Field label="What did you find?" required>
            <textarea
              className="field min-h-28 text-base py-3"
              value={form.findings}
              onChange={(e) => setField("findings", e.target.value)}
              placeholder="Example: right spring broken, left cable slack, rollers worn"
            />
          </Field>
          <Field label="What work did you recommend?" required>
            <textarea
              className="field min-h-28 text-base py-3"
              value={form.recommendedWork}
              onChange={(e) => setField("recommendedWork", e.target.value)}
              placeholder="Example: replace both torsion springs and reset cables"
            />
          </Field>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Quote amount">
            <input
              className="field text-base py-3"
              value={form.quoteAmount}
              onChange={(e) => setField("quoteAmount", e.target.value)}
              placeholder="$350"
            />
          </Field>
          <Field label="Extra notes">
            <input
              className="field text-base py-3"
              value={form.notes}
              onChange={(e) => setField("notes", e.target.value)}
              placeholder="Anything admin should know"
            />
          </Field>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-lg font-semibold">Photos</p>
            <p className="text-sm text-slate-300">Add 1 to {MAX_PHOTOS} photos. Close-up shots work best.</p>
          </div>
          <span className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-300">
            {form.photos.length}/{MAX_PHOTOS} added
          </span>
        </div>

        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const list = e.target.files ? Array.from(e.target.files) : [];
            void handleFiles(list);
            e.target.value = "";
          }}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            const list = e.target.files ? Array.from(e.target.files) : [];
            void handleFiles(list);
            e.target.value = "";
          }}
        />

        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            className="rounded-2xl bg-emerald-500 px-4 py-4 text-base font-semibold text-slate-950 hover:bg-emerald-400"
            disabled={processingPhotos || form.photos.length >= MAX_PHOTOS}
          >
            Take Photo
          </button>
          <button
            type="button"
            onClick={() => galleryInputRef.current?.click()}
            className="rounded-2xl border border-slate-700 px-4 py-4 text-base font-semibold text-slate-50 hover:border-emerald-400"
            disabled={processingPhotos || form.photos.length >= MAX_PHOTOS}
          >
            Upload Photos
          </button>
        </div>

        {processingPhotos ? <p className="text-sm text-emerald-300">Preparing photos...</p> : null}

        {form.photos.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {form.photos.map((photo, index) => (
              <div key={`${photo.name}-${index}`} className="rounded-2xl border border-slate-800 bg-slate-950/80 p-2 space-y-2">
                <NextImage
                  src={photo.dataUrl}
                  alt={photo.name}
                  width={640}
                  height={480}
                  unoptimized
                  className="h-36 w-full rounded-xl object-cover"
                />
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-xs text-slate-300">{photo.name}</p>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((current) => ({
                        ...current,
                        photos: current.photos.filter((_, currentIndex) => currentIndex !== index),
                      }))
                    }
                    className="text-xs text-red-300"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </section>

      {error ? <p className="text-sm text-red-300">{error}</p> : null}
      {successId ? (
        <div className="rounded-2xl border border-emerald-500/50 bg-emerald-500/10 p-4 text-sm text-emerald-200">
          Submission received. Admin review is ready. Ref: {successId}
          {successDoorFax ? (
            <span className="mt-2 block text-amber-200">
              Door Fax #{successDoorFax.doorNumber} / {successDoorFax.doorLabel}
              <Link
                href={`/door-fax/${encodeURIComponent(successDoorFax.doorNumber)}`}
                className="ml-2 underline"
              >
                Open record
              </Link>
            </span>
          ) : null}
        </div>
      ) : null}

      <button
        type="submit"
        disabled={submitting || processingPhotos}
        className="w-full rounded-2xl bg-emerald-500 px-5 py-4 text-lg font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
      >
        {submitting ? "Submitting..." : "Submit To Admin Review"}
      </button>
    </form>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-medium text-slate-200">
        {label} {required ? <span className="text-emerald-300">*</span> : null}
      </span>
      {children}
    </label>
  );
}
