"use client";

import { GraduationCap, History, Plus, ShieldCheck, UserCheck } from "lucide-react";
import type { UserRole } from "@prisma/client";
import type { CampaignDTO, SessionUserDTO } from "@/components/types";

interface TopBarProps {
  user: SessionUserDTO;
  campaigns: CampaignDTO[];
  activeCampaignId: string | null;
  onSelectCampaign: (id: string) => void;
  onNewCampaign: () => void;
  onSwitchRole: (role: UserRole) => void;
  onOpenAudit: () => void;
  switchingRole: boolean;
}

export function TopBar({
  user,
  campaigns,
  activeCampaignId,
  onSelectCampaign,
  onNewCampaign,
  onSwitchRole,
  onOpenAudit,
  switchingRole,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#ececf2] bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#5b2b74] to-[#a435d6] text-white shadow-sm">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold tracking-tight text-[#1c1c2b]">
                Connected University
              </span>
              <span className="rounded-full bg-[#f4e9fb] px-2 py-0.5 font-mono text-[11px] font-medium text-[#5b2b74]">
                connected.example.edu
              </span>
            </div>
            <p className="text-xs text-[#63657e]">
              Admissions Campaign Workspace
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {user.role === "MARKETING" && (
            <>
              {campaigns.length > 0 && (
                <select
                  aria-label="Select campaign"
                  value={activeCampaignId ?? ""}
                  onChange={(e) => {
                    if (e.target.value) onSelectCampaign(e.target.value);
                  }}
                  className="h-9 max-w-[230px] rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 shadow-xs focus:border-[#0f2544] focus:outline-none"
                >
                  <option value="" disabled>
                    Select campaign...
                  </option>
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} ({c.status})
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={onNewCampaign}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                New Brief
              </button>

              {activeCampaignId && (
                <button
                  type="button"
                  onClick={onOpenAudit}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <History className="h-3.5 w-3.5" />
                  Audit Log
                </button>
              )}
            </>
          )}

          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-1">
            <span className="hidden items-center gap-1 px-2 text-[11px] font-medium text-slate-500 sm:inline-flex">
              <UserCheck className="h-3.5 w-3.5" />
              Persona:
            </span>
            <button
              type="button"
              disabled={switchingRole}
              onClick={() => onSwitchRole("MARKETING")}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                user.role === "MARKETING"
                  ? "bg-[#5b2b74] text-white shadow-xs"
                  : "text-[#63657e] hover:bg-white"
              }`}
            >
              Maya Chen (Marketing)
            </button>
            <button
              type="button"
              disabled={switchingRole}
              onClick={() => onSwitchRole("ADMISSIONS_ADVISOR")}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                user.role === "ADMISSIONS_ADVISOR"
                  ? "bg-amber-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-white"
              }`}
            >
              David Miller (Advisor)
            </button>
          </div>
        </div>
      </div>
      <div className="border-t border-slate-100 bg-slate-50/80 px-4 py-1 text-[11px] text-slate-500 sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Signed in as <strong className="text-slate-700">{user.name}</strong> ({user.email}) — Role:{" "}
            <code className="rounded bg-slate-200/70 px-1 font-mono text-slate-800">
              {user.role}
            </code>
          </span>
        </div>
      </div>
    </header>
  );
}
