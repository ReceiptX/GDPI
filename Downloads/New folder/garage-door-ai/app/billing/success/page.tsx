import Link from "next/link";

export const metadata = { title: "Payment Success" };

const PLAN_LABELS: Record<string, string> = {
  on_demand: "On-Demand",
  homeowner: "Homeowner",
  pro: "Pro",
};

type SuccessPageProps = {
  searchParams?: Promise<{
    mock?: string;
    plan?: string;
    user?: string;
    session_id?: string;
  }>;
};

export default async function Success({ searchParams }: SuccessPageProps) {
  const params = searchParams ? await searchParams : undefined;
  const planParam = params?.plan || "";
  const plan = PLAN_LABELS[planParam];
  const isMock = params?.mock === "1";
  const userId = params?.user || "";
  const sessionId = params?.session_id || "";

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-100 px-6">
      <div className="text-center space-y-3 border border-slate-800 rounded-lg bg-slate-900/60 p-6 max-w-lg w-full">
        <h1 className="text-2xl font-semibold">Payment successful</h1>
        <p>Thanks! Your plan is active. You can now generate reports.</p>
        {plan ? <p className="text-sm text-slate-300">Plan: {plan}</p> : null}
        {isMock ? <p className="text-xs text-emerald-300">Mock checkout mode was used.</p> : null}
        {userId ? (
          <Link href={`/api/billing/status?user=${encodeURIComponent(userId)}`} className="underline text-xs block">
            Check billing state
          </Link>
        ) : null}
        {sessionId ? (
          <Link
            href={`/api/billing/status?session_id=${encodeURIComponent(sessionId)}`}
            className="underline text-xs block"
          >
            Check billing state by session
          </Link>
        ) : null}
        {sessionId ? <p className="text-xs text-slate-400">Session ID: {sessionId}</p> : null}
        <Link href="/app" className="btn btn-primary inline-block">
          Go to report generator
        </Link>
      </div>
    </main>
  );
}
