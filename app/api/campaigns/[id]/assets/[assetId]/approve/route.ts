import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import type {
  AdCopyContent,
  LandingPageContent,
  RegistrationFormContent,
} from "@/lib/ai";
import { recordAuditLog } from "@/lib/audit";
import { requireMarketingRole } from "@/lib/auth/rbac";
import { prisma } from "@/lib/db";
import { checkAssetCompliance } from "@/lib/domain/compliance";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string; assetId: string }> }
) {
  const { id, assetId } = await context.params;
  const auth = await requireMarketingRole(req, {
    campaignId: id,
    entityType: "CampaignAsset",
    entityId: assetId,
  });
  if (!auth.authorized) return auth.response;

  const asset = await prisma.campaignAsset.findFirst({
    where: { id: assetId, campaignId: id },
    include: { campaign: true },
  });

  if (!asset) {
    return NextResponse.json({ error: "Asset not found" }, { status: 404 });
  }

  if (asset.campaign.status === "LAUNCHED") {
    return NextResponse.json(
      { error: "Campaign is already launched." },
      { status: 409 }
    );
  }

  const compliance = checkAssetCompliance(
    asset.assetType === "AD_COPY"
      ? { assetType: "AD_COPY", content: asset.content as unknown as AdCopyContent }
      : asset.assetType === "LANDING_PAGE"
        ? {
            assetType: "LANDING_PAGE",
            content: asset.content as unknown as LandingPageContent,
          }
        : {
            assetType: "REGISTRATION_FORM",
            content: asset.content as unknown as RegistrationFormContent,
          }
  );

  if (!compliance.passed) {
    await recordAuditLog({
      campaignId: id,
      actorEmail: auth.user.email,
      actorRole: auth.user.role,
      action: "APPROVAL_BLOCKED",
      entityType: "CampaignAsset",
      entityId: assetId,
      metadata: {
        assetType: asset.assetType,
        violations: compliance.violations as unknown as Prisma.InputJsonValue,
      },
    });

    return NextResponse.json(
      {
        error: "Compliance check failed",
        violations: compliance.violations,
      },
      { status: 422 }
    );
  }

  const approvedAsset = await prisma.campaignAsset.update({
    where: { id: assetId },
    data: { status: "APPROVED" },
  });

  await recordAuditLog({
    campaignId: id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "ASSET_APPROVED",
    entityType: "CampaignAsset",
    entityId: assetId,
    metadata: {
      assetType: asset.assetType,
      version: approvedAsset.version,
    },
  });

  return NextResponse.json({ asset: approvedAsset, compliance });
}
