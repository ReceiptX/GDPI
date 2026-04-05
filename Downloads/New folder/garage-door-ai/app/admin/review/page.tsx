import { Suspense } from "react";
import AdminReviewBoard from "@/components/AdminReviewBoard";

export const metadata = {
  title: "Admin Review | Garage Door AI",
  description: "Review technician uploads and approve items for training.",
};

export default function AdminReviewPage() {
  return (
    <main className="min-h-screen bg-slate-950 px-4 py-8 text-slate-50 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="space-y-2">
          <p className="text-xs uppercase tracking-[0.2em] text-emerald-300">Admin</p>
          <h1 className="text-3xl font-semibold sm:text-4xl">Review tech submissions</h1>
          <p className="max-w-3xl text-sm text-slate-300 sm:text-base">
            Open this page with your admin token in the URL if access control is enabled:
            <span className="ml-2 rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-200">
              /admin/review?token=YOUR_TOKEN
            </span>
          </p>
        </header>

        <Suspense
          fallback={
            <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-6 text-sm text-emerald-300">
              Loading review board...
            </div>
          }
        >
          <AdminReviewBoard />
        </Suspense>
      </div>
    </main>
  );
}
