"use client";

import { useCallback, useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";
import type { UserRole } from "@prisma/client";
import type { ParsedChatAction } from "@/app/api/chat/route";
import { AuditDrawer } from "@/components/AuditDrawer";
import { ChatPanel } from "@/components/ChatPanel";
import { Step1Brief } from "@/components/Step1Brief";
import { Step2Plan } from "@/components/Step2Plan";
import { Step3Drafts } from "@/components/Step3Drafts";
import { Step4Launch } from "@/components/Step4Launch";
import { TopBar } from "@/components/TopBar";
import type { CampaignDTO, SessionUserDTO } from "@/components/types";
import type { ComplianceViolation } from "@/lib/domain/compliance";

interface WorkspaceProps {
  initialUser: SessionUserDTO;
}

type StepIndex = 1 | 2 | 3 | 4;

const STEPS: Array<{ step: StepIndex; label: string }> = [
  { step: 1, label: "1. Brief" },
  { step: 2, label: "2. Plan" },
  { step: 3, label: "3. Drafts & Checks" },
  { step: 4, label: "4. Launch" },
];

export function Workspace({ initialUser }: WorkspaceProps) {
  const [user, setUser] = useState<SessionUserDTO>(initialUser);
  const [campaigns, setCampaigns] = useState<CampaignDTO[]>([]);
  const [activeCampaign, setActiveCampaign] = useState<CampaignDTO | null>(
    null
  );
  const [step, setStep] = useState<StepIndex>(1);
  const [loading, setLoading] = useState(false);
  const [switchingRole, setSwitchingRole] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const loadCampaignDetail = useCallback(
    async (id: string, autoNavigate = false) => {
      const res = await fetch(`/api/campaigns/${id}`);
      if (!res.ok) return;
      const data = (await res.json()) as { campaign: CampaignDTO };
      setActiveCampaign(data.campaign);

      if (autoNavigate) {
        if (data.campaign.status === "BRIEF_CREATED") setStep(2);
        else if (
          data.campaign.status === "PLAN_APPROVED" ||
          data.campaign.status === "DRAFTS_IN_REVIEW"
        ) {
          setStep(3);
        } else if (data.campaign.status === "LAUNCHED") {
          setStep(4);
        }
      }
    },
    []
  );

  const loadCampaignList = useCallback(
    async (selectFirst = false) => {
      setGlobalError(null);
      const res = await fetch("/api/campaigns");
      if (res.status === 403) {
        setCampaigns([]);
        setActiveCampaign(null);
        return;
      }
      if (!res.ok) {
        setGlobalError("Failed to load campaigns (check database connection).");
        return;
      }
      const data = (await res.json()) as { campaigns: CampaignDTO[] };
      setCampaigns(data.campaigns);
      if (selectFirst && data.campaigns.length > 0) {
        await loadCampaignDetail(data.campaigns[0].id, true);
      }
    },
    [loadCampaignDetail]
  );

  useEffect(() => {
    if (user.role === "MARKETING") {
      void loadCampaignList(true);
    }
  }, [user.role, loadCampaignList]);

  async function handleSwitchRole(role: UserRole) {
    setSwitchingRole(true);
    setGlobalError(null);
    try {
      const res = await fetch("/api/auth/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const data = (await res.json()) as { user: SessionUserDTO };
      setUser(data.user);
      if (data.user.role === "MARKETING") {
        await loadCampaignList(true);
      } else {
        setCampaigns([]);
        setActiveCampaign(null);
      }
    } finally {
      setSwitchingRole(false);
    }
  }

  async function handleCreateCampaign(brief: {
    eventType: string;
    program: string;
    title: string;
    eventDateTime: string;
    audience: string;
    registrationGoal: number;
    paidBudget: number;
  }) {
    setLoading(true);
    try {
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(brief),
      });
      const data = (await res.json()) as {
        campaign?: CampaignDTO;
        error?: string;
      };
      if (!res.ok || !data.campaign) {
        throw new Error(data.error ?? "Failed to create campaign");
      }
      setActiveCampaign(data.campaign);
      setCampaigns((prev) => [data.campaign!, ...prev]);
      setStep(2);
    } finally {
      setLoading(false);
    }
  }

  async function handleSavePlan(
    channels: Array<{ id: string; isSelected: boolean; budget: number }>
  ) {
    if (!activeCampaign) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/campaigns/${activeCampaign.id}/recommendations`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channels }),
        }
      );
      const data = (await res.json()) as {
        campaign?: CampaignDTO;
        error?: string;
      };
      if (!res.ok || !data.campaign) {
        throw new Error(data.error ?? "Failed to update plan");
      }
      await loadCampaignDetail(activeCampaign.id);
    } finally {
      setLoading(false);
    }
  }

  async function handleApprovePlan() {
    if (!activeCampaign) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/campaigns/${activeCampaign.id}/recommendations`,
        { method: "POST" }
      );
      const data = (await res.json()) as {
        campaign?: CampaignDTO;
        error?: string;
      };
      if (!res.ok || !data.campaign) {
        throw new Error(data.error ?? "Failed to approve plan");
      }
      setActiveCampaign(data.campaign);
      setStep(3);
    } finally {
      setLoading(false);
    }
  }

  async function handleGenerateDrafts() {
    if (!activeCampaign) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/campaigns/${activeCampaign.id}/drafts/generate`,
        { method: "POST" }
      );
      const data = (await res.json()) as {
        campaign?: CampaignDTO;
        error?: string;
      };
      if (!res.ok || !data.campaign) {
        throw new Error(data.error ?? "Failed to generate drafts");
      }
      setActiveCampaign(data.campaign);
      setStep(3);
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveAsset(assetId: string, content: unknown) {
    if (!activeCampaign) return;
    const res = await fetch(
      `/api/campaigns/${activeCampaign.id}/assets/${assetId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      }
    );
    if (res.ok) {
      await loadCampaignDetail(activeCampaign.id);
    }
  }

  async function handleRegenerateAsset(assetId: string) {
    if (!activeCampaign) return;
    const res = await fetch(
      `/api/campaigns/${activeCampaign.id}/assets/${assetId}`,
      { method: "POST" }
    );
    if (res.ok) {
      await loadCampaignDetail(activeCampaign.id);
    }
  }

  async function handleApproveAsset(assetId: string): Promise<{
    ok: boolean;
    violations?: ComplianceViolation[];
  }> {
    if (!activeCampaign) return { ok: false };
    const res = await fetch(
      `/api/campaigns/${activeCampaign.id}/assets/${assetId}/approve`,
      { method: "POST" }
    );
    const data = (await res.json()) as {
      violations?: ComplianceViolation[];
    };
    await loadCampaignDetail(activeCampaign.id);
    if (!res.ok) {
      return { ok: false, violations: data.violations };
    }
    return { ok: true };
  }

  async function handleLaunch(): Promise<{ ok: boolean; details?: string[] }> {
    if (!activeCampaign) return { ok: false };
    setLoading(true);
    try {
      const res = await fetch(`/api/campaigns/${activeCampaign.id}/launch`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        campaign?: CampaignDTO;
        details?: string[];
        error?: string;
      };
      if (!res.ok) {
        return {
          ok: false,
          details: data.details ?? [data.error ?? "Launch blocked"],
        };
      }
      if (data.campaign) {
        setActiveCampaign(data.campaign);
        setStep(4);
      }
      return { ok: true };
    } finally {
      setLoading(false);
    }
  }

  async function handleChatAction(action: ParsedChatAction) {
    if (action.intent === "CREATE_BRIEF" && action.brief) {
      await handleCreateCampaign(action.brief);
    } else if (action.intent === "APPROVE_PLAN") {
      await handleApprovePlan();
    } else if (action.intent === "GENERATE_DRAFTS") {
      await handleGenerateDrafts();
    } else if (action.intent === "LAUNCH_CAMPAIGN") {
      const res = await handleLaunch();
      if (!res.ok) {
        throw new Error(res.details?.join("; ") ?? "Launch blocked");
      }
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f7fb]">
      <TopBar
        user={user}
        campaigns={campaigns}
        activeCampaignId={activeCampaign?.id ?? null}
        onSelectCampaign={(id) => void loadCampaignDetail(id, true)}
        onNewCampaign={() => {
          setActiveCampaign(null);
          setStep(1);
        }}
        onSwitchRole={(r) => void handleSwitchRole(r)}
        onOpenAudit={() => setAuditOpen(true)}
        switchingRole={switchingRole}
      />

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        {user.role === "ADMISSIONS_ADVISOR" ? (
          <div className="mx-auto mt-10 max-w-xl rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700">
              <ShieldAlert className="h-7 w-7" />
            </div>
            <h1 className="mt-4 text-xl font-bold text-slate-900">
              Access Restricted
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              You are signed in as <strong>{user.name}</strong> (
              <code>{user.role}</code>). Campaign planning, budget allocation,
              compliance approvals, and launching are restricted to the{" "}
              <strong>MARKETING</strong> role.
            </p>
            <p className="mt-3 rounded-lg bg-slate-50 p-3 font-mono text-xs text-slate-600">
              All /api/campaigns/* endpoints enforce HTTP 403 Forbidden +
              ACCESS_DENIED audit logging for ADMISSIONS_ADVISOR.
            </p>
            <button
              type="button"
              onClick={() => void handleSwitchRole("MARKETING")}
              className="mt-5 rounded-lg bg-[#5b2b74] px-4 py-2 text-sm font-semibold text-white hover:bg-[#7d1fa8]"
            >
              Switch to Maya Chen (Marketing Manager)
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {globalError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {globalError}
              </div>
            )}

            {/* 4-Step Guided Stepper */}
            <nav className="grid grid-cols-2 gap-2 rounded-xl border border-[#ececf2] bg-white p-1.5 shadow-xs sm:grid-cols-4">
              {STEPS.map((s) => {
                const disabled = s.step > 1 && !activeCampaign;
                const active = step === s.step;
                return (
                  <button
                    key={s.step}
                    type="button"
                    disabled={disabled}
                    onClick={() => setStep(s.step)}
                    className={`rounded-lg px-3 py-2 text-xs font-bold transition ${
                      active
                        ? "bg-gradient-to-r from-[#5b2b74] to-[#7d1fa8] text-white shadow-xs"
                        : "text-[#63657e] hover:bg-[#f4e9fb]/60 hover:text-[#5b2b74] disabled:opacity-40"
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </nav>

            {/* Collapsible Copilot Bar */}
            <ChatPanel
              hasActiveCampaign={Boolean(activeCampaign)}
              onExecuteAction={handleChatAction}
            />

            {step === 1 && (
              <Step1Brief
                onCreateCampaign={handleCreateCampaign}
                loading={loading}
              />
            )}

            {step === 2 && activeCampaign && (
              <Step2Plan
                campaign={activeCampaign}
                onSavePlan={handleSavePlan}
                onApprovePlan={handleApprovePlan}
                loading={loading}
              />
            )}

            {step === 3 && activeCampaign && (
              <Step3Drafts
                campaign={activeCampaign}
                onGenerateDrafts={handleGenerateDrafts}
                onSaveAsset={handleSaveAsset}
                onRegenerateAsset={handleRegenerateAsset}
                onApproveAsset={handleApproveAsset}
                loading={loading}
              />
            )}

            {step === 4 && activeCampaign && (
              <Step4Launch
                campaign={activeCampaign}
                onLaunch={handleLaunch}
                loading={loading}
              />
            )}
          </div>
        )}
      </main>

      <AuditDrawer
        open={auditOpen}
        onClose={() => setAuditOpen(false)}
        logs={activeCampaign?.auditLogs ?? []}
      />
    </div>
  );
}
