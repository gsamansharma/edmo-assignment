import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { recordAuditLog } from "@/lib/audit";
import { requireMarketingRole } from "@/lib/auth/rbac";
import { prisma } from "@/lib/db";
import { evaluateLaunchReadiness } from "@/lib/domain/state-machine";

function slugifyTitle(title: string, id: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `${base || "event"}-${id.slice(-6)}`;
}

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

  const readiness = evaluateLaunchReadiness(
    campaign.status,
    campaign.channels,
    campaign.assets
  );

  if (!readiness.ready) {
    return NextResponse.json(
      {
        error: "Launch blocked: not all required assets are approved and compliant.",
        details: readiness.errors,
        complianceFailures: readiness.complianceFailures,
      },
      { status: 409 }
    );
  }

  const approvedChannels = campaign.channels.filter((c) => c.isApproved);
  const channelSummary = approvedChannels.map((c) => ({
    channelType: c.channelType,
    budget: c.budget,
    estimatedRegistrations: c.estimatedRegistrations,
  }));

  const liveUrl = `connected.example.edu/events/${slugifyTitle(campaign.title, campaign.id)}`;
  const launchedAt = new Date();

  const [, launchRecord] = await prisma.$transaction([
    prisma.campaign.update({
      where: { id },
      data: {
        status: "LAUNCHED",
        launchedAt,
      },
    }),
    prisma.launchRecord.create({
      data: {
        campaignId: id,
        channelSummary: channelSummary as unknown as Prisma.InputJsonValue,
        liveUrl,
        launchedBy: auth.user.email,
        launchedAt,
      },
    }),
  ]);

  await recordAuditLog({
    campaignId: id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "CAMPAIGN_LAUNCHED",
    entityType: "Campaign",
    entityId: id,
    metadata: {
      liveUrl,
      channelSummary: channelSummary as unknown as Prisma.InputJsonValue,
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

  return NextResponse.json({ campaign: updated, launchRecord });
}
