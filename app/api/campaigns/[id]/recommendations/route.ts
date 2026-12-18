import { NextResponse } from "next/server";
import { z } from "zod";
import { recordAuditLog } from "@/lib/audit";
import { requireMarketingRole } from "@/lib/auth/rbac";
import { prisma } from "@/lib/db";
import {
  calculateEstimatedRegistrations,
  CHANNEL_BENCHMARKS,
  computePlanSummary,
} from "@/lib/domain/recommendations";
import { canTransitionCampaign } from "@/lib/domain/state-machine";

const UpdateRecommendationsSchema = z.object({
  channels: z
    .array(
      z.object({
        id: z.string().min(1),
        isSelected: z.boolean(),
        budget: z.coerce.number().int().min(0),
      })
    )
    .min(1),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireMarketingRole(req, {
    campaignId: id,
    entityType: "ChannelOption",
    entityId: id,
  });
  if (!auth.authorized) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = UpdateRecommendationsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation error", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const campaign = await prisma.campaign.findUnique({
    where: { id },
    include: { channels: true },
  });

  if (!campaign) {
    return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
  }

  if (campaign.status === "LAUNCHED") {
    return NextResponse.json(
      { error: "Cannot modify channel plan of a launched campaign." },
      { status: 409 }
    );
  }

  const existingById = new Map(campaign.channels.map((c) => [c.id, c]));

  await prisma.$transaction(
    parsed.data.channels.map((item) => {
      const existing = existingById.get(item.id);
      if (!existing) {
        throw new Error(`Channel ${item.id} does not belong to campaign ${id}`);
      }
      const isPaid = CHANNEL_BENCHMARKS[existing.channelType].isPaid;
      const effectiveBudget = isPaid ? item.budget : 0;
      const estimatedRegistrations = calculateEstimatedRegistrations(
        existing.channelType,
        effectiveBudget,
        existing.cpr
      );

      return prisma.channelOption.update({
        where: { id: item.id },
        data: {
          isSelected: item.isSelected,
          budget: effectiveBudget,
          estimatedRegistrations,
        },
      });
    })
  );

  const updated = await prisma.campaign.findUnique({
    where: { id },
    include: { channels: { orderBy: { channelType: "asc" } } },
  });

  const summary = computePlanSummary(
    updated!.channels,
    updated!.paidBudget,
    updated!.registrationGoal
  );

  return NextResponse.json({ campaign: updated, summary });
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
    include: { channels: true },
  });

  if (!campaign) {
    return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
  }

  if (
    campaign.status !== "BRIEF_CREATED" &&
    !canTransitionCampaign(campaign.status, "PLAN_APPROVED")
  ) {
    return NextResponse.json(
      {
        error: `Plan cannot be approved from status ${campaign.status}.`,
      },
      { status: 409 }
    );
  }

  const selectedChannels = campaign.channels.filter((c) => c.isSelected);
  if (selectedChannels.length === 0) {
    return NextResponse.json(
      { error: "Select at least one channel before approving the plan." },
      { status: 400 }
    );
  }

  const summary = computePlanSummary(
    campaign.channels,
    campaign.paidBudget,
    campaign.registrationGoal
  );

  if (summary.isOverBudget) {
    return NextResponse.json(
      {
        error: `Allocated paid budget ($${summary.totalAllocatedBudget}) exceeds campaign paid budget ($${summary.paidBudgetLimit}).`,
      },
      { status: 400 }
    );
  }

  await prisma.$transaction([
    ...campaign.channels.map((c) =>
      prisma.channelOption.update({
        where: { id: c.id },
        data: { isApproved: c.isSelected },
      })
    ),
    prisma.campaign.update({
      where: { id },
      data: { status: "PLAN_APPROVED" },
    }),
  ]);

  await recordAuditLog({
    campaignId: id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "PLAN_APPROVED",
    entityType: "Campaign",
    entityId: id,
    metadata: {
      approvedChannels: selectedChannels.map((c) => c.channelType),
      totalAllocatedBudget: summary.totalAllocatedBudget,
      totalEstimatedRegistrations: summary.totalEstimatedRegistrations,
    },
  });

  const updated = await prisma.campaign.findUnique({
    where: { id },
    include: {
      channels: { orderBy: { channelType: "asc" } },
      assets: true,
      auditLogs: { orderBy: { createdAt: "desc" } },
    },
  });

  return NextResponse.json({ campaign: updated, summary });
}
