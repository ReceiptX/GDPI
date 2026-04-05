import Link from "next/link";
import SpringSightCompanyDashboard from "@/components/SpringSightCompanyDashboard";

export const metadata = {
  title: "SpringSight Company Dashboard | GarageGuard AI",
  description: "B2B dashboard for predictive callback prevention and garage door health monitoring.",
};

type PageProps = {
  searchParams?: Promise<{
    company?: string;
  }>;
};

export default async function SpringSightCompanyPage({ searchParams }: PageProps) {
  const params = searchParams ? await searchParams : undefined;
  const companyId = params?.company || "gg-demo";

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-10 text-slate-50">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <p className="text-sm uppercase tracking-[0.2em] text-emerald-300">
              SpringSight Monitor
            </p>
            <h1 className="text-3xl font-semibold sm:text-4xl">
              Company callback prevention dashboard
            </h1>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/springsight" className="btn btn-ghost">
              Product Overview
            </Link>
            <Link href="/springsight/homeowner?device=ssm_demo_002" className="btn btn-primary">
              Homeowner Example
            </Link>
          </div>
        </header>

        <SpringSightCompanyDashboard companyId={companyId} />
      </div>
    </main>
  );
}
