"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, DollarSign, Lock, Save, Users } from "lucide-react";
import type { CampaignDTO } from "@/components/types";
import {
  calculateEstimatedRegistrations,
  CHANNEL_BENCHMARKS,
  computePlanSummary,
} from "@/lib/domain/recommendations";

interface Step2PlanProps {
  campaign: CampaignDTO;
  onSavePlan: (
    channels: Array<{ id: string; isSelected: boolean; budget: number }>
  ) => Promise<void>;
  onApprovePlan: () => Promise<void>;
  loading: boolean;
}

export function Step2Plan({
  campaign,
  onSavePlan,
  onApprovePlan,
  loading,
}: Step2PlanProps) {
  const [draftChannels, setDraftChannels] = useState(campaign.channels);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDraftChannels(campaign.channels);
  }, [campaign.channels]);

  const isLocked = campaign.status !== "BRIEF_CREATED";
  const summary = computePlanSummary(
    draftChannels,
    campaign.paidBudget,
    campaign.registrationGoal
  );

  function toggleChannel(id: string) {
    if (isLocked) return;
    setSavedNotice(false);
    setDraftChannels((prev) =>
      prev.map((c) => (c.id === id ? { ...c, isSelected: !c.isSelected } : c))
    );
  }

  function updateBudget(id: string, budget: number) {
    if (isLocked) return;
    setSavedNotice(false);
    setDraftChannels((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const safeBudget = Math.max(0, Math.round(budget || 0));
        return {
          ...c,
          budget: safeBudget,
          estimatedRegistrations: calculateEstimatedRegistrations(
            c.channelType,
            safeBudget,
            c.cpr
          ),
        };
      })
    );
  }

  async function handleSave() {
    setError(null);
    setSavedNotice(false);
    try {
      await onSavePlan(
        draftChannels.map((c) => ({
          id: c.id,
          isSelected: c.isSelected,
          budget: c.budget,
        }))
      );
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save plan.");
    }
  }

  async function handleApprove() {
    setError(null);
    try {
      await onSavePlan(
        draftChannels.map((c) => ({
          id: c.id,
          isSelected: c.isSelected,
          budget: c.budget,
        }))
      );
      await onApprovePlan();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to approve plan.");
    }
  }

  const coverageBarPct = Math.min(100, summary.goalCoveragePct);
  const budgetBarPct =
    summary.paidBudgetLimit > 0
      ? Math.min(
          100,
          Math.round(
            (summary.totalAllocatedBudget / summary.paidBudgetLimit) * 100
          )
        )
      : 0;

  return (
    <div className="space-y-5">
      {/* Live Goal Coverage & Budget Pacing Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Step 2: Channel Mix & CPR Pacing
            </h2>
            <p className="text-sm text-slate-500">
              Adjust budgets and channel selection. Paid channels estimate{" "}
              <code className="rounded bg-slate-100 px-1 text-xs">
                floor(budget / cpr)
              </code>{" "}
              registrations.
            </p>
          </div>
          {isLocked && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <Lock className="h-3.5 w-3.5" />
              Plan Approved
            </span>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-[#ececf2] bg-[#f7f7fb] p-4">
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-[#1c1c2b]">
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5 text-[#5b2b74]" />
                Goal Coverage Bar
              </span>
              <span>
                {summary.totalEstimatedRegistrations} /{" "}
                {summary.registrationGoal} est. regs ({summary.goalCoveragePct}%)
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#ececf2]">
              <div
                className={`h-full rounded-full transition-all ${
                  summary.goalCoveragePct >= 100
                    ? "bg-emerald-600"
                    : "bg-[#5b2b74]"
                }`}
                style={{ width: `${coverageBarPct}%` }}
              />
            </div>
          </div>

          <div className="rounded-lg border border-[#ececf2] bg-[#f7f7fb] p-4">
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-[#1c1c2b]">
              <span className="inline-flex items-center gap-1">
                <DollarSign className="h-3.5 w-3.5 text-[#a435d6]" />
                Paid Budget Allocation
              </span>
              <span className={summary.isOverBudget ? "text-red-600" : ""}>
                ${summary.totalAllocatedBudget.toLocaleString()} / $
                {summary.paidBudgetLimit.toLocaleString()}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#ececf2]">
              <div
                className={`h-full rounded-full transition-all ${
                  summary.isOverBudget ? "bg-red-600" : "bg-[#a435d6]"
                }`}
                style={{ width: `${budgetBarPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {savedNotice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          Channel allocations saved to database.
        </div>
      )}

      {/* Channel Cards */}
      <div className="grid gap-3 md:grid-cols-2">
        {draftChannels.map((channel) => {
          const bench = CHANNEL_BENCHMARKS[channel.channelType];
          return (
            <div
              key={channel.id}
              className={`flex flex-col justify-between rounded-xl border p-4 transition ${
                channel.isSelected
                  ? "border-[#5b2b74]/35 bg-white shadow-xs"
                  : "border-[#ececf2] bg-[#f7f7fb] opacity-75"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    disabled={isLocked}
                    checked={channel.isSelected}
                    onChange={() => toggleChannel(channel.id)}
                    className="mt-1 h-4 w-4 rounded border-slate-300 accent-[#5b2b74]"
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {bench.label}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          bench.isPaid
                            ? "bg-blue-50 text-blue-700"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {bench.isPaid ? `Paid • $${channel.cpr} CPR` : "Owned • $0"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      {channel.reason}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Audience: {channel.audience}
                    </p>
                  </div>
                </label>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-500">
                    Budget:
                  </span>
                  {bench.isPaid ? (
                    <input
                      type="number"
                      min={0}
                      step={50}
                      disabled={isLocked || !channel.isSelected}
                      value={channel.budget}
                      onChange={(e) =>
                        updateBudget(channel.id, Number(e.target.value))
                      }
                      className="w-24 rounded-md border border-slate-300 px-2 py-1 text-xs font-semibold text-slate-800 disabled:bg-slate-100"
                    />
                  ) : (
                    <span className="text-xs font-semibold text-slate-700">
                      $0 (Owned)
                    </span>
                  )}
                </div>

                <div className="text-right">
                  <span className="text-xs text-[#63657e]">Est. Regs: </span>
                  <span className="text-sm font-bold text-[#5b2b74]">
                    {channel.isSelected ? channel.estimatedRegistrations : 0}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {!isLocked && (
        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            disabled={loading}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            Save Plan Changes
          </button>
          <button
            type="button"
            disabled={
              loading || summary.isOverBudget || summary.selectedCount === 0
            }
            onClick={handleApprove}
            className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#5b2b74] to-[#7d1fa8] px-5 py-2 text-sm font-semibold text-white shadow-xs hover:from-[#4b2360] hover:to-[#6a1990] disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            Approve Plan & Lock Channels
          </button>
        </div>
      )}
    </div>
  );
}
