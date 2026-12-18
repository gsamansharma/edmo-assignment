import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { getContentGenerator, type CampaignBrief } from "@/lib/ai";
import { recordAuditLog } from "@/lib/audit";
import { requireMarketingRole } from "@/lib/auth/rbac";
import { prisma } from "@/lib/db";
import { canTransitionCampaign } from "@/lib/domain/state-machine";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireMarketingRole(req, {
    campaignId: id,
    entityType: "Campaign",
    entityId: id,
  });
  if (!auth.authorized) return auth.response;

  const campaign = await prisma.campaign.findUnique({
    where: { id },
    include: { channels: true, assets: true },
  });

  if (!campaign) {
    return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
  }

  if (
    campaign.status !== "PLAN_APPROVED" &&
    campaign.status !== "DRAFTS_IN_REVIEW" &&
    !canTransitionCampaign(campaign.status, "DRAFTS_IN_REVIEW")
  ) {
    return NextResponse.json(
      {
        error: `Approve the channel plan before generating drafts (current status: ${campaign.status}).`,
      },
      { status: 409 }
    );
  }

  const approvedChannels = campaign.channels.filter((c) => c.isApproved);
  if (approvedChannels.length === 0) {
    return NextResponse.json(
      { error: "No approved channels found for this campaign." },
      { status: 400 }
    );
  }

  const brief: CampaignBrief = {
    eventType: campaign.eventType,
    program: campaign.program,
    title: campaign.title,
    eventDateTime: campaign.eventDateTime.toISOString(),
    audience: campaign.audience,
    registrationGoal: campaign.registrationGoal,
    paidBudget: campaign.paidBudget,
  };

  const generator = getContentGenerator();

  const adCopies = await Promise.all(
    approvedChannels.map(async (channel) => ({
      channelOptionId: channel.id,
      content: await generator.generateAdCopy(brief, channel.channelType, 0),
    }))
  );
  const landingPage = await generator.generateLandingPage(brief, 0);
  const registrationForm = await generator.generateRegistrationForm(brief);

  // Replace existing draft set cleanly if re-invoked during review
  await prisma.$transaction([
    prisma.campaignAsset.deleteMany({ where: { campaignId: id } }),
    ...adCopies.map((ad) =>
      prisma.campaignAsset.create({
        data: {
          campaignId: id,
          channelOptionId: ad.channelOptionId,
          assetType: "AD_COPY",
          content: ad.content as unknown as Prisma.InputJsonValue,
          status: "DRAFT",
          version: 1,
        },
      })
    ),
    prisma.campaignAsset.create({
      data: {
        campaignId: id,
        channelOptionId: null,
        assetType: "LANDING_PAGE",
        content: landingPage as unknown as Prisma.InputJsonValue,
        status: "DRAFT",
        version: 1,
      },
    }),
    prisma.campaignAsset.create({
      data: {
        campaignId: id,
        channelOptionId: null,
        assetType: "REGISTRATION_FORM",
        content: registrationForm as unknown as Prisma.InputJsonValue,
        status: "DRAFT",
        version: 1,
      },
    }),
    prisma.campaign.update({
      where: { id },
      data: { status: "DRAFTS_IN_REVIEW" },
    }),
  ]);

  await recordAuditLog({
    campaignId: id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "DRAFTS_GENERATED",
    entityType: "Campaign",
    entityId: id,
    metadata: {
      assetCount: adCopies.length + 2,
      channels: approvedChannels.map((c) => c.channelType),
    },
  });

  const updated = await prisma.campaign.findUnique({
    where: { id },
    include: {
      channels: { orderBy: { channelType: "asc" } },
      assets: { orderBy: { assetType: "asc" } },
      launchRecord: true,
      auditLogs: { orderBy: { createdAt: "desc" } },
    },
  });

  return NextResponse.json({ campaign: updated });
}
