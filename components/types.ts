import type {
  AssetStatus,
  AssetType,
  CampaignStatus,
  ChannelType,
  UserRole,
} from "@prisma/client";
import type {
  AdCopyContent,
  LandingPageContent,
  RegistrationFormContent,
} from "@/lib/ai/interface";

export interface SessionUserDTO {
  email: string;
  role: UserRole;
  name: string;
  title: string;
}

export interface ChannelOptionDTO {
  id: string;
  campaignId: string;
  channelType: ChannelType;
  audience: string;
  reason: string;
  cpr: number;
  budget: number;
  estimatedRegistrations: number;
  isSelected: boolean;
  isApproved: boolean;
}

export interface CampaignAssetDTO {
  id: string;
  campaignId: string;
  channelOptionId: string | null;
  assetType: AssetType;
  content: AdCopyContent | LandingPageContent | RegistrationFormContent;
  status: AssetStatus;
  version: number;
  updatedAt: string;
}

export interface LaunchRecordDTO {
  id: string;
  campaignId: string;
  channelSummary: Array<{
    channelType: ChannelType;
    budget: number;
    estimatedRegistrations: number;
  }>;
  liveUrl: string;
  launchedBy: string;
  launchedAt: string;
}

export interface AuditLogDTO {
  id: string;
  campaignId: string | null;
  actorEmail: string;
  actorRole: UserRole;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface CampaignDTO {
  id: string;
  status: CampaignStatus;
  eventType: string;
  program: string;
  title: string;
  eventDateTime: string;
  audience: string;
  registrationGoal: number;
  paidBudget: number;
  launchedAt: string | null;
  createdBy: string;
  createdAt: string;
  channels: ChannelOptionDTO[];
  assets: CampaignAssetDTO[];
  launchRecord: LaunchRecordDTO | null;
  auditLogs?: AuditLogDTO[];
}
