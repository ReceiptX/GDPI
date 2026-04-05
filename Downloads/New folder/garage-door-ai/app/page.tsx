import Link from "next/link";
import MarketingFooter from "@/components/MarketingFooter";
import MarketingNav from "@/components/MarketingNav";

const productStack = [
  {
    eyebrow: "Homeowner entry",
    title: "Free Balance Checker",
    text: "A customer-friendly upload flow that turns photos or a short door-cycle video into a safer, clearer first answer.",
    href: "/app",
    cta: "Run The Check",
  },
  {
    eyebrow: "Company product",
    title: "SpringSight Monitor",
    text: "A B2B-first monitoring MVP that turns video and audio into Door Health Score, Callback Risk Score, and action-ready alerts.",
    href: "/springsight",
    cta: "See SpringSight",
  },
  {
    eyebrow: "Data moat",
    title: "Door Fax",
    text: "A permanent door-level record so checks, service visits, device events, and trend history all stay tied to the same door number.",
    href: "/door-fax",
    cta: "Open Door Fax",
  },
];

const companyReasons = [
  "Catch imbalance, uneven lift, and abnormal sound patterns before the customer calls angry.",
  "Prioritize callbacks by risk instead of waiting for the loudest complaint.",
  "Create a permanent history for each door instead of losing context between visits.",
  "Keep the product informational-only while still making service teams more proactive.",
];

const operatingLoop = [
  {
    step: "1",
    title: "Customer check",
    text: "A homeowner uploads media and gets a clear balance-focused result.",
  },
  {
    step: "2",
    title: "Door Fax record",
    text: "The door gets a persistent record so that result does not disappear into a one-off lead.",
  },
  {
    step: "3",
    title: "SpringSight monitoring",
    text: "Companies layer on monitoring, callback risk scoring, and proactive outreach.",
  },
  {
    step: "4",
    title: "Device MVP",
    text: "A live camera + mic prototype proves the monitoring loop on one real door.",
  },
];

const platformNow = [
  "Free balance checker uses real uploaded media when a video clip is available.",
  "SpringSight has live registration, dashboard, alert scoring, and upload APIs.",
  "Door Fax now issues a persistent `GGD-...` record and exposes a door timeline view.",
  "The first physical-device path is documented around a Raspberry Pi live-monitor build.",
];

export default function Landing() {
  return (
    <main className="min-h-screen px-6 pb-10 pt-6 text-slate-50">
      <div className="mx-auto max-w-7xl space-y-8">
        <MarketingNav />

        <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-stretch">
          <div className="rounded-[2.25rem] border border-white/10 bg-slate-950/55 p-8 shadow-[0_24px_100px_rgba(2,8,23,0.45)] backdrop-blur">
            <div className="space-y-5">
              <p className="text-sm uppercase tracking-[0.24em] text-emerald-300">
                GarageGuard AI Platform
              </p>
              <div className="space-y-3">
                <p className="text-sm uppercase tracking-[0.18em] text-amber-200">
                  Current public offering
                </p>
                <h1 className="font-display max-w-5xl text-4xl leading-[1.02] sm:text-5xl lg:text-6xl">
                  Free balance checks for homeowners. Callback prevention tools for garage door companies.
                </h1>
              </div>
              <p className="max-w-3xl text-base leading-7 text-slate-300">
                GarageGuard AI now leads with a free balance checker, extends into the SpringSight
                monitoring MVP for companies, and keeps long-term door history inside Door Fax. The
                platform is built to create clarity for customers and better service timing for installers.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link href="/app" className="btn btn-primary">
                  Start Free Balance Check
                </Link>
                <Link href="/springsight" className="btn btn-ghost">
                  Explore SpringSight
                </Link>
                <Link href="/door-fax" className="btn btn-ghost">
                  See Door Fax
                </Link>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <StatusChip label="Informational only" />
              <StatusChip label="Video + audio MVP" />
              <StatusChip label="Door-level history" />
              <StatusChip label="Live device path" />
            </div>
          </div>

          <aside className="grid gap-4 rounded-[2.25rem] border border-white/10 bg-[linear-gradient(155deg,rgba(7,16,26,0.92),rgba(12,74,110,0.28))] p-6 shadow-[0_24px_100px_rgba(2,8,23,0.45)]">
            <div className="rounded-[1.6rem] border border-white/10 bg-slate-950/55 p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Homeowner side</p>
              <p className="mt-3 text-2xl font-semibold text-white">Fast clarity before service</p>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                Customers upload a short clip or a few photos and get a balance-focused summary
                with safe wording and a clearer next step.
              </p>
            </div>
            <div className="rounded-[1.6rem] border border-white/10 bg-slate-950/55 p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Company side</p>
              <p className="mt-3 text-2xl font-semibold text-white">Fewer callbacks, better timing</p>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                SpringSight turns motion and sound signals into callback risk, trend direction,
                and recommended action before the homeowner loses trust.
              </p>
            </div>
            <div className="rounded-[1.6rem] border border-amber-300/20 bg-amber-400/8 p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-amber-200">Foundation</p>
              <p className="mt-3 text-2xl font-semibold text-white">Door Fax ties it together</p>
              <p className="mt-2 text-sm leading-6 text-slate-200">
                Every meaningful event can roll up under one door number instead of getting lost in
                disconnected uploads, callbacks, and technician notes.
              </p>
            </div>
          </aside>
        </section>

        <section className="space-y-4">
          <div className="space-y-2">
            <p className="text-sm uppercase tracking-[0.18em] text-emerald-300">
              Product stack
            </p>
            <h2 className="font-display text-3xl sm:text-4xl">
              Three layers that now fit together cleanly
            </h2>
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            {productStack.map((item) => (
              <article
                key={item.title}
                className="rounded-[1.9rem] border border-white/10 bg-slate-950/55 p-6 shadow-[0_18px_70px_rgba(2,8,23,0.38)]"
              >
                <p className="text-xs uppercase tracking-[0.18em] text-amber-200">{item.eyebrow}</p>
                <h3 className="mt-3 text-2xl font-semibold text-white">{item.title}</h3>
                <p className="mt-3 text-sm leading-6 text-slate-300">{item.text}</p>
                <Link href={item.href} className="btn btn-ghost mt-6">
                  {item.cta}
                </Link>
              </article>
            ))}
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-[1fr_0.9fr]">
          <div className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-6">
            <p className="text-sm uppercase tracking-[0.18em] text-emerald-300">Why companies care</p>
            <h2 className="mt-3 font-display text-3xl text-white">This is a callback-prevention system, not a gadget page.</h2>
            <div className="mt-5 grid gap-3">
              {companyReasons.map((item) => (
                <div
                  key={item}
                  className="rounded-[1.4rem] border border-white/10 bg-slate-900/50 px-4 py-4 text-sm leading-6 text-slate-200"
                >
                  {item}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-6">
            <p className="text-sm uppercase tracking-[0.18em] text-amber-200">Current state</p>
            <h2 className="mt-3 font-display text-3xl text-white">What is live in the MVP right now</h2>
            <div className="mt-5 space-y-3">
              {platformNow.map((item) => (
                <div
                  key={item}
                  className="rounded-[1.4rem] border border-white/10 bg-slate-900/50 px-4 py-4 text-sm leading-6 text-slate-200"
                >
                  {item}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="rounded-[2.2rem] border border-white/10 bg-[linear-gradient(140deg,rgba(6,17,27,0.92),rgba(16,185,129,0.08))] p-6 shadow-[0_18px_70px_rgba(2,8,23,0.34)]">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <p className="text-sm uppercase tracking-[0.18em] text-emerald-300">How it works</p>
              <h2 className="font-display text-3xl text-white">Current operating loop</h2>
            </div>
            <Link href="/springsight/live" className="btn btn-primary">
              Open Live MVP Setup
            </Link>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {operatingLoop.map((item) => (
              <article
                key={item.step}
                className="rounded-[1.5rem] border border-white/10 bg-slate-950/55 p-5"
              >
                <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Step {item.step}</p>
                <h3 className="mt-3 text-xl font-semibold text-white">{item.title}</h3>
                <p className="mt-3 text-sm leading-6 text-slate-300">{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2">
              <p className="text-sm uppercase tracking-[0.18em] text-amber-200">Safety position</p>
              <h2 className="font-display text-3xl text-white">The site now reflects the product correctly</h2>
              <p className="max-w-3xl text-sm leading-6 text-slate-300">
                GarageGuard AI is informational only. It does not tell users to adjust springs,
                torsion hardware, opener force settings, or safety sensors, and SpringSight does not
                control the door in any way.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/app" className="btn btn-primary">
                Try The Free Checker
              </Link>
              <Link href="/springsight/device" className="btn btn-ghost">
                Build The Device MVP
              </Link>
            </div>
          </div>
        </section>

        <MarketingFooter />
      </div>
    </main>
  );
}

function StatusChip({ label }: { label: string }) {
  return (
    <span className="rounded-full border border-white/10 bg-slate-950/50 px-3 py-1.5 text-xs uppercase tracking-[0.16em] text-slate-300">
      {label}
    </span>
  );
}
