"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Save,
  Sparkles,
} from "lucide-react";
import type {
  AdCopyContent,
  LandingPageContent,
  RegistrationFormContent,
} from "@/lib/ai/interface";
import {
  AD_CHAR_LIMITS,
  checkAssetCompliance,
  type ComplianceViolation,
} from "@/lib/domain/compliance";
import { CHANNEL_BENCHMARKS } from "@/lib/domain/recommendations";
import type { CampaignAssetDTO, CampaignDTO } from "@/components/types";

interface Step3DraftsProps {
  campaign: CampaignDTO;
  onGenerateDrafts: () => Promise<void>;
  onSaveAsset: (assetId: string, content: unknown) => Promise<void>;
  onRegenerateAsset: (assetId: string) => Promise<void>;
  onApproveAsset: (assetId: string) => Promise<{
    ok: boolean;
    violations?: ComplianceViolation[];
  }>;
  loading: boolean;
}

function CharCounter({ value, limit }: { value: string; limit: number }) {
  const over = value.length > limit;
  return (
    <span
      className={`font-mono text-[11px] font-semibold ${
        over ? "text-red-600" : "text-slate-400"
      }`}
    >
      {value.length}/{limit}
    </span>
  );
}

function AssetCard({
  asset,
  channelLabel,
  isLaunched,
  onSaveAsset,
  onRegenerateAsset,
  onApproveAsset,
}: {
  asset: CampaignAssetDTO;
  channelLabel?: string;
  isLaunched: boolean;
  onSaveAsset: (assetId: string, content: unknown) => Promise<void>;
  onRegenerateAsset: (assetId: string) => Promise<void>;
  onApproveAsset: (assetId: string) => Promise<{
    ok: boolean;
    violations?: ComplianceViolation[];
  }>;
}) {
  const [draftContent, setDraftContent] = useState(asset.content);
  const [busy, setBusy] = useState(false);
  const [serverViolations, setServerViolations] = useState<
    ComplianceViolation[]
  >([]);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setDraftContent(asset.content);
    setDirty(false);
    setServerViolations([]);
  }, [asset.content, asset.version, asset.status]);

  const liveCompliance = checkAssetCompliance(
    asset.assetType === "AD_COPY"
      ? { assetType: "AD_COPY", content: draftContent as AdCopyContent }
      : asset.assetType === "LANDING_PAGE"
        ? {
            assetType: "LANDING_PAGE",
            content: draftContent as LandingPageContent,
          }
        : {
            assetType: "REGISTRATION_FORM",
            content: draftContent as RegistrationFormContent,
          }
  );

  const violations =
    serverViolations.length > 0 ? serverViolations : liveCompliance.violations;

  async function handleSave() {
    setBusy(true);
    setServerViolations([]);
    try {
      await onSaveAsset(asset.id, draftContent);
      setDirty(false);
    } finally {
      setBusy(false);
    }
  }

  async function handleRegenerate() {
    setBusy(true);
    setServerViolations([]);
    try {
      await onRegenerateAsset(asset.id);
      setDirty(false);
    } finally {
      setBusy(false);
    }
  }

  async function handleApprove() {
    setBusy(true);
    setServerViolations([]);
    try {
      if (dirty) {
        await onSaveAsset(asset.id, draftContent);
        setDirty(false);
      }
      const res = await onApproveAsset(asset.id);
      if (!res.ok && res.violations) {
        setServerViolations(res.violations);
      }
    } finally {
      setBusy(false);
    }
  }

  const title =
    asset.assetType === "AD_COPY"
      ? `Ad Copy — ${channelLabel ?? "Channel"}`
      : asset.assetType === "LANDING_PAGE"
        ? "Event Landing Page"
        : "Registration Form";

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
            v{asset.version}
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              asset.status === "APPROVED"
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-700"
            }`}
          >
            {asset.status}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {liveCompliance.passed ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Compliance Ready
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600">
              <AlertTriangle className="h-3.5 w-3.5" />
              {violations.length} Issue{violations.length === 1 ? "" : "s"}
            </span>
          )}
        </div>
      </div>

      {/* Asset-Specific Editor */}
      {asset.assetType === "AD_COPY" && (
        <AdCopyEditor
          content={draftContent as AdCopyContent}
          disabled={isLaunched || busy}
          onChange={(next) => {
            setDraftContent(next);
            setDirty(true);
            setServerViolations([]);
          }}
        />
      )}

      {asset.assetType === "LANDING_PAGE" && (
        <LandingPageEditor
          content={draftContent as LandingPageContent}
          disabled={isLaunched || busy}
          onChange={(next) => {
            setDraftContent(next);
            setDirty(true);
            setServerViolations([]);
          }}
        />
      )}

      {asset.assetType === "REGISTRATION_FORM" && (
        <RegistrationFormEditor
          content={draftContent as RegistrationFormContent}
          disabled={isLaunched || busy}
          onChange={(next) => {
            setDraftContent(next);
            setDirty(true);
            setServerViolations([]);
          }}
        />
      )}

      {/* Inline Compliance Violations */}
      {violations.length > 0 && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3">
          <p className="mb-1 text-xs font-bold text-red-800">
            Compliance Check Blocked:
          </p>
          <ul className="list-disc space-y-1 pl-4 text-xs text-red-700">
            {violations.map((v, idx) => (
              <li key={idx}>
                <span className="font-semibold">{v.field}:</span> {v.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {!isLaunched && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <p className="text-[11px] text-slate-400">
            {asset.status === "APPROVED"
              ? "Editing or regenerating an approved asset resets status to DRAFT."
              : "Save edits or run compliance checks to approve."}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleRegenerate}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Regenerate
            </button>
            <button
              type="button"
              disabled={busy || !dirty}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              Save Edit
            </button>
            <button
              type="button"
              disabled={busy || (asset.status === "APPROVED" && !dirty)}
              onClick={handleApprove}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Approve Asset
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function AdCopyEditor({
  content,
  disabled,
  onChange,
}: {
  content: AdCopyContent;
  disabled: boolean;
  onChange: (next: AdCopyContent) => void;
}) {
  switch (content.channelType) {
    case "GOOGLE_SEARCH":
      return (
        <div className="grid gap-3">
          <div>
            <div className="mb-1 flex justify-between">
              <label className="text-xs font-semibold text-slate-700">
                Headline
              </label>
              <CharCounter
                value={content.headline}
                limit={AD_CHAR_LIMITS.GOOGLE_SEARCH.headline}
              />
            </div>
            <input
              type="text"
              disabled={disabled}
              value={content.headline}
              onChange={(e) =>
                onChange({ ...content, headline: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <div className="mb-1 flex justify-between">
              <label className="text-xs font-semibold text-slate-700">
                Description
              </label>
              <CharCounter
                value={content.description}
                limit={AD_CHAR_LIMITS.GOOGLE_SEARCH.description}
              />
            </div>
            <textarea
              rows={2}
              disabled={disabled}
              value={content.description}
              onChange={(e) =>
                onChange({ ...content, description: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
      );

    case "LINKEDIN_ADS":
      return (
        <div className="grid gap-3">
          <div>
            <div className="mb-1 flex justify-between">
              <label className="text-xs font-semibold text-slate-700">
                Headline
              </label>
              <CharCounter
                value={content.headline}
                limit={AD_CHAR_LIMITS.LINKEDIN_ADS.headline}
              />
            </div>
            <input
              type="text"
              disabled={disabled}
              value={content.headline}
              onChange={(e) =>
                onChange({ ...content, headline: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <div className="mb-1 flex justify-between">
              <label className="text-xs font-semibold text-slate-700">
                Intro Text
              </label>
              <CharCounter
                value={content.introText}
                limit={AD_CHAR_LIMITS.LINKEDIN_ADS.introText}
              />
            </div>
            <textarea
              rows={2}
              disabled={disabled}
              value={content.introText}
              onChange={(e) =>
                onChange({ ...content, introText: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
      );

    case "META_ADS":
    case "RETARGETING":
      return (
        <div className="grid gap-3">
          <div>
            <div className="mb-1 flex justify-between">
              <label className="text-xs font-semibold text-slate-700">
                Headline
              </label>
              <CharCounter
                value={content.headline}
                limit={AD_CHAR_LIMITS[content.channelType].headline}
              />
            </div>
            <input
              type="text"
              disabled={disabled}
              value={content.headline}
              onChange={(e) =>
                onChange({ ...content, headline: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <div className="mb-1 flex justify-between">
              <label className="text-xs font-semibold text-slate-700">
                Primary Text
              </label>
              <CharCounter
                value={content.primaryText}
                limit={AD_CHAR_LIMITS[content.channelType].primaryText}
              />
            </div>
            <textarea
              rows={2}
              disabled={disabled}
              value={content.primaryText}
              onChange={(e) =>
                onChange({ ...content, primaryText: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
      );

    case "EMAIL_NURTURE":
      return (
        <div className="grid gap-3">
          <div>
            <div className="mb-1 flex justify-between">
              <label className="text-xs font-semibold text-slate-700">
                Subject Line
              </label>
              <CharCounter
                value={content.subject}
                limit={AD_CHAR_LIMITS.EMAIL_NURTURE.subject}
              />
            </div>
            <input
              type="text"
              disabled={disabled}
              value={content.subject}
              onChange={(e) =>
                onChange({ ...content, subject: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Email Body
            </label>
            <textarea
              rows={4}
              disabled={disabled}
              value={content.body}
              onChange={(e) => onChange({ ...content, body: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
      );

    case "ORGANIC_SOCIAL":
      return (
        <div className="grid gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Post Copy
            </label>
            <textarea
              rows={3}
              disabled={disabled}
              value={content.postText}
              onChange={(e) =>
                onChange({ ...content, postText: e.target.value })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
      );
  }
}

function LandingPageEditor({
  content,
  disabled,
  onChange,
}: {
  content: LandingPageContent;
  disabled: boolean;
  onChange: (next: LandingPageContent) => void;
}) {
  return (
    <div className="grid gap-3">
      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-700">
          Hero Headline
        </label>
        <input
          type="text"
          disabled={disabled}
          value={content.heroHeadline}
          onChange={(e) =>
            onChange({ ...content, heroHeadline: e.target.value })
          }
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-700">
          Hero Subheadline
        </label>
        <input
          type="text"
          disabled={disabled}
          value={content.heroSubheadline}
          onChange={(e) =>
            onChange({ ...content, heroSubheadline: e.target.value })
          }
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-700">
          Event Summary
        </label>
        <textarea
          rows={3}
          disabled={disabled}
          value={content.eventSummary}
          onChange={(e) =>
            onChange({ ...content, eventSummary: e.target.value })
          }
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
      </div>
    </div>
  );
}

function RegistrationFormEditor({
  content,
  disabled,
  onChange,
}: {
  content: RegistrationFormContent;
  disabled: boolean;
  onChange: (next: RegistrationFormContent) => void;
}) {
  function toggleField(fieldId: string) {
    onChange({
      ...content,
      fields: content.fields.map((f) =>
        f.id === fieldId ? { ...f, enabled: !f.enabled } : f
      ),
    });
  }

  function updateConsentText(fieldId: string, consentText: string) {
    onChange({
      ...content,
      fields: content.fields.map((f) =>
        f.id === fieldId ? { ...f, consentText } : f
      ),
    });
  }

  return (
    <div className="space-y-3">
      <div>
        <label className="mb-1 block text-xs font-semibold text-slate-700">
          Form Title
        </label>
        <input
          type="text"
          disabled={disabled}
          value={content.formTitle}
          onChange={(e) => onChange({ ...content, formTitle: e.target.value })}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
        <p className="text-xs font-semibold text-slate-700">
          Form Fields (toggle Email Consent to test CAN-SPAM / TCPA check)
        </p>
        {content.fields.map((field) => {
          const isConsent = field.type === "consent" || field.isEmailConsent;
          return (
            <div
              key={field.id}
              className="rounded-md border border-slate-200 bg-white p-2.5"
            >
              <label className="flex items-center justify-between gap-2 text-xs font-medium text-slate-800">
                <span>
                  {field.label}{" "}
                  <span className="font-mono text-[10px] text-slate-400">
                    ({field.type})
                  </span>
                </span>
                <input
                  type="checkbox"
                  disabled={disabled}
                  checked={field.enabled}
                  onChange={() => toggleField(field.id)}
                  className="h-4 w-4 rounded border-slate-300"
                />
              </label>
              {isConsent && (
                <textarea
                  rows={2}
                  disabled={disabled || !field.enabled}
                  value={field.consentText ?? ""}
                  onChange={(e) => updateConsentText(field.id, e.target.value)}
                  placeholder="Required email consent copy..."
                  className="mt-2 w-full rounded border border-slate-300 px-2 py-1 text-xs disabled:bg-slate-100"
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function Step3Drafts({
  campaign,
  onGenerateDrafts,
  onSaveAsset,
  onRegenerateAsset,
  onApproveAsset,
  loading,
}: Step3DraftsProps) {
  const channelMap = new Map(
    campaign.channels.map((c) => [
      c.id,
      CHANNEL_BENCHMARKS[c.channelType]?.label ?? c.channelType,
    ])
  );
  const isLaunched = campaign.status === "LAUNCHED";
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(
    campaign.assets[0]?.id ?? null
  );

  useEffect(() => {
    if (
      campaign.assets.length > 0 &&
      !campaign.assets.some((a) => a.id === selectedAssetId)
    ) {
      setSelectedAssetId(campaign.assets[0].id);
    }
  }, [campaign.assets, selectedAssetId]);

  const activeAsset =
    campaign.assets.find((a) => a.id === selectedAssetId) ??
    campaign.assets[0] ??
    null;

  const approvedCount = campaign.assets.filter(
    (a) => a.status === "APPROVED"
  ).length;

  function getAssetTabLabel(asset: CampaignAssetDTO): string {
    if (asset.assetType === "AD_COPY") {
      return (
        (asset.channelOptionId
          ? channelMap.get(asset.channelOptionId)
          : undefined) ?? "Ad Copy"
      );
    }
    return asset.assetType === "LANDING_PAGE"
      ? "Landing Page"
      : "Registration Form";
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#ececf2] bg-white p-5 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg font-bold text-[#1c1c2b]">
              Step 3: Drafts & Compliance Checks
            </h2>
            {campaign.assets.length > 0 && (
              <span className="rounded-full bg-[#f4e9fb] px-2.5 py-0.5 text-xs font-semibold text-[#5b2b74]">
                {approvedCount}/{campaign.assets.length} Approved
              </span>
            )}
          </div>
          <p className="mt-0.5 text-sm text-[#63657e]">
            Select an asset below to edit, check compliance, and approve.
          </p>
        </div>

        {!isLaunched && (
          <button
            type="button"
            disabled={loading || campaign.status === "BRIEF_CREATED"}
            onClick={onGenerateDrafts}
            className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#5b2b74] to-[#7d1fa8] px-4 py-2 text-sm font-semibold text-white shadow-xs hover:from-[#4b2360] hover:to-[#6a1990] disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {campaign.assets.length > 0
              ? "Regenerate All Drafts"
              : "Generate All Drafts"}
          </button>
        )}
      </div>

      {campaign.assets.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-[#63657e]">
          {campaign.status === "BRIEF_CREATED"
            ? "Approve your Channel Plan in Step 2 first, then generate drafts here."
            : 'Click "Generate All Drafts" above to create ad copy, landing page, and registration form assets.'}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#ececf2] bg-white p-2 shadow-xs">
            {campaign.assets.map((asset) => {
              const isSelected = activeAsset?.id === asset.id;
              const isApproved = asset.status === "APPROVED";
              return (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => setSelectedAssetId(asset.id)}
                  className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    isSelected
                      ? "bg-[#5b2b74] text-white shadow-xs"
                      : "bg-[#f7f7fb] text-[#63657e] hover:bg-[#f4e9fb] hover:text-[#5b2b74]"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      isApproved ? "bg-emerald-400" : "bg-amber-400"
                    }`}
                  />
                  {getAssetTabLabel(asset)}
                </button>
              );
            })}
          </div>

          {activeAsset && (
            <AssetCard
              key={activeAsset.id}
              asset={activeAsset}
              channelLabel={
                activeAsset.channelOptionId
                  ? channelMap.get(activeAsset.channelOptionId)
                  : undefined
              }
              isLaunched={isLaunched}
              onSaveAsset={onSaveAsset}
              onRegenerateAsset={onRegenerateAsset}
              onApproveAsset={onApproveAsset}
            />
          )}
        </div>
      )}
    </div>
  );
}
