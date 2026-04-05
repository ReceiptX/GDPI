"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";

const PLAN_LABELS: Record<string, string> = {
  on_demand: "On-Demand",
  homeowner: "Homeowner",
  pro: "Pro",
};

const USER_KEY = "garage_door_user_id";

type CheckoutResponse = {
  url?: string;
  error?: string;
};

function getOrCreateClientUserId() {
  try {
    const existing = window.localStorage.getItem(USER_KEY);
    if (existing) {
      return existing;
    }

    const uuid =
      typeof window.crypto !== "undefined" && typeof window.crypto.randomUUID === "function"
        ? window.crypto.randomUUID()
        : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    const created = `gd_${uuid}`;
    window.localStorage.setItem(USER_KEY, created);
    return created;
  } catch {
    return `gd_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

function normalizeEmail(value: string | null) {
  if (!value) {
    return undefined;
  }
  const email = value.trim().toLowerCase();
  if (!email) {
    return undefined;
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email) ? email : undefined;
}

export default function CheckoutPageClient() {
  const searchParams = useSearchParams();
  const plan = searchParams.get("plan") || "";
  const startedRef = useRef(false);

  const [error, setError] = useState("");

  useEffect(() => {
    if (!plan || !PLAN_LABELS[plan] || startedRef.current) {
      return;
    }
    startedRef.current = true;

    async function startCheckout() {
      try {
        const userId = getOrCreateClientUserId();
        const customerEmail = normalizeEmail(searchParams.get("email"));
        const res = await fetch("/api/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ plan, userId, customerEmail }),
        });

        const json = (await res.json()) as CheckoutResponse;
        if (!res.ok || !json.url) {
          throw new Error(json.error || "Could not start checkout");
        }

        window.location.assign(json.url);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Could not start checkout";
        setError(message);
      }
    }

    void startCheckout();
  }, [plan, searchParams]);

  if (!plan || !PLAN_LABELS[plan]) {
    return (
      <main className="min-h-screen bg-slate-950 text-slate-50 px-6 py-10">
        <div className="max-w-xl mx-auto border border-slate-800 rounded-lg p-6 bg-slate-900/60 space-y-4">
          <h1 className="text-2xl font-semibold">Invalid plan</h1>
          <p className="text-slate-300">Choose a valid pricing option to continue checkout.</p>
          <Link href="/" className="btn btn-primary inline-block">
            Back to pricing
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-50 px-6 py-10">
      <div className="max-w-xl mx-auto border border-slate-800 rounded-lg p-6 bg-slate-900/60 space-y-3">
        <h1 className="text-2xl font-semibold">Starting checkout</h1>
        <p className="text-slate-300">
          Preparing {PLAN_LABELS[plan]} checkout. You will be redirected automatically.
        </p>
        {error ? (
          <div className="space-y-3">
            <p className="text-red-300 text-sm">{error}</p>
            <Link href="/" className="btn btn-ghost inline-block">
              Back to pricing
            </Link>
          </div>
        ) : (
          <p className="text-emerald-300 text-sm">Redirecting...</p>
        )}
      </div>
    </main>
  );
}
