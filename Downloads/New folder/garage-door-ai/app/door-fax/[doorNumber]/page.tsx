import Link from "next/link";
import MarketingFooter from "@/components/MarketingFooter";
import MarketingNav from "@/components/MarketingNav";
import { getDoorFaxTimeline } from "@/lib/door-fax";
import { DoorFaxEventRecord } from "@/types";

export const metadata = {
  title: "Door Fax Record | GarageGuard AI",
  description: "Timeline view for a single GarageGuard AI Door Fax record.",
};

type PageProps = {
  params: Promise<{
    doorNumber: string;
  }>;
};

const sourceLabels: Record<DoorFaxEventRecord["sourceType"], string> = {
  balance_check: "Free Balance Check",
  tech_submission: "Tech Service Record",
  springsight_device: "SpringSight Device",
  springsight_analysis: "SpringSight Analysis",
  model_event: "Model Diagnostic",
};

export default async function DoorFaxDoorPage({ params }: PageProps) {
  const { doorNumber: rawDoorNumber } = await params;
  const doorNumber = decodeURIComponent(rawDoorNumber || "");
  const timeline = await getDoorFaxTimeline(doorNumber);

  return (
    <main className="min-h-screen px-6 pb-10 pt-6 text-slate-50">
      <div className="mx-auto max-w-7xl space-y-8">
        <MarketingNav ctaHref="/door-fax" ctaLabel="Door Fax Lookup" />

        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <p className="text-sm uppercase tracking-[0.22em] text-amber-200">Door Fax Record</p>
            <h1 className="font-display text-3xl font-semibold sm:text-5xl">{doorNumber}</h1>
            <p className="max-w-3xl text-sm leading-6 text-slate-300">
              Persistent garage door history for GarageGuard AI and SpringSight.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/door-fax" className="btn btn-ghost">
              Back To Lookup
            </Link>
            <Link href="/springsight/device" className="btn btn-primary">
              Build Device MVP
            </Link>
          </div>
        </header>

        {!timeline ? (
          <section className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-6 space-y-3">
            <p className="text-xl font-semibold">Record not found</p>
            <p className="text-sm text-slate-300">
              This Door Fax number does not exist yet in the current store. Run a free balance
              check, create a tech submission, or register a SpringSight device first.
            </p>
          </section>
        ) : (
          <>
            <section className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
              <div className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-6 space-y-4">
                <div className="space-y-1">
                  <p className="text-xl font-semibold">{timeline.link.propertyLabel}</p>
                  <p className="text-sm text-slate-300">{timeline.link.doorLabel}</p>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <InfoRow label="Door number" value={timeline.link.doorNumber} />
                  <InfoRow label="Door label" value={timeline.link.doorLabel} />
                  <InfoRow
                    label="Property address"
                    value={timeline.property.propertyAddress || "Not provided"}
                  />
                  <InfoRow
                    label="City / state"
                    value={timeline.property.cityState || "Not provided"}
                  />
                  <InfoRow
                    label="Contact"
                    value={timeline.property.contactName || "Not provided"}
                  />
                  <InfoRow label="Last seen" value={formatDateTime(timeline.door.lastSeenAt)} />
                </div>
              </div>

              <div className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-6 space-y-4">
                <p className="text-xl font-semibold">Record summary</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <SummaryChip label="Events" value={String(timeline.events.length)} />
                  <SummaryChip label="Balance checks" value={String(timeline.sourceCounts.balanceChecks)} />
                  <SummaryChip label="Tech records" value={String(timeline.sourceCounts.techSubmissions)} />
                  <SummaryChip label="SpringSight analyses" value={String(timeline.sourceCounts.springSightAnalyses)} />
                  <SummaryChip label="Model events" value={String(timeline.sourceCounts.modelEvents)} />
                </div>
                <p className="text-sm text-slate-300">
                  Door Fax is the long-term record layer. As more checks, service records, and
                  monitoring events arrive, this history becomes the baseline for callback prevention.
                </p>
              </div>
            </section>

            <section className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-6 space-y-5">
              <div className="space-y-1">
                <p className="text-xl font-semibold">Timeline</p>
                <p className="text-sm text-slate-300">
                  Most recent event first. This is the current MVP record view.
                </p>
              </div>

              <div className="space-y-4">
                {timeline.events.map((event) => (
                  <article
                    key={event.id}
                    className="rounded-[1.5rem] border border-white/10 bg-slate-900/45 p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-sm uppercase tracking-[0.18em] text-emerald-300">
                          {sourceLabels[event.sourceType]}
                        </p>
                        <p className="text-lg font-semibold">{event.title}</p>
                        <p className="text-sm text-slate-200">{event.summary}</p>
                      </div>
                      <div className="text-right text-xs text-slate-400">
                        <p>{formatDateTime(event.createdAt)}</p>
                        <p>Record {event.sourceRecordId}</p>
                      </div>
                    </div>
                    <EventDetails event={event} />
                  </article>
                ))}
              </div>
            </section>
          </>
        )}

        <MarketingFooter />
      </div>
    </main>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-slate-900/45 p-3">
      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">{label}</p>
      <p className="mt-2 text-sm text-slate-100">{value}</p>
    </div>
  );
}

function SummaryChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-slate-900/45 p-4">
      <p className="text-xs uppercase tracking-[0.16em] text-slate-400">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-slate-50">{value}</p>
    </div>
  );
}

function EventDetails({ event }: { event: DoorFaxEventRecord }) {
  const payload = event.payload || {};

  if (event.sourceType === "balance_check") {
    return (
      <div className="grid gap-3 md:grid-cols-3">
        <InfoRow label="Media mode" value={stringValue(payload.mediaMode, "Unknown")} />
        <InfoRow label="Images" value={stringValue(payload.imageCount, "0")} />
        <InfoRow label="Videos" value={stringValue(payload.videoCount, "0")} />
      </div>
    );
  }

  if (event.sourceType === "tech_submission") {
    return (
      <div className="grid gap-3 md:grid-cols-2">
        <InfoRow label="Tech" value={stringValue(payload.techName, "Unknown")} />
        <InfoRow label="Job reference" value={stringValue(payload.jobReference, "Not provided")} />
        <InfoRow label="Findings" value={stringValue(payload.findings, "Not provided")} />
        <InfoRow
          label="Recommended work"
          value={stringValue(payload.recommendedWork, "Not provided")}
        />
      </div>
    );
  }

  if (event.sourceType === "springsight_device") {
    return (
      <div className="grid gap-3 md:grid-cols-2">
        <InfoRow
          label="Installer company"
          value={stringValue(payload.installerCompanyId, "Unknown")}
        />
        <InfoRow label="Technician" value={stringValue(payload.technicianName, "Unknown")} />
        <InfoRow label="Customer" value={stringValue(payload.customerName, "Unknown")} />
        <InfoRow label="Serial" value={stringValue(payload.serialNumber, "Unknown")} />
      </div>
    );
  }

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <InfoRow label="Door health" value={stringValue(payload.doorHealthScore, "Unknown")} />
      <InfoRow label="Callback risk" value={stringValue(payload.callbackRiskScore, "Unknown")} />
      <InfoRow label="Homeowner status" value={stringValue(payload.homeownerStatus, "Unknown")} />
      <InfoRow label="Alert severity" value={stringValue(payload.alertSeverity, "Unknown")} />
    </div>
  );
}

function stringValue(value: unknown, fallback: string) {
  if (typeof value === "string" && value.trim()) {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return fallback;
}

function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString();
}
