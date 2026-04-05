import Link from "next/link";

const links = [
  { href: "/", label: "Home" },
  { href: "/app", label: "Free Check" },
  { href: "/springsight", label: "SpringSight" },
  { href: "/door-fax", label: "Door Fax" },
  { href: "/springsight/device", label: "Device MVP" },
];

export default function MarketingNav({
  ctaHref = "/app",
  ctaLabel = "Run Free Check",
}: {
  ctaHref?: string;
  ctaLabel?: string;
}) {
  return (
    <div className="sticky top-4 z-40">
      <nav className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 rounded-full border border-white/10 bg-slate-950/80 px-4 py-3 shadow-[0_18px_80px_rgba(2,8,23,0.45)] backdrop-blur">
        <Link href="/" className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-400/15 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-200">
            GG
          </span>
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-white">GarageGuard AI</p>
            <p className="text-[11px] uppercase tracking-[0.22em] text-slate-400">
              Smarter decisions. Fairer repairs.
            </p>
          </div>
        </Link>

        <div className="hidden items-center gap-5 lg:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm text-slate-300 transition hover:text-white"
            >
              {link.label}
            </Link>
          ))}
        </div>

        <Link href={ctaHref} className="btn btn-primary">
          {ctaLabel}
        </Link>
      </nav>
    </div>
  );
}
