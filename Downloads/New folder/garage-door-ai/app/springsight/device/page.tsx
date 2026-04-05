import Link from "next/link";
import MarketingFooter from "@/components/MarketingFooter";
import MarketingNav from "@/components/MarketingNav";

export const metadata = {
  title: "SpringSight Device MVP | GarageGuard AI",
  description:
    "Hardware build plan for the SpringSight live-monitor prototype using a Raspberry Pi, camera, microphone, and GarageGuard AI.",
};

const bom = [
  {
    part: "Raspberry Pi 5 (4GB)",
    purpose: "Runs the live-monitor worker and local analysis loop.",
    target: "$70-$85",
  },
  {
    part: "Camera Module 3 Wide or USB webcam",
    purpose: "Captures a full, straight-on view of the door travel.",
    target: "$25-$35",
  },
  {
    part: "ReSpeaker 2-Mics Pi HAT or USB mic",
    purpose: "Captures popping, grinding, screeching, and landing events.",
    target: "$14-$30",
  },
  {
    part: "Official Pi case and cooling",
    purpose: "Keeps the unit stable for continuous capture.",
    target: "$10-$20",
  },
  {
    part: "Official power supply",
    purpose: "Reduces brownout risk when camera and audio stay live.",
    target: "$15-$20",
  },
  {
    part: "MicroSD or SSD boot storage",
    purpose: "Stores the OS, configs, and a small local capture buffer.",
    target: "$15-$25",
  },
  {
    part: "Mounting hardware",
    purpose: "Lets a tech install the unit in a repeatable, fixed position.",
    target: "$15-$25",
  },
];

const buildSteps = [
  "Bench-build the Pi, camera, microphone, storage, and power supply before any install.",
  "Register the monitored door in the live MVP page so the device has the correct company and Door Fax linkage.",
  "Mount the camera in a fixed straight-on view where the full door and both sides are visible.",
  "Capture one healthy baseline cycle and save the crop once for that exact door.",
  "Run one live cycle, confirm the analysis uploads, then enable the continuous monitor service.",
];

const successCriteria = [
  "A baseline healthy cycle is captured and saved.",
  "A live cycle uploads to the SpringSight dashboard.",
  "The door receives a Door Health Score and Callback Risk Score.",
  "The same event appears in Door Fax under the correct door number.",
];

const commands = [
  "python ml/scripts/springsight_live_monitor.py --config ml/configs/springsight-live.json --device-id <device-id> --api-base-url https://your-site --camera-source 0 --select-roi --capture-baseline --write-config",
  "python ml/scripts/springsight_live_monitor.py --config ml/configs/springsight-live.json --run-once",
  "python ml/scripts/springsight_live_monitor.py --config ml/configs/springsight-live.json",
];

export default function SpringSightDevicePage() {
  return (
    <main className="min-h-screen px-6 pb-10 pt-6 text-slate-50">
      <div className="mx-auto max-w-7xl space-y-8">
        <MarketingNav ctaHref="/springsight/live" ctaLabel="Run Live Setup" />

        <section className="grid gap-6 lg:grid-cols-[1.08fr_0.92fr]">
          <section className="rounded-[2.2rem] border border-white/10 bg-slate-950/55 p-8 shadow-[0_24px_100px_rgba(2,8,23,0.45)]">
            <p className="text-sm uppercase tracking-[0.22em] text-emerald-300">SpringSight Device MVP</p>
            <h1 className="font-display mt-4 max-w-5xl text-4xl leading-[1.03] sm:text-5xl lg:text-6xl">
              Build the first physical monitor without pretending it is already a manufactured product.
            </h1>
            <p className="mt-5 max-w-3xl text-base leading-7 text-slate-300">
              The goal right now is a credible pilot device: fixed camera, live audio, local
              analysis, dashboard upload, and Door Fax history on one real door. That is enough to
              prove the system before custom hardware or mass deployment.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/springsight/live" className="btn btn-primary">
                Open Live MVP Setup
              </Link>
              <Link href="/door-fax" className="btn btn-ghost">
                Use Door Fax
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <Chip label="Fixed camera view" />
              <Chip label="Baseline required" />
              <Chip label="Local analysis" />
              <Chip label="Informational only" />
            </div>
          </section>

          <aside className="grid gap-4 rounded-[2.2rem] border border-white/10 bg-[linear-gradient(160deg,rgba(6,17,27,0.92),rgba(16,185,129,0.08))] p-6 shadow-[0_24px_100px_rgba(2,8,23,0.45)]">
            <div className="rounded-[1.5rem] border border-white/10 bg-slate-950/55 p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Prototype scope</p>
              <p className="mt-3 text-2xl font-semibold text-white">One door. One company. One repeatable loop.</p>
            </div>
            <div className="rounded-[1.5rem] border border-white/10 bg-slate-950/55 p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Target pilot budget</p>
              <p className="mt-3 text-2xl font-semibold text-white">$164-$240</p>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                Approximate hardware target for a first pilot build. Supplier pricing will vary.
              </p>
            </div>
            <div className="rounded-[1.5rem] border border-amber-300/20 bg-amber-400/8 p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-amber-200">Setup docs</p>
              <p className="mt-3 text-sm leading-6 text-slate-200">
                Use `ops/springsight/PI_SETUP.md` and
                ` ops/springsight/springsight-monitor.service` in the repo for the actual Pi bring-up path.
              </p>
            </div>
          </aside>
        </section>

        <section className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-6">
          <div className="space-y-2">
            <p className="text-sm uppercase tracking-[0.18em] text-emerald-300">Bill of materials</p>
            <h2 className="font-display text-3xl text-white">Use off-the-shelf parts first</h2>
          </div>
          <div className="mt-6 space-y-3">
            {bom.map((item) => (
              <div
                key={item.part}
                className="grid gap-3 rounded-[1.45rem] border border-white/10 bg-slate-900/50 p-4 md:grid-cols-[1.1fr_1.6fr_0.5fr] md:items-center"
              >
                <p className="font-semibold text-white">{item.part}</p>
                <p className="text-sm leading-6 text-slate-300">{item.purpose}</p>
                <p className="text-sm font-medium text-amber-200">{item.target}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-[0.95fr_1.05fr]">
          <div className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-6">
            <p className="text-sm uppercase tracking-[0.18em] text-emerald-300">Install sequence</p>
            <p className="mt-2 text-sm leading-6 text-slate-300">
              Start from `ml/examples/springsight-live-config.example.json`, then register the real
              device through the live setup page so the config matches the company and door.
            </p>
            <div className="mt-5 space-y-3">
              {buildSteps.map((step, index) => (
                <div
                  key={step}
                  className="rounded-[1.35rem] border border-white/10 bg-slate-900/50 px-4 py-4 text-sm leading-6 text-slate-200"
                >
                  <span className="mr-2 text-emerald-300">{index + 1}.</span>
                  {step}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-6">
            <p className="text-sm uppercase tracking-[0.18em] text-amber-200">Run commands</p>
            <div className="mt-5 space-y-3">
              {commands.map((command, index) => (
                <div
                  key={command}
                  className="rounded-[1.35rem] border border-white/10 bg-slate-900/50 p-4"
                >
                  <p className="text-xs uppercase tracking-[0.16em] text-slate-400">Step {index + 1}</p>
                  <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-all text-xs text-slate-100">
                    {command}
                  </pre>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="rounded-[2rem] border border-white/10 bg-[linear-gradient(145deg,rgba(6,17,27,0.9),rgba(245,158,11,0.08))] p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2">
              <p className="text-sm uppercase tracking-[0.18em] text-amber-200">Proof of success</p>
              <h2 className="font-display text-3xl text-white">What makes the device MVP credible</h2>
            </div>
            <Link href="/springsight/company" className="btn btn-primary">
              Open Company Dashboard
            </Link>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {successCriteria.map((item) => (
              <div
                key={item}
                className="rounded-[1.45rem] border border-white/10 bg-slate-950/55 px-4 py-4 text-sm leading-6 text-slate-200"
              >
                {item}
              </div>
            ))}
          </div>
        </section>

        <MarketingFooter />
      </div>
    </main>
  );
}

function Chip({ label }: { label: string }) {
  return (
    <span className="rounded-full border border-white/10 bg-slate-950/50 px-3 py-1.5 text-xs uppercase tracking-[0.16em] text-slate-300">
      {label}
    </span>
  );
}
