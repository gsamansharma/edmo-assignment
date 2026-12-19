import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const existing = await prisma.campaign.count();
  if (existing > 0) {
    console.log(`Seed skipped: ${existing} campaign(s) already exist.`);
    return;
  }

  const campaign = await prisma.campaign.create({
    data: {
      status: "DRAFTS_IN_REVIEW",
      eventType: "Webinar",
      program: "Online MBA",
      title: "Online MBA Virtual Info Session",
      eventDateTime: new Date("2027-01-14T18:00:00.000Z"),
      audience: "Working professionals & mid-career managers",
      registrationGoal: 120,
      paidBudget: 4000,
      createdBy: "maya.chen@connected.example.edu",
      channels: {
        create: [
          {
            channelType: "GOOGLE_SEARCH",
            audience: "Working professionals — High-intent degree searchers",
            reason:
              "Captures high-intent prospective students actively searching degree terms.",
            cpr: 55,
            budget: 1400,
            estimatedRegistrations: 25,
            isSelected: true,
            isApproved: true,
          },
          {
            channelType: "LINKEDIN_ADS",
            audience:
              "Working professionals — Working professionals & mid-career managers",
            reason:
              "Targets working professionals by job title and seniority (ideal for MBA/grad programs).",
            cpr: 80,
            budget: 1400,
            estimatedRegistrations: 17,
            isSelected: true,
            isApproved: true,
          },
          {
            channelType: "META_ADS",
            audience: "Working professionals — Regional prospective students",
            reason:
              "Broad awareness and lookalike audiences for regional or undergraduate events.",
            cpr: 38,
            budget: 600,
            estimatedRegistrations: 15,
            isSelected: true,
            isApproved: true,
          },
          {
            channelType: "RETARGETING",
            audience:
              "Working professionals — Recent connected.example.edu program visitors",
            reason:
              "Re-engages past .edu program page visitors at the lowest paid CPR.",
            cpr: 22,
            budget: 600,
            estimatedRegistrations: 27,
            isSelected: true,
            isApproved: true,
          },
          {
            channelType: "EMAIL_NURTURE",
            audience: "Working professionals — Existing CRM inquiry & RFI list",
            reason:
              "Converts existing CRM inquiry pools with zero incremental ad spend.",
            cpr: 0,
            budget: 0,
            estimatedRegistrations: 18,
            isSelected: true,
            isApproved: true,
          },
          {
            channelType: "ORGANIC_SOCIAL",
            audience:
              "Working professionals — University followers, alumni & referrals",
            reason:
              "Builds social proof via alumni/faculty posts on university channels.",
            cpr: 0,
            budget: 0,
            estimatedRegistrations: 10,
            isSelected: true,
            isApproved: true,
          },
        ],
      },
    },
    include: { channels: true },
  });

  const googleChannel = campaign.channels.find(
    (c) => c.channelType === "GOOGLE_SEARCH"
  );
  const linkedinChannel = campaign.channels.find(
    (c) => c.channelType === "LINKEDIN_ADS"
  );

  await prisma.campaignAsset.createMany({
    data: [
      {
        campaignId: campaign.id,
        channelOptionId: googleChannel?.id ?? null,
        assetType: "AD_COPY",
        status: "DRAFT",
        version: 1,
        content: {
          channelType: "GOOGLE_SEARCH",
          headline: "Connected U Online MBA",
          description:
            "Join Connected University's Webinar on Jan 14, 2027. Meet faculty & admissions.",
          cta: "Register Now",
        },
      },
      {
        campaignId: campaign.id,
        channelOptionId: linkedinChannel?.id ?? null,
        assetType: "AD_COPY",
        status: "DRAFT",
        version: 1,
        content: {
          channelType: "LINKEDIN_ADS",
          headline: "Online MBA Webinar | Connected University",
          introText:
            "Designed for working professionals. Join our Jan 14 Webinar to explore curriculum and admissions.",
          cta: "Save Your Seat",
        },
      },
      {
        campaignId: campaign.id,
        channelOptionId: null,
        assetType: "LANDING_PAGE",
        status: "DRAFT",
        version: 1,
        content: {
          heroHeadline: "Online MBA Virtual Info Session",
          heroSubheadline:
            "Hosted by Connected University Admissions on Jan 14, 2027.",
          eventSummary:
            "Join Connected University (connected.example.edu) for an interactive Webinar tailored for working professionals.",
          agendaBullets: [
            "Online MBA curriculum walkthrough",
            "Faculty & alumni panel with live Q&A",
            "Admissions timelines and scholarship overview",
          ],
          ctaLabel: "Reserve Your Spot",
        },
      },
      {
        campaignId: campaign.id,
        channelOptionId: null,
        assetType: "REGISTRATION_FORM",
        status: "DRAFT",
        version: 1,
        content: {
          formTitle: "Register for Online MBA Virtual Info Session",
          submitLabel: "Complete Registration",
          fields: [
            {
              id: "first_name",
              label: "First Name",
              type: "text",
              required: true,
              enabled: true,
            },
            {
              id: "email",
              label: "Email Address",
              type: "email",
              required: true,
              enabled: true,
            },
            {
              id: "email_consent",
              label: "Email & Event Communications Consent",
              type: "consent",
              required: true,
              enabled: true,
              isEmailConsent: true,
              consentText:
                "I agree to receive event reminders and admissions updates from Connected University (connected.example.edu). You may unsubscribe at any time.",
            },
          ],
        },
      },
    ],
  });

  await prisma.auditLog.create({
    data: {
      campaignId: campaign.id,
      actorEmail: "maya.chen@connected.example.edu",
      actorRole: "MARKETING",
      action: "BRIEF_CREATED",
      entityType: "Campaign",
      entityId: campaign.id,
      metadata: { seeded: true },
    },
  });

  console.log(`Seeded campaign: ${campaign.title} (${campaign.id})`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
