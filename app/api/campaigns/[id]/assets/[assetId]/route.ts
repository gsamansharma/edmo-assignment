import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { getContentGenerator, type CampaignBrief } from "@/lib/ai";
import { recordAuditLog } from "@/lib/audit";
import { requireMarketingRole } from "@/lib/auth/rbac";
import { prisma } from "@/lib/db";
import { resolveAssetStatusAfterMutation } from "@/lib/domain/state-machine";

const EditAssetSchema = z.object({
  content: z.record(z.string(), z.unknown()),
});

export async function PATCH(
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

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = EditAssetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation error", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const asset = await prisma.campaignAsset.findFirst({
    where: { id: assetId, campaignId: id },
    include: { campaign: true },
  });

  if (!asset) {
    return NextResponse.json({ error: "Asset not found" }, { status: 404 });
  }

  if (asset.campaign.status === "LAUNCHED") {
    return NextResponse.json(
      { error: "Cannot edit assets of a launched campaign." },
      { status: 409 }
    );
  }

  const previousStatus = asset.status;
  const nextStatus = resolveAssetStatusAfterMutation(asset.status);

  const updatedAsset = await prisma.campaignAsset.update({
    where: { id: assetId },
    data: {
      content: parsed.data.content as Prisma.InputJsonValue,
      status: nextStatus,
      version: asset.version + 1,
    },
  });

  await recordAuditLog({
    campaignId: id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "ASSET_EDITED",
    entityType: "CampaignAsset",
    entityId: assetId,
    metadata: {
      assetType: asset.assetType,
      previousStatus,
      newStatus: nextStatus,
      version: updatedAsset.version,
    },
  });

  return NextResponse.json({ asset: updatedAsset });
}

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
    include: { campaign: true, channelOption: true },
  });

  if (!asset) {
    return NextResponse.json({ error: "Asset not found" }, { status: 404 });
  }

  if (asset.campaign.status === "LAUNCHED") {
    return NextResponse.json(
      { error: "Cannot regenerate assets of a launched campaign." },
      { status: 409 }
    );
  }

  const brief: CampaignBrief = {
    eventType: asset.campaign.eventType,
    program: asset.campaign.program,
    title: asset.campaign.title,
    eventDateTime: asset.campaign.eventDateTime.toISOString(),
    audience: asset.campaign.audience,
    registrationGoal: asset.campaign.registrationGoal,
    paidBudget: asset.campaign.paidBudget,
  };

  const generator = getContentGenerator();
  const nextVersion = asset.version + 1;
  let newContent: unknown;

  if (asset.assetType === "AD_COPY" && asset.channelOption) {
    newContent = await generator.generateAdCopy(
      brief,
      asset.channelOption.channelType,
      nextVersion
    );
  } else if (asset.assetType === "LANDING_PAGE") {
    newContent = await generator.generateLandingPage(brief, nextVersion);
  } else {
    newContent = await generator.generateRegistrationForm(brief);
  }

  const previousStatus = asset.status;
  const nextStatus = resolveAssetStatusAfterMutation(asset.status);

  const updatedAsset = await prisma.campaignAsset.update({
    where: { id: assetId },
    data: {
      content: newContent as Prisma.InputJsonValue,
      status: nextStatus,
      version: nextVersion,
    },
  });

  await recordAuditLog({
    campaignId: id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "ASSET_REGENERATED",
    entityType: "CampaignAsset",
    entityId: assetId,
    metadata: {
      assetType: asset.assetType,
      previousStatus,
      newStatus: nextStatus,
      version: nextVersion,
    },
  });

  return NextResponse.json({ asset: updatedAsset });
}
