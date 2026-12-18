import type { ChannelType } from "@prisma/client";

export interface ChannelBenchmark {
  channelType: ChannelType;
  label: string;
  isPaid: boolean;
  defaultCpr: number;
  ownedBaselineRegistrations: number;
  defaultReason: string;
  defaultAudience: string;
}

export const CHANNEL_BENCHMARKS: Record<ChannelType, ChannelBenchmark> = {
  GOOGLE_SEARCH: {
    channelType: "GOOGLE_SEARCH",
    label: "Google Search",
    isPaid: true,
    defaultCpr: 55,
    ownedBaselineRegistrations: 0,
    defaultReason:
      "Captures high-intent prospective students actively searching degree terms.",
    defaultAudience: "High-intent degree searchers",
  },
  LINKEDIN_ADS: {
    channelType: "LINKEDIN_ADS",
    label: "LinkedIn Ads",
    isPaid: true,
    defaultCpr: 80,
    ownedBaselineRegistrations: 0,
    defaultReason:
      "Targets working professionals by job title and seniority (ideal for MBA/grad programs).",
    defaultAudience: "Working professionals & mid-career managers",
  },
  META_ADS: {
    channelType: "META_ADS",
    label: "Meta Ads",
    isPaid: true,
    defaultCpr: 38,
    ownedBaselineRegistrations: 0,
    defaultReason:
      "Broad awareness and lookalike audiences for regional or undergraduate events.",
    defaultAudience: "Regional prospective students & lookalikes",
  },
  RETARGETING: {
    channelType: "RETARGETING",
    label: "Retargeting",
    isPaid: true,
    defaultCpr: 22,
    ownedBaselineRegistrations: 0,
    defaultReason:
      "Re-engages past .edu program page visitors at the lowest paid CPR.",
    defaultAudience: "Recent connected.example.edu program visitors",
  },
  EMAIL_NURTURE: {
    channelType: "EMAIL_NURTURE",
    label: "Email Nurture",
    isPaid: false,
    defaultCpr: 0,
    ownedBaselineRegistrations: 18,
    defaultReason:
      "Converts existing CRM inquiry pools with zero incremental ad spend.",
    defaultAudience: "Existing CRM inquiry & RFI list",
  },
  ORGANIC_SOCIAL: {
    channelType: "ORGANIC_SOCIAL",
    label: "Organic Social",
    isPaid: false,
    defaultCpr: 0,
    ownedBaselineRegistrations: 10,
    defaultReason:
      "Builds social proof via alumni/faculty posts on university channels.",
    defaultAudience: "University followers, alumni & referrals",
  },
};

export function calculateEstimatedRegistrations(
  channelType: ChannelType,
  budget: number,
  cpr: number
): number {
  const benchmark = CHANNEL_BENCHMARKS[channelType];
  if (!benchmark.isPaid) {
    return benchmark.ownedBaselineRegistrations;
  }
  if (cpr <= 0 || budget <= 0) {
    return 0;
  }
  return Math.floor(budget / cpr);
}

export interface ChannelPlanItem {
  channelType: ChannelType;
  budget: number;
  cpr: number;
  estimatedRegistrations: number;
  isSelected: boolean;
}

export interface PlanSummary {
  selectedCount: number;
  totalAllocatedBudget: number;
  paidBudgetLimit: number;
  budgetRemaining: number;
  isOverBudget: boolean;
  totalEstimatedRegistrations: number;
  registrationGoal: number;
  goalCoveragePct: number;
}

export function computePlanSummary(
  channels: ChannelPlanItem[],
  paidBudgetLimit: number,
  registrationGoal: number
): PlanSummary {
  const selected = channels.filter((c) => c.isSelected);
  const totalAllocatedBudget = selected.reduce((sum, c) => {
    const isPaid = CHANNEL_BENCHMARKS[c.channelType].isPaid;
    return sum + (isPaid ? Math.max(0, c.budget) : 0);
  }, 0);

  const totalEstimatedRegistrations = selected.reduce(
    (sum, c) => sum + Math.max(0, c.estimatedRegistrations),
    0
  );

  const budgetRemaining = paidBudgetLimit - totalAllocatedBudget;
  const goalCoveragePct =
    registrationGoal > 0
      ? Math.round((totalEstimatedRegistrations / registrationGoal) * 100)
      : 0;

  return {
    selectedCount: selected.length,
    totalAllocatedBudget,
    paidBudgetLimit,
    budgetRemaining,
    isOverBudget: totalAllocatedBudget > paidBudgetLimit,
    totalEstimatedRegistrations,
    registrationGoal,
    goalCoveragePct,
  };
}
