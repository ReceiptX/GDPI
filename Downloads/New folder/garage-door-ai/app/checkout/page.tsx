import { Suspense } from "react";
import CheckoutPageClient from "@/components/CheckoutPageClient";

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-slate-950 text-slate-50 px-6 py-10">
          <div className="max-w-xl mx-auto border border-slate-800 rounded-lg p-6 bg-slate-900/60 space-y-3">
            <h1 className="text-2xl font-semibold">Starting checkout</h1>
            <p className="text-emerald-300 text-sm">Loading checkout details...</p>
          </div>
        </main>
      }
    >
      <CheckoutPageClient />
    </Suspense>
  );
}
