import Link from "next/link";

export default function MarketingFooter() {
  return (
    <footer className="border-t border-white/10 pt-8 text-sm text-slate-400">
      <div className="mx-auto flex max-w-7xl flex-wrap items-start justify-between gap-6">
        <div className="max-w-xl space-y-2">
          <p className="text-base font-semibold text-slate-100">GarageGuard AI</p>
          <p>
            Free balance checks for homeowners, SpringSight monitoring for companies, and Door Fax
            records to keep history tied to each door.
          </p>
          <p className="text-xs uppercase tracking-[0.18em] text-emerald-300">
            Informational only. No spring adjustment instructions. No door control.
          </p>
        </div>

        <div className="flex flex-wrap gap-4 text-sm">
          <Link href="/app" className="hover:text-white">
            Free Check
          </Link>
          <Link href="/springsight" className="hover:text-white">
            SpringSight
          </Link>
          <Link href="/door-fax" className="hover:text-white">
            Door Fax
          </Link>
          <Link href="/springsight/device" className="hover:text-white">
            Device MVP
          </Link>
          <Link href="/tech-intake" className="hover:text-white">
            Tech Intake
          </Link>
        </div>
      </div>
    </footer>
  );
}
