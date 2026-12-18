import { NextResponse } from "next/server";
import { z } from "zod";
import { getContentGenerator } from "@/lib/ai";
import { recordAuditLog } from "@/lib/audit";
import { requireMarketingRole } from "@/lib/auth/rbac";
import { prisma } from "@/lib/db";

const CreateCampaignSchema = z.object({
  eventType: z.string().min(2).max(100),
  program: z.string().min(2).max(120),
  title: z.string().min(3).max(160),
  eventDateTime: z.string().refine((v) => !Number.isNaN(Date.parse(v)), {
    message: "eventDateTime must be a valid ISO date string",
  }),
  audience: z.string().min(2).max(200),
  registrationGoal: z.coerce.number().int().min(1).max(100000),
  paidBudget: z.coerce.number().int().min(0).max(1000000),
});

export async function GET(req: Request) {
  const auth = await requireMarketingRole(req, {
    entityType: "CAMPAIGN_LIST",
    entityId: "list",
  });
  if (!auth.authorized) return auth.response;

  const campaigns = await prisma.campaign.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      channels: true,
      assets: {
        select: { id: true, assetType: true, status: true },
      },
      launchRecord: true,
    },
  });

  return NextResponse.json({ campaigns });
}

export async function POST(req: Request) {
  const auth = await requireMarketingRole(req, {
    entityType: "CAMPAIGN",
    entityId: "new",
  });
  if (!auth.authorized) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = CreateCampaignSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation error", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const brief = parsed.data;
  const generator = getContentGenerator();
  const recommendations = await generator.generateRecommendations(brief);

  const campaign = await prisma.campaign.create({
    data: {
      status: "BRIEF_CREATED",
      eventType: brief.eventType,
      program: brief.program,
      title: brief.title,
      eventDateTime: new Date(brief.eventDateTime),
      audience: brief.audience,
      registrationGoal: brief.registrationGoal,
      paidBudget: brief.paidBudget,
      createdBy: auth.user.email,
      channels: {
        create: recommendations.map((rec) => ({
          channelType: rec.channelType,
          audience: rec.audience,
          reason: rec.reason,
          cpr: rec.cpr,
          budget: rec.budget,
          estimatedRegistrations: rec.estimatedRegistrations,
          isSelected: rec.isSelected,
          isApproved: false,
        })),
      },
    },
    include: {
      channels: true,
      assets: true,
      launchRecord: true,
      auditLogs: { orderBy: { createdAt: "desc" } },
    },
  });

  await recordAuditLog({
    campaignId: campaign.id,
    actorEmail: auth.user.email,
    actorRole: auth.user.role,
    action: "BRIEF_CREATED",
    entityType: "Campaign",
    entityId: campaign.id,
    metadata: {
      title: campaign.title,
      program: campaign.program,
      paidBudget: campaign.paidBudget,
      registrationGoal: campaign.registrationGoal,
    },
  });

  return NextResponse.json({ campaign }, { status: 201 });
}
