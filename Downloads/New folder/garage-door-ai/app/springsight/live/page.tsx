import MarketingFooter from "@/components/MarketingFooter";
import MarketingNav from "@/components/MarketingNav";
import SpringSightLiveMvpSetup from "@/components/SpringSightLiveMvpSetup";

export const metadata = {
  title: "SpringSight Live MVP | GarageGuard AI",
  description: "Register a SpringSight device, capture a baseline, and run a live monitoring demo.",
};

const prepItems = [
  "One fixed straight-on view of the door",
  "A healthy baseline cycle before the warning scenario",
  "A real installer company ID if you want the proper dashboard lane",
  "A Door Fax-linked device record so later events stay attached to the same door",
];

export default function SpringSightLivePage() {
  return (
    <main className="min-h-screen px-6 pb-10 pt-6 text-slate-50">
      <div className="mx-auto max-w-7xl space-y-8">
        <MarketingNav ctaHref="/springsight/device" ctaLabel="Build Device MVP" />

        <section className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="rounded-[2rem] border border-white/10 bg-slate-950/55 p-7 shadow-[0_24px_100px_rgba(2,8,23,0.45)]">
            <p className="text-sm uppercase tracking-[0.22em] text-emerald-300">SpringSight live setup</p>
            <h1 className="font-display mt-4 text-4xl leading-[1.03] sm:text-5xl">
              Register the door, capture the baseline, then run one real live cycle.
            </h1>
            <p className="mt-5 max-w-3xl text-base leading-7 text-slate-300">
              This page is the cleanest demo path for the current MVP. It ties a live monitor to a
              company, a customer, a property, and a Door Fax record before any device goes into the field.
            </p>
          </div>

          <aside className="rounded-[2rem] border border-white/10 bg-[linear-gradient(160deg,rgba(6,17,27,0.92),rgba(16,185,129,0.08))] p-7 shadow-[0_24px_100px_rgba(2,8,23,0.45)]">
            <p className="text-sm uppercase tracking-[0.18em] text-amber-200">Before you start</p>
            <div className="mt-5 space-y-3">
              {prepItems.map((item) => (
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

        <SpringSightLiveMvpSetup />

        <MarketingFooter />
      </div>
    </main>
  );
}
