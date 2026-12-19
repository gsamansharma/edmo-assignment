"use client";

import { useState } from "react";
import { CheckCircle2, ExternalLink, Rocket, XCircle } from "lucide-react";
import type { CampaignDTO } from "@/components/types";
import { CHANNEL_BENCHMARKS } from "@/lib/domain/recommendations";

interface Step4LaunchProps {
  campaign: CampaignDTO;
  onLaunch: () => Promise<{ ok: boolean; details?: string[] }>;
  loading: boolean;
}

export function Step4Launch({ campaign, onLaunch, loading }: Step4LaunchProps) {
  const [launchErrors, setLaunchErrors] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);

  const approvedChannels = campaign.channels.filter((c) => c.isApproved);
  const landingPage = campaign.assets.find(
    (a) => a.assetType === "LANDING_PAGE"
  );
  const registrationForm = campaign.assets.find(
    (a) => a.assetType === "REGISTRATION_FORM"
  );

  const checklist = [
    ...approvedChannels.map((ch) => {
      const ad = campaign.assets.find(
        (a) => a.assetType === "AD_COPY" && a.channelOptionId === ch.id
      );
      return {
        label: `Ad Copy — ${CHANNEL_BENCHMARKS[ch.channelType].label}`,
        approved: ad?.status === "APPROVED",
        status: ad?.status ?? "MISSING",
      };
    }),
    {
      label: "Event Landing Page",
      approved: landingPage?.status === "APPROVED",
      status: landingPage?.status ?? "MISSING",
    },
    {
      label: "Registration Form (with Email Consent)",
      approved: registrationForm?.status === "APPROVED",
      status: registrationForm?.status ?? "MISSING",
    },
  ];

  const allApproved =
    checklist.length > 0 && checklist.every((item) => item.approved);

  async function handleLaunch() {
    setLaunchErrors([]);
    const res = await onLaunch();
    if (!res.ok && res.details) {
      setLaunchErrors(res.details);
    }
  }

  if (campaign.status === "LAUNCHED" && campaign.launchRecord) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-white p-6 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <Rocket className="h-5 w-5" />
          </div>
          <div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
              CAMPAIGN LAUNCHED
            </span>
            <h2 className="mt-1 text-xl font-bold text-slate-900">
              {campaign.title} is Live!
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Launched by <strong>{campaign.launchRecord.launchedBy}</strong> on{" "}
              {new Date(campaign.launchRecord.launchedAt).toLocaleString()}
            </p>
            <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-[#0f2544]">
              <ExternalLink className="h-3.5 w-3.5" />
              https://{campaign.launchRecord.liveUrl}
            </div>
          </div>
        </div>

        <div className="mt-6 border-t border-slate-100 pt-4">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
            Launched Channel Summary
          </h3>
          <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
            {campaign.launchRecord.channelSummary.map((ch) => (
              <div
                key={ch.channelType}
                className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
              >
                <div className="font-bold text-slate-800">
                  {CHANNEL_BENCHMARKS[ch.channelType]?.label ?? ch.channelType}
                </div>
                <div className="mt-1 text-slate-600">
                  Budget: ${ch.budget.toLocaleString()} • Est.{" "}
                  {ch.estimatedRegistrations} regs
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
      <h2 className="text-lg font-bold text-slate-900">
        Step 4: Launch Gate Verification
      </h2>
      <p className="mt-1 text-sm text-slate-500">
        Every approved channel ad copy, the landing page, and the registration
        form must be <strong>APPROVED</strong> before launch.
      </p>

      <div className="mt-5 space-y-2">
        {checklist.map((item, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm"
          >
            <span className="font-medium text-slate-800">{item.label}</span>
            {item.approved ? (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                APPROVED
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700">
                <XCircle className="h-4 w-4" />
                {item.status}
              </span>
            )}
          </div>
        ))}
      </div>

      {launchErrors.length > 0 && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          <p className="mb-1 font-bold">Launch Gate Blocked (409 Conflict):</p>
          <ul className="list-disc space-y-1 pl-4">
            {launchErrors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
        {confirming ? (
          <div className="flex w-full flex-wrap items-center justify-between gap-3 rounded-lg border border-[#a435d6]/30 bg-[#f4e9fb]/70 p-4">
            <div className="text-xs text-[#331842]">
              <p className="font-bold">Confirm Campaign Launch?</p>
              <p className="mt-0.5 text-[#5b2b74]">
                This will lock all assets, publish{" "}
                <strong>{campaign.title}</strong>, and write an immutable
                LaunchRecord.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => setConfirming(false)}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setConfirming(false);
                  void handleLaunch();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
              >
                <Rocket className="h-3.5 w-3.5" />
                {loading ? "Launching..." : "Confirm & Launch Live"}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              if (allApproved) {
                setConfirming(true);
              } else {
                void handleLaunch();
              }
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition ${
              allApproved
                ? "bg-emerald-600 hover:bg-emerald-700"
                : "bg-slate-700 hover:bg-slate-800"
            } disabled:opacity-50`}
          >
            <Rocket className="h-4 w-4" />
            {loading ? "Launching..." : "Verify & Launch Campaign"}
          </button>
        )}
      </div>
    </div>
  );
}
