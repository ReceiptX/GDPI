"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState, useTransition } from "react";
import { SpringSightDeviceRecord } from "@/types";

const DEFAULT_FORM = {
  installerCompanyId: "garageguard-demo",
  installerCompanyName: "GarageGuard AI Demo Co.",
  technicianName: "Lead Tech",
  customerName: "Demo Customer",
  propertyLabel: "North Bay Test Door",
  propertyAddress: "123 Demo Lane",
  cityState: "Phoenix, AZ",
  homeownerEmail: "",
  monitoredAssetLabel: "16x7 sectional door",
  notes: "Fixed camera, straight-on view, live MVP setup.",
};

export default function SpringSightLiveMvpSetup() {
  const [form, setForm] = useState(DEFAULT_FORM);
  const [device, setDevice] = useState<SpringSightDeviceRecord | null>(null);
  const [siteOrigin, setSiteOrigin] = useState("http://localhost:3000");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (typeof window !== "undefined") {
      setSiteOrigin(window.location.origin);
    }
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    startTransition(async () => {
      try {
        const response = await fetch("/api/springsight/devices/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...form,
            homeownerEmail: form.homeownerEmail || undefined,
            monitoredAssetLabel: form.monitoredAssetLabel || undefined,
            notes: form.notes || undefined,
          }),
        });
        const json = (await response.json()) as {
          device?: SpringSightDeviceRecord;
          error?: string;
        };
        if (!response.ok || !json.device) {
          throw new Error(json.error || "Could not register device.");
        }
        setDevice(json.device);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not register device.");
      }
    });
  }

  const configPath = device ? `ml/configs/springsight-${device.id}.json` : "ml/configs/springsight-live.json";
  const dashboardHref = device
    ? `/springsight/company?company=${encodeURIComponent(device.installerCompanyId)}`
    : "/springsight/company";
  const homeownerHref = device
    ? `/springsight/homeowner?device=${encodeURIComponent(device.id)}`
    : "/springsight/homeowner?device=ssm_demo_002";
  const configJson = device
    ? JSON.stringify(
        {
          deviceId: device.id,
          apiBaseUrl: siteOrigin,
          cameraSource: "0",
          audioDevice: null,
          captureDirectory: `ml/output/live/${device.id}`,
          baselineJson: `ml/output/live/${device.id}/baseline.json`,
          crop: null,
          motionStartThreshold: 8.5,
          motionStopThreshold: 4.5,
          minMotionFrames: 4,
          quietSecondsToStop: 1.2,
          minClipSeconds: 3.5,
          maxClipSeconds: 18,
        },
        null,
        2,
      )
    : "";

  return (
    <div className="space-y-8">
      <section className="rounded-[2rem] border border-slate-800 bg-slate-900/80 p-6 space-y-4">
        <div className="space-y-2">
          <p className="text-sm uppercase tracking-[0.18em] text-emerald-300">Live MVP Setup</p>
          <h2 className="text-3xl font-semibold">Register one door and run a real live cycle</h2>
          <p className="max-w-3xl text-sm text-slate-300">
            This setup keeps the product informational-only and focuses the demo on one repeatable
            workflow: baseline capture, live cycle capture, dashboard update, and company alert.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <SetupCard
            title="1. Register"
            text="Create a device record tied to the installer, tech, customer, and property."
          />
          <SetupCard
            title="2. Baseline"
            text="Select the camera crop once, then capture a healthy open-close cycle."
          />
          <SetupCard
            title="3. Run live"
            text="Capture a real cycle, analyze it locally, upload it, and watch the dashboard update."
          />
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <form
          onSubmit={onSubmit}
          className="rounded-[1.75rem] border border-slate-800 bg-slate-900/75 p-6 space-y-4"
        >
          <div className="space-y-1">
            <p className="text-xl font-semibold">Device registration</p>
            <p className="text-sm text-slate-300">
              Use the actual installer company ID if you want the real dashboard filter path.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Field
              label="Company ID"
              value={form.installerCompanyId}
              onChange={(value) => setForm((current) => ({ ...current, installerCompanyId: value }))}
            />
            <Field
              label="Company Name"
              value={form.installerCompanyName}
              onChange={(value) =>
                setForm((current) => ({ ...current, installerCompanyName: value }))
              }
            />
            <Field
              label="Technician"
              value={form.technicianName}
              onChange={(value) => setForm((current) => ({ ...current, technicianName: value }))}
            />
            <Field
              label="Customer"
              value={form.customerName}
              onChange={(value) => setForm((current) => ({ ...current, customerName: value }))}
            />
            <Field
              label="Property label"
              value={form.propertyLabel}
              onChange={(value) => setForm((current) => ({ ...current, propertyLabel: value }))}
            />
            <Field
              label="City / state"
              value={form.cityState}
              onChange={(value) => setForm((current) => ({ ...current, cityState: value }))}
            />
          </div>

          <Field
            label="Property address"
            value={form.propertyAddress}
            onChange={(value) => setForm((current) => ({ ...current, propertyAddress: value }))}
          />
          <Field
            label="Homeowner email"
            value={form.homeownerEmail}
            onChange={(value) => setForm((current) => ({ ...current, homeownerEmail: value }))}
          />
          <Field
            label="Monitored asset"
            value={form.monitoredAssetLabel}
            onChange={(value) =>
              setForm((current) => ({ ...current, monitoredAssetLabel: value }))
            }
          />

          <label className="block space-y-2">
            <span className="text-sm text-slate-200">Notes</span>
            <textarea
              value={form.notes}
              onChange={(event) =>
                setForm((current) => ({ ...current, notes: event.target.value }))
              }
              rows={4}
              className="w-full rounded-2xl border border-slate-700 bg-slate-950/60 px-4 py-3 text-sm text-slate-100 outline-none"
            />
          </label>

          {error ? <p className="text-sm text-red-300">{error}</p> : null}

          <button
            type="submit"
            disabled={isPending}
            className="rounded-full border border-emerald-400 bg-emerald-500/15 px-5 py-3 text-sm font-medium text-emerald-100 disabled:opacity-60"
          >
            {isPending ? "Registering..." : "Register Live Monitor"}
          </button>
        </form>

        <aside className="rounded-[1.75rem] border border-slate-800 bg-slate-900/75 p-6 space-y-4">
          <div className="space-y-1">
            <p className="text-xl font-semibold">Demo rules</p>
            <p className="text-sm text-slate-300">
              Keep the demo simple enough that one operator can run it cleanly in front of a company.
            </p>
          </div>
          <ul className="space-y-3 text-sm text-slate-200">
            <li>Use a fixed straight-on camera view. Crooked framing creates fake slope.</li>
            <li>Capture one healthy baseline before showing a warning scenario.</li>
            <li>Use a dedicated mic or a webcam with a clean audio path if possible.</li>
            <li>Drive the company dashboard from the installer company ID, not the demo fallback.</li>
            <li>Stay informational only. Do not instruct anyone to adjust springs or hardware.</li>
          </ul>
          <div className="flex flex-wrap gap-3">
            <Link href="/springsight" className="btn btn-ghost">
              Product Overview
            </Link>
            <Link href={dashboardHref} className="btn btn-primary">
              Company Dashboard
            </Link>
          </div>
        </aside>
      </section>

      {device ? (
        <section className="rounded-[2rem] border border-slate-800 bg-slate-900/80 p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xl font-semibold">Registered device</p>
              <p className="text-sm text-slate-300">
                Serial {device.serialNumber} / Device {device.id}
              </p>
              {device.doorFax ? (
                <p className="text-sm text-amber-200">
                  <Link
                    href={`/door-fax/${encodeURIComponent(device.doorFax.doorNumber)}`}
                    className="underline"
                  >
                    Door Fax #{device.doorFax.doorNumber} / {device.doorFax.propertyLabel} / {device.doorFax.doorLabel}
                  </Link>
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href={dashboardHref} className="btn btn-primary">
                Open Company View
              </Link>
              <Link href={homeownerHref} className="btn btn-ghost">
                Open Homeowner View
              </Link>
            </div>
          </div>

          <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
            <CodeBlock
              label="Config JSON"
              content={configJson}
            />
            <div className="space-y-4">
              <CodeBlock
                label="1. Capture baseline"
                content={`python ml/scripts/springsight_live_monitor.py --config ${configPath} --device-id ${device.id} --api-base-url ${siteOrigin} --camera-source 0 --select-roi --capture-baseline --write-config`}
              />
              <CodeBlock
                label="2. Run one live cycle"
                content={`python ml/scripts/springsight_live_monitor.py --config ${configPath} --run-once`}
              />
              <CodeBlock
                label="3. Start continuous watch"
                content={`python ml/scripts/springsight_live_monitor.py --config ${configPath}`}
              />
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}

function SetupCard({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-[1.5rem] border border-slate-800 bg-slate-950/70 p-5 space-y-2">
      <p className="text-sm uppercase tracking-[0.18em] text-emerald-300">{title}</p>
      <p className="text-sm text-slate-200">{text}</p>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block space-y-2">
      <span className="text-sm text-slate-200">{label}</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-2xl border border-slate-700 bg-slate-950/60 px-4 py-3 text-sm text-slate-100 outline-none"
      />
    </label>
  );
}

function CodeBlock({ label, content }: { label: string; content: string }) {
  return (
    <div className="rounded-[1.5rem] border border-slate-800 bg-slate-950/70 p-4 space-y-2">
      <p className="text-sm uppercase tracking-[0.16em] text-slate-400">{label}</p>
      <pre className="overflow-x-auto whitespace-pre-wrap break-all text-xs text-slate-100">
        {content}
      </pre>
    </div>
  );
}
