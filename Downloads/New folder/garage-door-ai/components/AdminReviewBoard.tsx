"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { TechSubmissionRecord } from "@/types";

type ListResponse = {
  submissions?: TechSubmissionRecord[];
  error?: string;
};

type TrainingResponse = {
  submission?: TechSubmissionRecord;
  error?: string;
};

const ISSUE_LABELS: Record<TechSubmissionRecord["issueType"], string> = {
  broken_spring: "Broken spring",
  off_track: "Off track",
  cable_issue: "Cable issue",
  opener_issue: "Opener issue",
  panel_damage: "Panel damage",
  routine_service: "Routine service",
  other: "Other",
};

const SAFETY_LABELS: Record<TechSubmissionRecord["safetyRisk"], string> = {
  safe: "Safe to use",
  caution: "Use caution",
  unsafe: "Unsafe",
};

export default function AdminReviewBoard() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const focusSubmissionId = searchParams.get("submission") || "";

  const [submissions, setSubmissions] = useState<TechSubmissionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actingId, setActingId] = useState("");

  useEffect(() => {
    let active = true;

    async function loadSubmissions() {
      setLoading(true);
      setError("");
      try {
        const suffix = token ? `?token=${encodeURIComponent(token)}` : "";
        const res = await fetch(`/api/admin/submissions${suffix}`, { cache: "no-store" });
        const json = (await res.json()) as ListResponse;
        if (!res.ok) {
          throw new Error(json.error || "Could not load submissions.");
        }
        if (active) {
          setSubmissions(sortSubmissions(json.submissions || [], focusSubmissionId));
        }
      } catch (err) {
        if (active) {
          const message = err instanceof Error ? err.message : "Could not load submissions.";
          setError(message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadSubmissions();

    return () => {
      active = false;
    };
  }, [focusSubmissionId, token]);

  async function sendToTraining(id: string) {
    setActingId(id);
    setError("");
    try {
      const suffix = token ? `?token=${encodeURIComponent(token)}` : "";
      const res = await fetch(`/api/admin/submissions/${encodeURIComponent(id)}/training${suffix}`, {
        method: "POST",
      });
      const json = (await res.json()) as TrainingResponse;
      if (!res.ok || !json.submission) {
        throw new Error(json.error || "Could not send to training.");
      }

      setSubmissions((current) =>
        sortSubmissions(
          current.map((submission) => (submission.id === id ? json.submission! : submission)),
          focusSubmissionId,
        ),
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not send to training.";
      setError(message);
    } finally {
      setActingId("");
    }
  }

  const pending = submissions.filter((submission) => submission.status === "pending_review");
  const sent = submissions.filter((submission) => submission.status === "training_submitted");

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 space-y-2">
        <p className="text-lg font-semibold">Admin review queue</p>
        <p className="text-sm text-slate-300">
          Every tech submission lands here first. Review the stored photos and notes, then send approved jobs to the AI training queue.
        </p>
        <div className="flex flex-wrap gap-2 text-xs text-slate-300">
          <span className="rounded-full border border-slate-700 px-3 py-1">Pending: {pending.length}</span>
          <span className="rounded-full border border-slate-700 px-3 py-1">Sent: {sent.length}</span>
        </div>
      </div>

      {error ? <p className="text-sm text-red-300">{error}</p> : null}
      {loading ? <p className="text-sm text-emerald-300">Loading submissions...</p> : null}

      {!loading && !submissions.length ? (
        <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 text-sm text-slate-300">
          No submissions yet.
        </div>
      ) : null}

      {pending.length ? (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Pending review</h2>
          <div className="space-y-4">
            {pending.map((submission) => (
              <SubmissionCard
                key={submission.id}
                submission={submission}
                token={token}
                highlighted={submission.id === focusSubmissionId}
                actionLabel={actingId === submission.id ? "Sending..." : "Send To AI Training"}
                actionDisabled={actingId === submission.id}
                onAction={() => void sendToTraining(submission.id)}
              />
            ))}
          </div>
        </section>
      ) : null}

      {sent.length ? (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Already sent</h2>
          <div className="space-y-4">
            {sent.map((submission) => (
              <SubmissionCard
                key={submission.id}
                submission={submission}
                token={token}
                highlighted={submission.id === focusSubmissionId}
                actionLabel="Already in training queue"
                actionDisabled
              />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function SubmissionCard({
  submission,
  token,
  highlighted,
  actionLabel,
  actionDisabled,
  onAction,
}: {
  submission: TechSubmissionRecord;
  token: string;
  highlighted: boolean;
  actionLabel: string;
  actionDisabled: boolean;
  onAction?: () => void;
}) {
  const suffix = token ? `?token=${encodeURIComponent(token)}` : "";

  return (
    <article
      className={`rounded-3xl border bg-slate-900/80 p-5 space-y-4 ${
        highlighted ? "border-emerald-400 shadow-[0_0_0_1px_rgba(52,211,153,0.2)]" : "border-slate-800"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-lg font-semibold">{submission.jobReference}</p>
          <p className="text-sm text-slate-300">
            {submission.techName} / {submission.location}
          </p>
          {submission.doorFax ? (
            <p className="text-xs text-amber-200">
              <Link
                href={`/door-fax/${encodeURIComponent(submission.doorFax.doorNumber)}`}
                className="underline"
              >
                Door Fax #{submission.doorFax.doorNumber} / {submission.doorFax.doorLabel}
              </Link>
            </p>
          ) : null}
          <p className="text-xs text-slate-400">{new Date(submission.createdAt).toLocaleString()}</p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full border border-slate-700 px-3 py-1 text-slate-200">
            {ISSUE_LABELS[submission.issueType]}
          </span>
          <span className="rounded-full border border-slate-700 px-3 py-1 text-slate-200">
            {SAFETY_LABELS[submission.safetyRisk]}
          </span>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <DetailBlock label="Findings" value={submission.findings} />
        <DetailBlock label="Recommended work" value={submission.recommendedWork} />
        <DetailBlock label="Quote amount" value={submission.quoteAmount || "Not provided"} />
        <DetailBlock label="Extra notes" value={submission.notes || "None"} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {submission.photos.map((photo) => (
          <div
            key={photo.id}
            className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/70"
          >
            <Image
              src={
                photo.dataUrl ||
                `/api/admin/submissions/${submission.id}/photos/${photo.id}${suffix}`
              }
              alt={photo.name}
              width={640}
              height={480}
              unoptimized
              className="h-44 w-full object-cover"
            />
            <div className="p-2">
              <p className="truncate text-xs text-slate-300">{photo.name}</p>
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={onAction}
        disabled={actionDisabled}
        className={`rounded-2xl px-4 py-3 text-sm font-semibold ${
          actionDisabled
            ? "border border-slate-700 text-slate-400"
            : "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
        }`}
      >
        {actionLabel}
      </button>
    </article>
  );
}

function DetailBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-3">
      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">{label}</p>
      <p className="mt-2 whitespace-pre-wrap text-sm text-slate-100">{value}</p>
    </div>
  );
}

function sortSubmissions(submissions: TechSubmissionRecord[], focusSubmissionId: string) {
  return [...submissions].sort((left, right) => {
    if (left.id === focusSubmissionId) {
      return -1;
    }
    if (right.id === focusSubmissionId) {
      return 1;
    }
    return right.createdAt.localeCompare(left.createdAt);
  });
}
