import type { AssetStatus, AssetType, CampaignStatus, ChannelType } from "@prisma/client";
import {
  checkAssetCompliance,
  type AssetComplianceInput,
  type ComplianceViolation,
} from "@/lib/domain/compliance";
import type {
  AdCopyContent,
  LandingPageContent,
  RegistrationFormContent,
} from "@/lib/ai/interface";

const ALLOWED_CAMPAIGN_TRANSITIONS: Record<CampaignStatus, CampaignStatus[]> = {
  BRIEF_CREATED: ["PLAN_APPROVED"],
  PLAN_APPROVED: ["DRAFTS_IN_REVIEW"],
  DRAFTS_IN_REVIEW: ["LAUNCHED"],
  LAUNCHED: [],
};

export function canTransitionCampaign(
  from: CampaignStatus,
  to: CampaignStatus
): boolean {
  return ALLOWED_CAMPAIGN_TRANSITIONS[from].includes(to);
}

/**
 * Editing or regenerating an already-APPROVED asset always reverts it to DRAFT
 * so stale approvals can never slip through to launch.
 */
export function resolveAssetStatusAfterMutation(
  _currentStatus: AssetStatus
): AssetStatus {
  return "DRAFT";
}

export interface LaunchAssetInput {
  id: string;
  assetType: AssetType;
  channelOptionId: string | null;
  status: AssetStatus;
  content: unknown;
}

export interface LaunchChannelInput {
  id: string;
  channelType: ChannelType;
  isApproved: boolean;
}

export interface LaunchReadinessResult {
  ready: boolean;
  errors: string[];
  complianceFailures: Array<{
    assetId: string;
    assetType: AssetType;
    violations: ComplianceViolation[];
  }>;
}

export function evaluateLaunchReadiness(
  campaignStatus: CampaignStatus,
  channels: LaunchChannelInput[],
  assets: LaunchAssetInput[]
): LaunchReadinessResult {
  const errors: string[] = [];
  const complianceFailures: LaunchReadinessResult["complianceFailures"] = [];

  if (campaignStatus === "LAUNCHED") {
    errors.push("Campaign is already launched.");
  } else if (campaignStatus !== "DRAFTS_IN_REVIEW") {
    errors.push(
      `Campaign must be in DRAFTS_IN_REVIEW before launch (current: ${campaignStatus}).`
    );
  }

  const approvedChannels = channels.filter((c) => c.isApproved);
  if (approvedChannels.length === 0) {
    errors.push("At least one approved channel is required before launch.");
  }

  // Verify 1 approved AD_COPY per approved channel
  for (const channel of approvedChannels) {
    const channelAd = assets.find(
      (a) => a.assetType === "AD_COPY" && a.channelOptionId === channel.id
    );
    if (!channelAd) {
      errors.push(`Missing ad copy asset for channel ${channel.channelType}.`);
    } else if (channelAd.status !== "APPROVED") {
      errors.push(
        `Ad copy for ${channel.channelType} is still ${channelAd.status} and must be APPROVED.`
      );
    }
  }

  // Verify LANDING_PAGE
  const landingPage = assets.find((a) => a.assetType === "LANDING_PAGE");
  if (!landingPage) {
    errors.push("Missing landing page asset.");
  } else if (landingPage.status !== "APPROVED") {
    errors.push(
      `Landing page is still ${landingPage.status} and must be APPROVED.`
    );
  }

  // Verify REGISTRATION_FORM
  const registrationForm = assets.find(
    (a) => a.assetType === "REGISTRATION_FORM"
  );
  if (!registrationForm) {
    errors.push("Missing registration form asset.");
  } else if (registrationForm.status !== "APPROVED") {
    errors.push(
      `Registration form is still ${registrationForm.status} and must be APPROVED.`
    );
  }

  // Defensive re-check of compliance rules on all required assets
  const requiredAssets = [
    ...approvedChannels
      .map((c) =>
        assets.find(
          (a) => a.assetType === "AD_COPY" && a.channelOptionId === c.id
        )
      )
      .filter((a): a is LaunchAssetInput => Boolean(a)),
    landingPage,
    registrationForm,
  ].filter((a): a is LaunchAssetInput => Boolean(a));

  for (const asset of requiredAssets) {
    const complianceInput = toComplianceInput(asset);
    const result = checkAssetCompliance(complianceInput);
    if (!result.passed) {
      complianceFailures.push({
        assetId: asset.id,
        assetType: asset.assetType,
        violations: result.violations,
      });
      errors.push(
        `Compliance check failed for ${asset.assetType} (${asset.id}): ${result.violations
          .map((v) => v.message)
          .join("; ")}`
      );
    }
  }

  return {
    ready: errors.length === 0 && complianceFailures.length === 0,
    errors,
    complianceFailures,
  };
}

function toComplianceInput(asset: LaunchAssetInput): AssetComplianceInput {
  switch (asset.assetType) {
    case "AD_COPY":
      return {
        assetType: "AD_COPY",
        content: asset.content as AdCopyContent,
      };
    case "LANDING_PAGE":
      return {
        assetType: "LANDING_PAGE",
        content: asset.content as LandingPageContent,
      };
    case "REGISTRATION_FORM":
      return {
        assetType: "REGISTRATION_FORM",
        content: asset.content as RegistrationFormContent,
      };
  }
}
