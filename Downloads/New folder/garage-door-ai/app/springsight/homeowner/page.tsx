import Link from "next/link";
import SpringSightHomeownerPanel from "@/components/SpringSightHomeownerPanel";
import { getSpringSightHomeownerView } from "@/lib/springsight-store";

export const metadata = {
  title: "SpringSight Homeowner View | GarageGuard AI",
  description: "Informational-only homeowner view for monitored garage door health.",
};

type PageProps = {
  searchParams?: Promise<{
    device?: string;
  }>;
};

export default async function SpringSightHomeownerPage({ searchParams }: PageProps) {
  const params = searchParams ? await searchParams : undefined;
  const deviceId = params?.device || "ssm_demo_002";
  const view = await getSpringSightHomeownerView(deviceId);

  if (!view) {
    return (
      <main className="min-h-screen bg-slate-950 px-6 py-10 text-slate-50">
        <div className="mx-auto max-w-3xl rounded-[2rem] border border-slate-800 bg-slate-900/80 p-6 space-y-4">
          <h1 className="text-3xl font-semibold">Device not found</h1>
          <p className="text-sm text-slate-300">
            The requested SpringSight monitor device could not be found.
          </p>
          <Link href="/springsight/company" className="btn btn-primary inline-block">
            Open Company Dashboard
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-10 text-slate-50">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <p className="text-sm uppercase tracking-[0.2em] text-emerald-300">
              SpringSight Monitor
            </p>
            <h1 className="text-3xl font-semibold sm:text-4xl">
              Informational homeowner insight
            </h1>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/springsight" className="btn btn-ghost">
              Product Overview
            </Link>
            <Link href="/springsight/company" className="btn btn-primary">
              Company Dashboard
            </Link>
          </div>
        </header>

        <SpringSightHomeownerPanel view={view} />
      </div>
    </main>
  );
}
