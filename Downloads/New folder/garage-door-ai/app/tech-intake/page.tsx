import Link from "next/link";
import TechIntakeForm from "@/components/TechIntakeForm";

export const metadata = {
  title: "Tech Intake | Garage Door AI",
  description: "Fast field intake form for technicians.",
};

export default function TechIntakePage() {
  return (
    <main className="min-h-screen bg-slate-950 px-4 py-8 text-slate-50 sm:px-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="space-y-3">
          <p className="text-xs uppercase tracking-[0.2em] text-emerald-300">Field Intake</p>
          <h1 className="text-3xl font-semibold sm:text-4xl">Simple upload form for techs</h1>
          <p className="max-w-2xl text-sm text-slate-300 sm:text-base">
            Use this page in the field. Add a few photos, fill the basics, and submit once.
          </p>
          <Link href="/" className="text-sm text-slate-300 underline underline-offset-4">
            Back to main site
          </Link>
        </header>

        <TechIntakeForm />
      </div>
    </main>
  );
}
