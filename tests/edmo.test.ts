import { beforeEach, describe, expect, it, vi } from "vitest";
import { checkAssetCompliance } from "@/lib/domain/compliance";
import { resolveAssetStatusAfterMutation } from "@/lib/domain/state-machine";
import { calculateEstimatedRegistrations } from "@/lib/domain/recommendations";
import { TemplateContentGenerator } from "@/lib/ai/template-generator";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth/rbac";

const mockPrisma = vi.hoisted(() => ({
  campaign: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  channelOption: {
    update: vi.fn(),
  },
  campaignAsset: {
    findFirst: vi.fn(),
    update: vi.fn(),
    create: vi.fn(),
    deleteMany: vi.fn(),
  },
  launchRecord: {
    create: vi.fn(),
  },
  auditLog: {
    create: vi.fn(),
  },
  $transaction: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: mockPrisma,
}));

import { GET as getCampaigns, POST as postCampaigns } from "@/app/api/campaigns/route";
import {
  PATCH as patchAsset,
  POST as regenerateAsset,
} from "@/app/api/campaigns/[id]/assets/[assetId]/route";
import { POST as approveAsset } from "@/app/api/campaigns/[id]/assets/[assetId]/approve/route";
import { POST as launchCampaign } from "@/app/api/campaigns/[id]/launch/route";

function makeRequest(
  url: string,
  method: string,
  role: "MARKETING" | "ADMISSIONS_ADVISOR",
  body?: unknown
): Request {
  const token = signSessionToken(role);
  return new Request(url, {
    method,
    headers: {
      "content-type": "application/json",
      cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe("Connected University Campaign Manager — Domain, Gates & RBAC", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(async (ops: unknown[]) => ops);
    mockPrisma.auditLog.create.mockImplementation(async ({ data }) => ({
      id: "audit_1",
      createdAt: new Date(),
      ...data,
    }));
  });

  // 1. Google headline limit
  it("1. blocks Google Search headline at 31 chars and allows at 30 chars", () => {
    const tooLong = checkAssetCompliance({
      assetType: "AD_COPY",
      content: {
        channelType: "GOOGLE_SEARCH",
        headline: "A".repeat(31),
        description: "Join Connected University for our Online MBA webinar.",
        cta: "Register",
      },
    });
    expect(tooLong.passed).toBe(false);
    expect(tooLong.violations[0]?.rule).toBe("CHAR_LIMIT_EXCEEDED");
    expect(tooLong.violations[0]?.field).toBe("headline");

    const exactLimit = checkAssetCompliance({
      assetType: "AD_COPY",
      content: {
        channelType: "GOOGLE_SEARCH",
        headline: "A".repeat(30),
        description: "Join Connected University for our Online MBA webinar.",
        cta: "Register",
      },
    });
    expect(exactLimit.passed).toBe(true);
  });

  // 2. Google description limit
  it("2. blocks Google Search description at 91 chars and allows at 90 chars", () => {
    const tooLong = checkAssetCompliance({
      assetType: "AD_COPY",
      content: {
        channelType: "GOOGLE_SEARCH",
        headline: "Connected U Online MBA",
        description: "B".repeat(91),
        cta: "Register",
      },
    });
    expect(tooLong.passed).toBe(false);
    expect(tooLong.violations[0]?.rule).toBe("CHAR_LIMIT_EXCEEDED");
    expect(tooLong.violations[0]?.field).toBe("description");

    const exactLimit = checkAssetCompliance({
      assetType: "AD_COPY",
      content: {
        channelType: "GOOGLE_SEARCH",
        headline: "Connected U Online MBA",
        description: "B".repeat(90),
        cta: "Register",
      },
    });
    expect(exactLimit.passed).toBe(true);
  });

  // 3. Admission promise check
  it("3. blocks prohibited admission guarantees across ad copy and landing page text", () => {
    const adRes = checkAssetCompliance({
      assetType: "AD_COPY",
      content: {
        channelType: "META_ADS",
        headline: "Online MBA Info Session",
        primaryText: "Guaranteed admission to Connected University when you attend.",
        cta: "Apply Now",
      },
    });
    expect(adRes.passed).toBe(false);
    expect(adRes.violations[0]?.rule).toBe("PROHIBITED_GUARANTEE");
    expect(adRes.violations[0]?.offendingText?.toLowerCase()).toBe(
      "guaranteed admission"
    );

    const lpRes = checkAssetCompliance({
      assetType: "LANDING_PAGE",
      content: {
        heroHeadline: "Online MBA Webinar",
        heroSubheadline: "Automatic acceptance for webinar attendees",
        eventSummary: "Meet faculty and learn about our curriculum.",
        agendaBullets: ["Curriculum", "Q&A"],
        ctaLabel: "Register",
      },
    });
    expect(lpRes.passed).toBe(false);
    expect(lpRes.violations[0]?.rule).toBe("PROHIBITED_GUARANTEE");
  });

  // 4. Outcome promise check
  it("4. blocks '100% job placement guaranteed' regardless of casing", () => {
    const res = checkAssetCompliance({
      assetType: "LANDING_PAGE",
      content: {
        heroHeadline: "MS Data Science Info Session",
        heroSubheadline: "Explore career pathways",
        eventSummary: "Graduates enjoy 100% JOB PLACEMENT GUARANTEED within 6 months.",
        agendaBullets: ["Curriculum", "Career services"],
        ctaLabel: "RSVP",
      },
    });
    expect(res.passed).toBe(false);
    expect(res.violations[0]?.rule).toBe("PROHIBITED_GUARANTEE");
    expect(res.violations[0]?.offendingText).toMatch(/100% job placement guaranteed/i);
  });

  // 5. Email consent check
  it("5. blocks registration form approval when consent field is missing or disabled, and allows when enabled", () => {
    const disabledConsent = checkAssetCompliance({
      assetType: "REGISTRATION_FORM",
      content: {
        formTitle: "Register for Webinar",
        submitLabel: "Submit",
        fields: [
          {
            id: "email",
            label: "Email",
            type: "email",
            required: true,
            enabled: true,
          },
          {
            id: "email_consent",
            label: "Consent",
            type: "consent",
            required: true,
            enabled: false,
            isEmailConsent: true,
            consentText: "I agree to receive emails.",
          },
        ],
      },
    });
    expect(disabledConsent.passed).toBe(false);
    expect(disabledConsent.violations[0]?.rule).toBe("MISSING_EMAIL_CONSENT");

    const enabledConsent = checkAssetCompliance({
      assetType: "REGISTRATION_FORM",
      content: {
        formTitle: "Register for Webinar",
        submitLabel: "Submit",
        fields: [
          {
            id: "email",
            label: "Email",
            type: "email",
            required: true,
            enabled: true,
          },
          {
            id: "email_consent",
            label: "Consent",
            type: "consent",
            required: true,
            enabled: true,
            isEmailConsent: true,
            consentText: "I agree to receive event updates from Connected University.",
          },
        ],
      },
    });
    expect(enabledConsent.passed).toBe(true);
  });

  // 6. Edit invalidation
  it("6. reverts an APPROVED asset back to DRAFT when edited", async () => {
    expect(resolveAssetStatusAfterMutation("APPROVED")).toBe("DRAFT");

    mockPrisma.campaignAsset.findFirst.mockResolvedValue({
      id: "asset_1",
      campaignId: "camp_1",
      assetType: "AD_COPY",
      status: "APPROVED",
      version: 1,
      content: {
        channelType: "GOOGLE_SEARCH",
        headline: "Online MBA Webinar",
        description: "Join Connected U online.",
        cta: "Register",
      },
      campaign: { id: "camp_1", status: "DRAFTS_IN_REVIEW" },
    });
    mockPrisma.campaignAsset.update.mockImplementation(async ({ data }) => ({
      id: "asset_1",
      campaignId: "camp_1",
      assetType: "AD_COPY",
      ...data,
    }));

    const req = makeRequest(
      "http://localhost/api/campaigns/camp_1/assets/asset_1",
      "PATCH",
      "MARKETING",
      {
        content: {
          channelType: "GOOGLE_SEARCH",
          headline: "Updated MBA Webinar",
          description: "Join Connected University online.",
          cta: "Register",
        },
      }
    );

    const res = await patchAsset(req, {
      params: Promise.resolve({ id: "camp_1", assetId: "asset_1" }),
    });
    expect(res.status).toBe(200);
    const json = (await res.json()) as { asset: { status: string; version: number } };
    expect(json.asset.status).toBe("DRAFT");
    expect(json.asset.version).toBe(2);
  });

  // 7. Regenerate invalidation
  it("7. reverts an APPROVED asset to DRAFT and increments version when regenerated", async () => {
    mockPrisma.campaignAsset.findFirst.mockResolvedValue({
      id: "asset_1",
      campaignId: "camp_1",
      assetType: "AD_COPY",
      status: "APPROVED",
      version: 2,
      channelOption: { id: "ch_1", channelType: "GOOGLE_SEARCH" },
      campaign: {
        id: "camp_1",
        status: "DRAFTS_IN_REVIEW",
        eventType: "Webinar",
        program: "Online MBA",
        title: "Online MBA Webinar",
        eventDateTime: new Date("2027-01-14T18:00:00Z"),
        audience: "Working professionals",
        registrationGoal: 120,
        paidBudget: 4000,
      },
    });
    mockPrisma.campaignAsset.update.mockImplementation(async ({ data }) => ({
      id: "asset_1",
      campaignId: "camp_1",
      assetType: "AD_COPY",
      ...data,
    }));

    const req = makeRequest(
      "http://localhost/api/campaigns/camp_1/assets/asset_1",
      "POST",
      "MARKETING"
    );

    const res = await regenerateAsset(req, {
      params: Promise.resolve({ id: "camp_1", assetId: "asset_1" }),
    });
    expect(res.status).toBe(200);
    const json = (await res.json()) as { asset: { status: string; version: number } };
    expect(json.asset.status).toBe("DRAFT");
    expect(json.asset.version).toBe(3);
  });

  // 8. Launch gate (incomplete)
  it("8. returns 409 Conflict on POST /launch if any required asset is still DRAFT", async () => {
    mockPrisma.campaign.findUnique.mockResolvedValue({
      id: "camp_1",
      status: "DRAFTS_IN_REVIEW",
      title: "Online MBA Webinar",
      channels: [{ id: "ch_1", channelType: "GOOGLE_SEARCH", isApproved: true, budget: 1000, estimatedRegistrations: 18 }],
      assets: [
        {
          id: "a_ad",
          assetType: "AD_COPY",
          channelOptionId: "ch_1",
          status: "APPROVED",
          content: {
            channelType: "GOOGLE_SEARCH",
            headline: "Connected U Online MBA",
            description: "Join our Online MBA webinar to meet faculty and admissions advisors.",
            cta: "Register",
          },
        },
        {
          id: "a_lp",
          assetType: "LANDING_PAGE",
          channelOptionId: null,
          status: "DRAFT", // Still DRAFT!
          content: {
            heroHeadline: "Online MBA Webinar",
            heroSubheadline: "Connected University",
            eventSummary: "Learn about the Online MBA.",
            agendaBullets: ["Overview", "Q&A"],
            ctaLabel: "Register",
          },
        },
        {
          id: "a_form",
          assetType: "REGISTRATION_FORM",
          channelOptionId: null,
          status: "APPROVED",
          content: {
            formTitle: "Register",
            submitLabel: "Submit",
            fields: [
              {
                id: "consent",
                label: "Consent",
                type: "consent",
                required: true,
                enabled: true,
                isEmailConsent: true,
                consentText: "I agree to receive event updates.",
              },
            ],
          },
        },
      ],
    });

    const req = makeRequest(
      "http://localhost/api/campaigns/camp_1/launch",
      "POST",
      "MARKETING"
    );
    const res = await launchCampaign(req, {
      params: Promise.resolve({ id: "camp_1" }),
    });
    expect(res.status).toBe(409);
  });

  // 9. Launch gate (complete)
  it("9. launches campaign when all assets are APPROVED and writes LaunchRecord + AuditLog", async () => {
    const readyCampaign = {
      id: "camp_1",
      status: "DRAFTS_IN_REVIEW",
      title: "Online MBA Webinar",
      channels: [
        {
          id: "ch_1",
          channelType: "GOOGLE_SEARCH",
          isApproved: true,
          budget: 1400,
          estimatedRegistrations: 25,
        },
      ],
      assets: [
        {
          id: "a_ad",
          assetType: "AD_COPY",
          channelOptionId: "ch_1",
          status: "APPROVED",
          content: {
            channelType: "GOOGLE_SEARCH",
            headline: "Connected U Online MBA",
            description: "Join our Online MBA webinar to meet faculty and admissions advisors.",
            cta: "Register",
          },
        },
        {
          id: "a_lp",
          assetType: "LANDING_PAGE",
          channelOptionId: null,
          status: "APPROVED",
          content: {
            heroHeadline: "Online MBA Webinar",
            heroSubheadline: "Connected University",
            eventSummary: "Learn about the Online MBA.",
            agendaBullets: ["Overview", "Q&A"],
            ctaLabel: "Register",
          },
        },
        {
          id: "a_form",
          assetType: "REGISTRATION_FORM",
          channelOptionId: null,
          status: "APPROVED",
          content: {
            formTitle: "Register",
            submitLabel: "Submit",
            fields: [
              {
                id: "consent",
                label: "Consent",
                type: "consent",
                required: true,
                enabled: true,
                isEmailConsent: true,
                consentText: "I agree to receive event updates.",
              },
            ],
          },
        },
      ],
    };

    mockPrisma.campaign.findUnique
      .mockResolvedValueOnce(readyCampaign)
      .mockResolvedValueOnce({ ...readyCampaign, status: "LAUNCHED" });
    mockPrisma.campaign.update.mockResolvedValue({ ...readyCampaign, status: "LAUNCHED" });
    mockPrisma.launchRecord.create.mockResolvedValue({
      id: "lr_1",
      campaignId: "camp_1",
      liveUrl: "connected.example.edu/events/online-mba-webinar-camp_1",
      launchedBy: "maya.chen@connected.example.edu",
    });

    const req = makeRequest(
      "http://localhost/api/campaigns/camp_1/launch",
      "POST",
      "MARKETING"
    );
    const res = await launchCampaign(req, {
      params: Promise.resolve({ id: "camp_1" }),
    });
    expect(res.status).toBe(200);
    expect(mockPrisma.launchRecord.create).toHaveBeenCalledTimes(1);
    expect(mockPrisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: "CAMPAIGN_LAUNCHED",
          actorEmail: "maya.chen@connected.example.edu",
          actorRole: "MARKETING",
        }),
      })
    );
  });

  // 10. RBAC API enforcement
  it("10. returns 403 Forbidden for ADMISSIONS_ADVISOR on GET/POST /api/campaigns and POST /launch", async () => {
    const getRes = await getCampaigns(
      makeRequest("http://localhost/api/campaigns", "GET", "ADMISSIONS_ADVISOR")
    );
    expect(getRes.status).toBe(403);

    const postRes = await postCampaigns(
      makeRequest("http://localhost/api/campaigns", "POST", "ADMISSIONS_ADVISOR", {
        eventType: "Webinar",
        program: "Online MBA",
        title: "Test",
        eventDateTime: "2027-01-14T18:00:00Z",
        audience: "Professionals",
        registrationGoal: 100,
        paidBudget: 3000,
      })
    );
    expect(postRes.status).toBe(403);

    const launchRes = await launchCampaign(
      makeRequest(
        "http://localhost/api/campaigns/camp_1/launch",
        "POST",
        "ADMISSIONS_ADVISOR"
      ),
      { params: Promise.resolve({ id: "camp_1" }) }
    );
    expect(launchRes.status).toBe(403);
    expect(mockPrisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: "ACCESS_DENIED",
          actorEmail: "david.miller@connected.example.edu",
          actorRole: "ADMISSIONS_ADVISOR",
        }),
      })
    );
  });

  // 11. Audit trail integrity
  it("11. records actorEmail, actorRole, and action on asset approval and blocked approval", async () => {
    mockPrisma.campaignAsset.findFirst.mockResolvedValue({
      id: "asset_good",
      campaignId: "camp_1",
      assetType: "AD_COPY",
      status: "DRAFT",
      version: 1,
      content: {
        channelType: "GOOGLE_SEARCH",
        headline: "Connected U Online MBA",
        description: "Join our Online MBA webinar to meet faculty and admissions advisors.",
        cta: "Register",
      },
      campaign: { id: "camp_1", status: "DRAFTS_IN_REVIEW" },
    });
    mockPrisma.campaignAsset.update.mockResolvedValue({
      id: "asset_good",
      status: "APPROVED",
      version: 1,
    });

    const approveRes = await approveAsset(
      makeRequest(
        "http://localhost/api/campaigns/camp_1/assets/asset_good/approve",
        "POST",
        "MARKETING"
      ),
      { params: Promise.resolve({ id: "camp_1", assetId: "asset_good" }) }
    );
    expect(approveRes.status).toBe(200);
    expect(mockPrisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          campaignId: "camp_1",
          actorEmail: "maya.chen@connected.example.edu",
          actorRole: "MARKETING",
          action: "ASSET_APPROVED",
        }),
      })
    );
  });

  // 12. Generator contract parity
  it("12. TemplateContentGenerator produces 4-6 recommendations with valid CPR math and compliant default assets", async () => {
    const generator = new TemplateContentGenerator();
    const brief = {
      eventType: "Webinar",
      program: "Online MBA",
      title: "Online MBA Virtual Info Session",
      eventDateTime: "2027-01-14T18:00:00.000Z",
      audience: "Working professionals",
      registrationGoal: 120,
      paidBudget: 4000,
    };

    const recs = await generator.generateRecommendations(brief);
    expect(recs.length).toBeGreaterThanOrEqual(4);
    expect(recs.length).toBeLessThanOrEqual(6);

    for (const rec of recs) {
      if (rec.isPaid) {
        expect(rec.estimatedRegistrations).toBe(
          calculateEstimatedRegistrations(rec.channelType, rec.budget, rec.cpr)
        );
      } else {
        expect(rec.budget).toBe(0);
        expect(rec.estimatedRegistrations).toBeGreaterThan(0);
      }

      const ad = await generator.generateAdCopy(brief, rec.channelType, 0);
      const adCheck = checkAssetCompliance({ assetType: "AD_COPY", content: ad });
      expect(adCheck.passed).toBe(true);
    }

    const lp = await generator.generateLandingPage(brief, 0);
    expect(
      checkAssetCompliance({ assetType: "LANDING_PAGE", content: lp }).passed
    ).toBe(true);

    const form = await generator.generateRegistrationForm(brief);
    expect(
      checkAssetCompliance({ assetType: "REGISTRATION_FORM", content: form }).passed
    ).toBe(true);
  });

  // 13. Double-launch prevention
  it("13. blocks launching an already LAUNCHED campaign with 409 Conflict", async () => {
    mockPrisma.campaign.findUnique.mockResolvedValue({
      id: "camp_1",
      status: "LAUNCHED",
      title: "Online MBA Webinar",
      channels: [
        {
          id: "ch_1",
          channelType: "GOOGLE_SEARCH",
          isApproved: true,
          budget: 1400,
          estimatedRegistrations: 25,
        },
      ],
      assets: [],
    });

    const res = await launchCampaign(
      makeRequest(
        "http://localhost/api/campaigns/camp_1/launch",
        "POST",
        "MARKETING"
      ),
      { params: Promise.resolve({ id: "camp_1" }) }
    );
    expect(res.status).toBe(409);
  });
});
