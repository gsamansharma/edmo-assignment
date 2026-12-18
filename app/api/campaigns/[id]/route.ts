import { NextResponse } from "next/server";
import { requireMarketingRole } from "@/lib/auth/rbac";
import { prisma } from "@/lib/db";

export async function GET(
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
    include: {
      channels: { orderBy: { channelType: "asc" } },
      assets: { orderBy: { assetType: "asc" } },
      launchRecord: true,
      auditLogs: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!campaign) {
    return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
  }

  return NextResponse.json({ campaign });
}
