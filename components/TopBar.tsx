"use client";

import { GraduationCap, History, Plus } from "lucide-react";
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
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#5b2b74] to-[#a435d6] text-white shadow-xs">
            <GraduationCap className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <span className="text-sm font-bold tracking-tight text-[#1c1c2b]">
              Connected University
            </span>
            <p className="text-[11px] text-[#63657e]">connected.example.edu</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {user.role === "MARKETING" && (
            <>
              {campaigns.length > 0 && (
                <select
                  aria-label="Select campaign"
                  value={activeCampaignId ?? ""}
                  onChange={(e) => {
                    if (e.target.value) onSelectCampaign(e.target.value);
                  }}
                  className="hidden h-8 max-w-[190px] rounded-lg border border-[#ececf2] bg-[#f7f7fb] px-2.5 text-xs font-medium text-[#1c1c2b] focus:border-[#7d1fa8] focus:outline-none sm:block"
                >
                  <option value="" disabled>
                    Select campaign...
                  </option>
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={onNewCampaign}
                title="Create new brief"
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#ececf2] bg-white px-2.5 text-xs font-semibold text-[#1c1c2b] hover:bg-[#f7f7fb]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">New</span>
              </button>

              {activeCampaignId && (
                <button
                  type="button"
                  onClick={onOpenAudit}
                  title="View audit log"
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#ececf2] bg-white px-2.5 text-xs font-semibold text-[#1c1c2b] hover:bg-[#f7f7fb]"
                >
                  <History className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Audit</span>
                </button>
              )}
            </>
          )}

          <div
            title={`Signed in as ${user.name} (${user.email})`}
            className="flex items-center rounded-lg border border-[#ececf2] bg-[#f7f7fb] p-0.5"
          >
            <button
              type="button"
              disabled={switchingRole}
              onClick={() => onSwitchRole("MARKETING")}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                user.role === "MARKETING"
                  ? "bg-[#5b2b74] text-white shadow-xs"
                  : "text-[#63657e] hover:text-[#1c1c2b]"
              }`}
            >
              Marketing
            </button>
            <button
              type="button"
              disabled={switchingRole}
              onClick={() => onSwitchRole("ADMISSIONS_ADVISOR")}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                user.role === "ADMISSIONS_ADVISOR"
                  ? "bg-amber-600 text-white shadow-xs"
                  : "text-[#63657e] hover:text-[#1c1c2b]"
              }`}
            >
              Advisor
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
