import Link from "next/link";

export const metadata = { title: "Payment Canceled" };

export default function Cancel() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-100 px-6">
      <div className="text-center space-y-3 border border-slate-800 rounded-lg bg-slate-900/60 p-6 max-w-lg w-full">
        <h1 className="text-2xl font-semibold">Payment canceled</h1>
        <p>No charge was made. You can retry checkout anytime.</p>
        <Link href="/" className="btn btn-ghost inline-block">
          Back to pricing
        </Link>
      </div>
    </main>
  );
}
