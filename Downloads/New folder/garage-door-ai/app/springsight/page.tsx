import Link from "next/link";
import MarketingFooter from "@/components/MarketingFooter";
import MarketingNav from "@/components/MarketingNav";

export const metadata = {
  title: "SpringSight Monitor | GarageGuard AI",
  description:
    "SpringSight Monitor is the GarageGuard AI company-side MVP for predictive monitoring, callback prevention, and proactive service.",
};

const workflow = [
  {
    title: "Capture signals",
    text: "Start with prerecorded or live video and audio from a fixed view of the door.",
  },
  {
    title: "Score the risk",
    text: "Convert motion asymmetry, slope changes, sound events, and trend history into service-ready scores.",
  },
  {
    title: "Act earlier",
    text: "Warn the company before the homeowner calls, then route the event into Door Fax history.",
  },
];

const installerValue = [
  "Door Health Score and Callback Risk Score per monitored door",
  "Trend direction so worsening behavior is visible over time",
  "Alert severity from monitor through unsafe urgent",
  "Recommended action for the installing company",
  "Door-level history tied back into Door Fax",
  "Device path that can move from bench demo to mounted pilot",
];

const homeownerOutputs = [
  "Looks normal",
  "Slight imbalance detected",
  "Uneven lift detected",
  "Abnormal sound detected",
  "Service recommended",
  "Unsafe condition",
];

const companyOutputs = [
  "Door Health Score (0-100)",
  "Callback Risk Score (0-100)",
  "Trend direction",
  "Latest alert severity",
  "Recommended action",
  "Unread alert prioritization",
];

const connectedSystems = [
  {
    title: "Free Balance Checker",
    text: "Generates the homeowner-facing entry point and can create the first Door Fax record.",
  },
  {
    title: "Door Fax",
    text: "Keeps SpringSight registration, analyses, and service records tied to the same door number.",
  },
  {
    title: "Device MVP",
    text: "Turns the current live-monitor scripts into a physical pilot on one real door.",
  },
];

export default function SpringSightPage() {
  return (
    <main className="min-h-screen px-6 pb-10 pt-6 text-slate-50">
      <div className="mx-auto max-w-7xl space-y-8">
        <MarketingNav ctaHref="/springsight/live" ctaLabel="Open Live Setup" />

        <section className="grid gap-6 lg:grid-cols-[1.08fr_0.92fr] lg:items-stretch">
          <div className="rounded-[2.2rem] border border-white/10 bg-slate-950/55 p-8 shadow-[0_24px_100px_rgba(2,8,23,0.45)]">
            <p className="text-sm uppercase tracking-[0.22em] text-emerald-300">
              GarageGuard AI / SpringSight Monitor
            </p>
            <h1 className="font-display mt-4 max-w-5xl text-4xl leading-[1.03] sm:text-5xl lg:text-6xl">
              The B2B monitoring MVP for companies that want fewer angry callbacks.
            </h1>
            <p className="mt-5 max-w-3xl text-base leading-7 text-slate-300">
              SpringSight is the company-side layer of GarageGuard AI. It watches for imbalance,
              uneven lift, jerk, hard landings, and abnormal sounds, then turns those signals into
              callback risk and earlier service decisions.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/springsight/company" className="btn btn-primary">
                Open Company Dashboard
              </Link>
              <Link href="/springsight/live" className="btn btn-ghost">
                Run Live MVP
              </Link>
              <Link href="/springsight/device" className="btn btn-ghost">
                Build Device MVP
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <Badge label="B2B first" />
              <Badge label="Informational only" />
              <Badge label="Video + audio signals" />
              <Badge label="Door Fax connected" />
            </div>
          </div>

          <aside className="grid gap-4 rounded-[2.2rem] border border-white/10 bg-[linear-gradient(160deg,rgba(6,17,27,0.92),rgba(16,185,129,0.08))] p-6 shadow-[0_24px_100px_rgba(2,8,23,0.45)]">
            <div className="rounded-[1.5rem] border border-white/10 bg-slate-950/55 p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Core value proposition</p>
              <p className="mt-3 text-2xl font-semibold text-white">
                Catch problems early, contact customers first, reduce emergency failures.
              </p>
            </div>
            <div className="rounded-[1.5rem] border border-white/10 bg-slate-950/55 p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-slate-400">What makes it useful</p>
              <p className="mt-3 text-sm leading-6 text-slate-300">
                The product gets stronger when video analysis, audio events, company alerts, and
                service history all stay tied to the same door record over time.
              </p>
            </div>
            <div className="rounded-[1.5rem] border border-amber-300/20 bg-amber-400/8 p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-amber-200">Safety rule</p>
              <p className="mt-3 text-sm leading-6 text-slate-200">
                SpringSight must never instruct spring adjustment, torsion work, opener-force
                changes, or anything that interferes with safety sensors.
              </p>
            </div>
          </aside>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          {workflow.map((item) => (
            <article
              key={item.title}
              className="rounded-[1.8rem] border border-white/10 bg-slate-950/55 p-6"
            >
              <p className="text-sm uppercase tracking-[0.18em] text-emerald-300">{item.title}</p>
              <p className="mt-3 text-sm leading-6 text-slate-300">{item.text}</p>
            </article>
          ))}
        </section>

        <section className="grid gap-4 lg:grid-cols-[1fr_1fr]">
          <div className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-6">
            <p className="text-sm uppercase tracking-[0.18em] text-emerald-300">Installer value</p>
            <h2 className="mt-3 font-display text-3xl text-white">What the company side is built to surface</h2>
            <div className="mt-5 grid gap-3">
              {installerValue.map((item) => (
                <div
                  key={item}
                  className="rounded-[1.35rem] border border-white/10 bg-slate-900/50 px-4 py-4 text-sm leading-6 text-slate-200"
                >
                  {item}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-6">
            <p className="text-sm uppercase tracking-[0.18em] text-amber-200">Outputs</p>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div className="rounded-[1.5rem] border border-white/10 bg-slate-900/50 p-4">
                <p className="text-lg font-semibold text-white">Company view</p>
                <ul className="mt-4 space-y-2 text-sm text-slate-300">
                  {companyOutputs.map((item) => (
                    <li key={item} className="rounded-xl border border-white/10 bg-slate-950/50 px-3 py-2.5">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-[1.5rem] border border-white/10 bg-slate-900/50 p-4">
                <p className="text-lg font-semibold text-white">Homeowner view</p>
                <ul className="mt-4 space-y-2 text-sm text-slate-300">
                  {homeownerOutputs.map((item) => (
                    <li key={item} className="rounded-xl border border-white/10 bg-slate-950/50 px-3 py-2.5">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-[2rem] border border-white/10 bg-[linear-gradient(145deg,rgba(6,17,27,0.9),rgba(245,158,11,0.08))] p-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="text-sm uppercase tracking-[0.18em] text-amber-200">Connected systems</p>
              <h2 className="font-display text-3xl text-white">SpringSight now fits the rest of the product</h2>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/door-fax" className="btn btn-ghost">
                Door Fax
              </Link>
              <Link href="/app" className="btn btn-ghost">
                Free Check
              </Link>
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {connectedSystems.map((item) => (
              <article
                key={item.title}
                className="rounded-[1.5rem] border border-white/10 bg-slate-950/55 p-5"
              >
                <p className="text-lg font-semibold text-white">{item.title}</p>
                <p className="mt-3 text-sm leading-6 text-slate-300">{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2">
              <p className="text-sm uppercase tracking-[0.18em] text-emerald-300">Pilot path</p>
              <h2 className="font-display text-3xl text-white">Show it on one door, then scale the workflow</h2>
              <p className="max-w-3xl text-sm leading-6 text-slate-300">
                The current next move is not mass hardware. It is one real live pilot with a fixed
                camera, baseline capture, dashboard updates, and Door Fax history that proves the loop.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/springsight/live" className="btn btn-primary">
                Live MVP Setup
              </Link>
              <Link href="/springsight/device" className="btn btn-ghost">
                Device Build Page
              </Link>
            </div>
          </div>
        </section>

        <MarketingFooter />
      </div>
    </main>
  );
}

function Badge({ label }: { label: string }) {
  return (
    <span className="rounded-full border border-white/10 bg-slate-950/50 px-3 py-1.5 text-xs uppercase tracking-[0.16em] text-slate-300">
      {label}
    </span>
  );
}
