"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import MarketingFooter from "@/components/MarketingFooter";
import MarketingNav from "@/components/MarketingNav";
import PhotoDropzone from "@/components/PhotoDropzone";
import QuestionnaireForm from "@/components/QuestionnaireForm";
import ReportCard from "@/components/ReportCard";
import { Answers, DoorFaxIdentityInput, DoorFaxLink, ReportResponse } from "@/types";

const resultHighlights = [
  "Customer-friendly balance-focused summary",
  "Safer wording about what may be happening",
  "Clearer urgency and watch-for guidance",
  "Optional Door Fax record for the specific door",
];

export default function AppPage() {
  const [images, setImages] = useState<File[]>([]);
  const [doorFax, setDoorFax] = useState<DoorFaxIdentityInput>({
    contactName: "",
    propertyAddress: "",
    cityState: "",
    doorLabel: "",
  });
  const [doorFaxLink, setDoorFaxLink] = useState<DoorFaxLink | null>(null);
  const [answers, setAnswers] = useState<Answers>({
    q1: "",
    q2: "unknown",
    q3: "",
    q4: "unknown",
    q5: "unknown",
    q6: "unknown",
    q7: "not_tested",
  });
  const [report, setReport] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setReport("");
    setDoorFaxLink(null);
  }, [images, answers, doorFax]);

  async function submit() {
    setError("");
    if (!answers.q1.trim()) {
      setError("Please describe what the door is doing during travel.");
      return;
    }
    if (!images.length) {
      setError("Please upload at least one clear photo or video.");
      return;
    }
    setLoading(true);
    try {
      const formData = new FormData();
      formData.set("answers", JSON.stringify(answers));
      formData.set("doorFax", JSON.stringify(doorFax));
      for (const file of images) {
        formData.append("files", file, file.name);
      }

      const res = await fetch("/api/report", {
        method: "POST",
        body: formData,
      });
      const json: ReportResponse = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to generate report");
      }
      setReport(json.report);
      setDoorFaxLink(json.doorFax || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate report");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen px-6 pb-10 pt-6 text-slate-50">
      <div className="mx-auto max-w-7xl space-y-8">
        <MarketingNav ctaHref="/springsight" ctaLabel="See SpringSight" />

        <section className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="rounded-[2.15rem] border border-white/10 bg-slate-950/55 p-8 shadow-[0_24px_100px_rgba(2,8,23,0.45)]">
            <p className="text-sm uppercase tracking-[0.22em] text-emerald-300">Free Balance Checker</p>
            <h1 className="font-display mt-4 max-w-4xl text-4xl leading-[1.03] sm:text-5xl lg:text-6xl">
              Upload a short clip or a few photos and get a clearer first read on the door.
            </h1>
            <p className="mt-5 max-w-3xl text-base leading-7 text-slate-300">
              This is the homeowner entry point for GarageGuard AI. It focuses on visible balance,
              motion, and possible risk signals, then gives you a simple informational summary with
              safer language. A short open-close video with audio gives the strongest result.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button onClick={submit} disabled={loading} className="btn btn-primary" aria-live="polite">
                {loading ? "Checking..." : "Run Free Balance Check"}
              </button>
              <Link href="/door-fax" className="btn btn-ghost">
                Why Door Fax Matters
              </Link>
              <Link href="/springsight" className="btn btn-ghost">
                Company Product
              </Link>
            </div>
            {error ? <p className="mt-4 text-sm text-red-300">{error}</p> : null}
          </div>

          <aside className="grid gap-4 rounded-[2.15rem] border border-white/10 bg-[linear-gradient(160deg,rgba(6,17,27,0.92),rgba(16,185,129,0.08))] p-6 shadow-[0_24px_100px_rgba(2,8,23,0.45)]">
            <div className="rounded-[1.45rem] border border-white/10 bg-slate-950/55 p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-slate-400">What you get</p>
              <p className="mt-3 text-2xl font-semibold text-white">A simpler first answer before you schedule service.</p>
            </div>
            <div className="space-y-3">
              {resultHighlights.map((item) => (
                <div
                  key={item}
                  className="rounded-[1.3rem] border border-white/10 bg-slate-950/55 px-4 py-4 text-sm leading-6 text-slate-200"
                >
                  {item}
                </div>
              ))}
            </div>
            <div className="rounded-[1.45rem] border border-amber-300/20 bg-amber-400/8 p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-amber-200">Safety notice</p>
              <p className="mt-3 text-sm leading-6 text-slate-200">
                Informational only. Do not adjust springs, torsion hardware, opener force settings,
                or safety sensors.
              </p>
            </div>
          </aside>
        </section>

        <section className="grid gap-5 md:grid-cols-2">
          <PhotoDropzone files={images} onFiles={setImages} />

          <div className="space-y-5">
            <div className="rounded-[1.75rem] border border-white/10 bg-slate-950/55 p-5 space-y-4">
              <div className="space-y-1">
                <p className="text-lg font-semibold text-white">Door Fax record</p>
                <p className="text-sm leading-6 text-slate-300">
                  Optional but recommended. If you include the property and door label, GarageGuard
                  AI can create a persistent record instead of treating this as a one-off check.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <label className="block space-y-2">
                  <span className="text-sm text-slate-200">Name</span>
                  <input
                    className="field"
                    value={doorFax.contactName || ""}
                    onChange={(event) =>
                      setDoorFax((current) => ({ ...current, contactName: event.target.value }))
                    }
                    placeholder="Optional"
                  />
                </label>
                <label className="block space-y-2">
                  <span className="text-sm text-slate-200">Door label</span>
                  <input
                    className="field"
                    value={doorFax.doorLabel || ""}
                    onChange={(event) =>
                      setDoorFax((current) => ({ ...current, doorLabel: event.target.value }))
                    }
                    placeholder="Example: left bay or main door"
                  />
                </label>
              </div>

              <div className="grid gap-4 md:grid-cols-[1.4fr_0.8fr]">
                <label className="block space-y-2">
                  <span className="text-sm text-slate-200">Property address or label</span>
                  <input
                    className="field"
                    value={doorFax.propertyAddress || ""}
                    onChange={(event) =>
                      setDoorFax((current) => ({ ...current, propertyAddress: event.target.value }))
                    }
                    placeholder="Example: 123 Main St"
                  />
                </label>
                <label className="block space-y-2">
                  <span className="text-sm text-slate-200">City / state</span>
                  <input
                    className="field"
                    value={doorFax.cityState || ""}
                    onChange={(event) =>
                      setDoorFax((current) => ({ ...current, cityState: event.target.value }))
                    }
                    placeholder="Phoenix, AZ"
                  />
                </label>
              </div>
            </div>

            <QuestionnaireForm answers={answers} onChange={setAnswers} />
          </div>
        </section>

        {doorFaxLink ? (
          <div className="rounded-[1.75rem] border border-amber-300/30 bg-amber-400/8 p-5">
            <p className="text-sm font-semibold text-amber-200">Door Fax record created</p>
            <p className="mt-2 text-sm leading-6 text-slate-100">
              Door #{doorFaxLink.doorNumber} / {doorFaxLink.propertyLabel} / {doorFaxLink.doorLabel}
            </p>
            <div className="mt-4">
              <Link
                href={`/door-fax/${encodeURIComponent(doorFaxLink.doorNumber)}`}
                className="btn btn-ghost"
              >
                Open Door Fax Record
              </Link>
            </div>
          </div>
        ) : null}

        {report ? <ReportCard report={report} /> : null}

        <MarketingFooter />
      </div>
    </main>
  );
}
