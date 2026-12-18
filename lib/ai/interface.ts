import type { ChannelType } from "@prisma/client";

export interface CampaignBrief {
  eventType: string;
  program: string;
  title: string;
  eventDateTime: string; // ISO 8601 string
  audience: string;
  registrationGoal: number;
  paidBudget: number;
}

export interface ChannelRecommendation {
  channelType: ChannelType;
  isPaid: boolean;
  audience: string;
  reason: string;
  cpr: number;
  budget: number;
  estimatedRegistrations: number;
  isSelected: boolean;
}

export type AdCopyContent =
  | {
      channelType: "GOOGLE_SEARCH";
      headline: string; // <= 30 chars
      description: string; // <= 90 chars
      cta: string;
    }
  | {
      channelType: "LINKEDIN_ADS";
      headline: string; // <= 70 chars
      introText: string; // <= 150 chars
      cta: string;
    }
  | {
      channelType: "META_ADS" | "RETARGETING";
      headline: string; // <= 40 chars
      primaryText: string; // <= 125 chars
      cta: string;
    }
  | {
      channelType: "EMAIL_NURTURE";
      subject: string; // <= 60 chars
      previewText: string;
      body: string;
      cta: string;
    }
  | {
      channelType: "ORGANIC_SOCIAL";
      postText: string;
      hashtags: string[];
      cta: string;
    };

export interface LandingPageContent {
  heroHeadline: string;
  heroSubheadline: string;
  eventSummary: string;
  agendaBullets: string[];
  ctaLabel: string;
}

export interface FormField {
  id: string;
  label: string;
  type: "text" | "email" | "select" | "consent";
  required: boolean;
  enabled: boolean;
  isEmailConsent?: boolean;
  consentText?: string;
  options?: string[];
}

export interface RegistrationFormContent {
  formTitle: string;
  submitLabel: string;
  fields: FormField[];
}

export type CampaignAssetContent =
  | AdCopyContent
  | LandingPageContent
  | RegistrationFormContent;

export interface CampaignContentGenerator {
  generateRecommendations(brief: CampaignBrief): Promise<ChannelRecommendation[]>;
  generateAdCopy(
    brief: CampaignBrief,
    channel: ChannelType,
    variationSeed: number
  ): Promise<AdCopyContent>;
  generateLandingPage(
    brief: CampaignBrief,
    variationSeed?: number
  ): Promise<LandingPageContent>;
  generateRegistrationForm(
    brief: CampaignBrief
  ): Promise<RegistrationFormContent>;
}
