import Link from "next/link";
import DoorFaxLookupForm from "@/components/DoorFaxLookupForm";
import MarketingFooter from "@/components/MarketingFooter";
import MarketingNav from "@/components/MarketingNav";

export const metadata = {
  title: "Door Fax | GarageGuard AI",
  description:
    "Door Fax is the persistent garage door record behind GarageGuard AI balance checks, service history, and SpringSight monitoring.",
};

const recordInputs = [
  {
    title: "Free balance checks",
    text: "A homeowner can start the record with a balance-focused upload instead of a dead-end one-off result.",
  },
  {
    title: "Tech service history",
    text: "A technician can tie findings, photos, and recommended work back to the right door at the property.",
  },
  {
    title: "SpringSight events",
    text: "Device registration and ongoing analyses can accumulate against the same door number over time.",
  },
];

const benefits = [
  "One door number instead of disconnected uploads",
  "Cleaner callback history for companies",
  "Better long-term baselines for monitoring",
  "A stronger data moat as more doors accumulate history",
];

const recordFlow = [
  "Create or resolve the property and door identity",
  "Issue the persistent `GGD-...` record number",
  "Append balance checks, service records, and SpringSight events",
  "Expose that history back through a timeline page or API",
];

export default function DoorFaxIndexPage() {
  return (
    <main className="min-h-screen px-6 pb-10 pt-6 text-slate-50">
      <div className="mx-auto max-w-7xl space-y-8">
        <MarketingNav ctaHref="/door-fax" ctaLabel="Open Door Fax" />

        <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="rounded-[2.2rem] border border-white/10 bg-slate-950/55 p-8 shadow-[0_24px_100px_rgba(2,8,23,0.45)]">
            <div className="space-y-4">
              <p className="text-sm uppercase tracking-[0.22em] text-amber-200">GarageGuard AI / Door Fax</p>
              <h1 className="font-display max-w-5xl text-4xl leading-[1.03] sm:text-5xl lg:text-6xl">
                The permanent record for each garage door.
              </h1>
              <p className="max-w-3xl text-base leading-7 text-slate-300">
                Door Fax is the long-term data layer behind the platform. It gives each door a
                persistent record number so homeowner checks, technician uploads, and SpringSight
                monitoring all build on the same history instead of living in separate systems.
              </p>
            </div>

            <div className="mt-6 rounded-[1.7rem] border border-white/10 bg-slate-900/50 p-5">
              <p className="text-sm uppercase tracking-[0.18em] text-emerald-300">Lookup a record</p>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                Enter a Door Fax number to open the current timeline view for that door.
              </p>
              <div className="mt-4">
                <DoorFaxLookupForm />
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/app" className="btn btn-primary">
                Create Record From Free Check
              </Link>
              <Link href="/springsight" className="btn btn-ghost">
                See SpringSight
              </Link>
            </div>
          </section>

          <aside className="grid gap-4 rounded-[2.2rem] border border-white/10 bg-[linear-gradient(160deg,rgba(6,17,27,0.92),rgba(245,158,11,0.09))] p-6 shadow-[0_24px_100px_rgba(2,8,23,0.45)]">
            <div className="rounded-[1.5rem] border border-white/10 bg-slate-950/55 p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Why this matters</p>
              <p className="mt-3 text-2xl font-semibold text-white">The moat is not just analysis. It is door-level history.</p>
            </div>
            <div className="space-y-3">
              {benefits.map((item) => (
                <div
                  key={item}
                  className="rounded-[1.35rem] border border-white/10 bg-slate-950/55 px-4 py-4 text-sm leading-6 text-slate-200"
                >
                  {item}
                </div>
              ))}
            </div>
          </aside>
        </section>

        <section className="grid gap-4 lg:grid-cols-[1fr_0.92fr]">
          <div className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-6">
            <p className="text-sm uppercase tracking-[0.18em] text-emerald-300">What writes to Door Fax</p>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {recordInputs.map((item) => (
                <article
                  key={item.title}
                  className="rounded-[1.5rem] border border-white/10 bg-slate-900/50 p-5"
                >
                  <p className="text-lg font-semibold text-white">{item.title}</p>
                  <p className="mt-3 text-sm leading-6 text-slate-300">{item.text}</p>
                </article>
              ))}
            </div>
          </div>

          <div className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-6">
            <p className="text-sm uppercase tracking-[0.18em] text-amber-200">Current record flow</p>
            <h2 className="mt-3 font-display text-3xl text-white">How a door becomes part of the system</h2>
            <div className="mt-5 space-y-3">
              {recordFlow.map((item, index) => (
                <div
                  key={item}
                  className="rounded-[1.35rem] border border-white/10 bg-slate-900/50 px-4 py-4 text-sm leading-6 text-slate-200"
                >
                  <span className="mr-2 text-emerald-300">{index + 1}.</span>
                  {item}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2">
              <p className="text-sm uppercase tracking-[0.18em] text-emerald-300">What to do next</p>
              <h2 className="font-display text-3xl text-white">Use Door Fax as the system of record, not a side feature</h2>
              <p className="max-w-3xl text-sm leading-6 text-slate-300">
                The platform is strongest when the free checker, tech intake, and SpringSight all
                write into the same door timeline. That is how the data moat compounds.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/springsight/device" className="btn btn-ghost">
                Build Device MVP
              </Link>
              <Link href="/springsight/live" className="btn btn-primary">
                Run Live Pilot
              </Link>
            </div>
          </div>
        </section>

        <MarketingFooter />
      </div>
    </main>
  );
}
