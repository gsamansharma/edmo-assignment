import type { ChannelType } from "@prisma/client";
import type {
  AdCopyContent,
  CampaignBrief,
  CampaignContentGenerator,
  ChannelRecommendation,
  LandingPageContent,
  RegistrationFormContent,
} from "@/lib/ai/interface";
import { AD_CHAR_LIMITS } from "@/lib/domain/compliance";
import {
  CHANNEL_BENCHMARKS,
  calculateEstimatedRegistrations,
} from "@/lib/domain/recommendations";

function fitLength(text: string, max: number): string {
  if (text.length <= max) return text;
  if (max <= 3) return text.slice(0, max);
  return `${text.slice(0, max - 3).trimEnd()}...`;
}

function isGradOrProfessional(brief: CampaignBrief): boolean {
  const haystack = `${brief.program} ${brief.audience} ${brief.title}`.toLowerCase();
  return /\b(mba|master|ms|grad|graduate|executive|working|professional|doctorate|phd)\b/.test(
    haystack
  );
}

function formatEventDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "Upcoming Session";
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export class TemplateContentGenerator implements CampaignContentGenerator {
  async generateRecommendations(
    brief: CampaignBrief
  ): Promise<ChannelRecommendation[]> {
    const gradFocused = isGradOrProfessional(brief);
    const totalBudget = Math.max(0, Math.round(brief.paidBudget));

    const weights: Record<
      "GOOGLE_SEARCH" | "LINKEDIN_ADS" | "META_ADS" | "RETARGETING",
      number
    > = gradFocused
      ? {
          GOOGLE_SEARCH: 0.35,
          LINKEDIN_ADS: 0.35,
          META_ADS: 0.15,
          RETARGETING: 0.15,
        }
      : {
          GOOGLE_SEARCH: 0.35,
          LINKEDIN_ADS: 0.1,
          META_ADS: 0.35,
          RETARGETING: 0.2,
        };

    const paidChannels: Array<
      "GOOGLE_SEARCH" | "LINKEDIN_ADS" | "META_ADS" | "RETARGETING"
    > = ["GOOGLE_SEARCH", "LINKEDIN_ADS", "META_ADS", "RETARGETING"];

    let allocatedSoFar = 0;
    const paidRecommendations: ChannelRecommendation[] = paidChannels.map(
      (channelType, index) => {
        const benchmark = CHANNEL_BENCHMARKS[channelType];
        const rawShare =
          index === paidChannels.length - 1
            ? Math.max(0, totalBudget - allocatedSoFar)
            : Math.round((totalBudget * weights[channelType]) / 50) * 50;
        const budget = Math.min(rawShare, Math.max(0, totalBudget - allocatedSoFar));
        allocatedSoFar += budget;

        const isSelected = gradFocused
          ? channelType !== "META_ADS" || totalBudget >= 3000
          : channelType !== "LINKEDIN_ADS" || totalBudget >= 3000;

        return {
          channelType,
          isPaid: true,
          audience: `${brief.audience} — ${benchmark.defaultAudience}`,
          reason: benchmark.defaultReason,
          cpr: benchmark.defaultCpr,
          budget,
          estimatedRegistrations: calculateEstimatedRegistrations(
            channelType,
            budget,
            benchmark.defaultCpr
          ),
          isSelected,
        };
      }
    );

    const ownedChannels: Array<"EMAIL_NURTURE" | "ORGANIC_SOCIAL"> = [
      "EMAIL_NURTURE",
      "ORGANIC_SOCIAL",
    ];

    const ownedRecommendations: ChannelRecommendation[] = ownedChannels.map(
      (channelType) => {
        const benchmark = CHANNEL_BENCHMARKS[channelType];
        return {
          channelType,
          isPaid: false,
          audience: `${brief.audience} — ${benchmark.defaultAudience}`,
          reason: benchmark.defaultReason,
          cpr: 0,
          budget: 0,
          estimatedRegistrations: calculateEstimatedRegistrations(
            channelType,
            0,
            0
          ),
          isSelected: true,
        };
      }
    );

    return [...paidRecommendations, ...ownedRecommendations];
  }

  async generateAdCopy(
    brief: CampaignBrief,
    channel: ChannelType,
    variationSeed: number
  ): Promise<AdCopyContent> {
    const seed = Math.abs(variationSeed);
    const dateLabel = formatEventDate(brief.eventDateTime);

    switch (channel) {
      case "GOOGLE_SEARCH": {
        const headlines = [
          `Connected U ${brief.program}`,
          `Explore ${brief.program} Live`,
          `${brief.program} ${brief.eventType}`,
        ];
        const descriptions = [
          `Join Connected University's ${brief.eventType} on ${dateLabel}. Meet faculty & admissions.`,
          `Learn curriculum, tuition, and admissions steps for ${brief.program}. Reserve your spot.`,
          `Connect with ${brief.program} advisors at Connected U on ${dateLabel}. Register free.`,
        ];
        return {
          channelType: "GOOGLE_SEARCH",
          headline: fitLength(
            headlines[seed % headlines.length],
            AD_CHAR_LIMITS.GOOGLE_SEARCH.headline
          ),
          description: fitLength(
            descriptions[seed % descriptions.length],
            AD_CHAR_LIMITS.GOOGLE_SEARCH.description
          ),
          cta: "Register Now",
        };
      }

      case "LINKEDIN_ADS": {
        const headlines = [
          `${brief.program} ${brief.eventType} | Connected University`,
          `Advance Your Career: ${brief.program} Info Session`,
          `Meet ${brief.program} Faculty at Connected University`,
        ];
        const intros = [
          `Designed for ${brief.audience}. Join our ${dateLabel} ${brief.eventType} to explore curriculum and admissions.`,
          `Curious how Connected University's ${brief.program} fits your schedule? Hear from faculty & alumni on ${dateLabel}.`,
          `Get your questions answered live on ${dateLabel}: ${brief.program} structure, career resources, and application tips.`,
        ];
        return {
          channelType: "LINKEDIN_ADS",
          headline: fitLength(
            headlines[seed % headlines.length],
            AD_CHAR_LIMITS.LINKEDIN_ADS.headline
          ),
          introText: fitLength(
            intros[seed % intros.length],
            AD_CHAR_LIMITS.LINKEDIN_ADS.introText
          ),
          cta: "Save Your Seat",
        };
      }

      case "META_ADS":
      case "RETARGETING": {
        const isRetargeting = channel === "RETARGETING";
        const headlines = isRetargeting
          ? [
              `Still considering ${brief.program}?`,
              `Finish your ${brief.program} RSVP`,
              `Join us ${dateLabel} at Connected U`,
            ]
          : [
              `Discover ${brief.program} at Connected U`,
              `${brief.program} ${brief.eventType}`,
              `Your Next Step in ${brief.program}`,
            ];
        const primaryTexts = isRetargeting
          ? [
              `You checked out ${brief.program} at connected.example.edu. Join our ${dateLabel} ${brief.eventType} to meet advisors.`,
              `Have questions after visiting Connected University? Our ${dateLabel} session covers admissions, aid, and Q&A.`,
              `Spots are filling for ${brief.title} on ${dateLabel}. Hear directly from ${brief.program} faculty.`,
            ]
          : [
              `Join Connected University on ${dateLabel} for ${brief.title}. Explore ${brief.program} with faculty and students.`,
              `Thinking about ${brief.program}? Attend our ${brief.eventType} on ${dateLabel} for admissions insights and live Q&A.`,
              `Meet the ${brief.program} admissions team at Connected University. Register for our ${dateLabel} ${brief.eventType}.`,
            ];
        return {
          channelType: channel,
          headline: fitLength(
            headlines[seed % headlines.length],
            AD_CHAR_LIMITS[channel].headline
          ),
          primaryText: fitLength(
            primaryTexts[seed % primaryTexts.length],
            AD_CHAR_LIMITS[channel].primaryText
          ),
          cta: isRetargeting ? "Complete RSVP" : "Learn More",
        };
      }

      case "EMAIL_NURTURE": {
        const subjects = [
          `You're invited: ${brief.program} ${brief.eventType} (${dateLabel})`,
          `Inside Connected University's ${brief.program} — ${dateLabel}`,
          `Reserve your seat for ${brief.title}`,
        ];
        const bodies = [
          `Hi there,\n\nWe'd love to welcome you to ${brief.title} on ${dateLabel} at Connected University. Our ${brief.program} faculty and admissions advisors will walk through curriculum highlights, student support, and application timelines.\n\nSave your spot today at connected.example.edu.`,
          `Hello,\n\nAs you explore ${brief.program}, join our upcoming ${brief.eventType} on ${dateLabel}. You'll hear directly from Connected University faculty and get live answers to your admissions and financial aid questions.`,
          `Greetings from Connected University,\n\nRegistration is open for ${brief.title} (${dateLabel}). Whether you're ready to apply or just starting your search, this session is tailored for ${brief.audience}.`,
        ];
        return {
          channelType: "EMAIL_NURTURE",
          subject: fitLength(
            subjects[seed % subjects.length],
            AD_CHAR_LIMITS.EMAIL_NURTURE.subject
          ),
          previewText: `Join Connected University on ${dateLabel} for live ${brief.program} Q&A.`,
          body: bodies[seed % bodies.length],
          cta: "Register for the Session",
        };
      }

      case "ORGANIC_SOCIAL": {
        const posts = [
          `Considering ${brief.program}? Join Connected University on ${dateLabel} for "${brief.title}"—featuring faculty insights, student stories, and live admissions Q&A.`,
          `Save the date: ${dateLabel}! Connected University is hosting ${brief.title} for ${brief.audience}. Bring your questions about ${brief.program}.`,
          `Meet the community behind ${brief.program} at Connected University. RSVP for our ${dateLabel} ${brief.eventType} via connected.example.edu.`,
        ];
        return {
          channelType: "ORGANIC_SOCIAL",
          postText: posts[seed % posts.length],
          hashtags: ["#ConnectedUniversity", "#HigherEd", "#Admissions"],
          cta: "RSVP via Link in Bio",
        };
      }
    }
  }

  async generateLandingPage(
    brief: CampaignBrief,
    variationSeed = 0
  ): Promise<LandingPageContent> {
    const seed = Math.abs(variationSeed);
    const dateLabel = formatEventDate(brief.eventDateTime);

    const heroHeadlines = [
      `${brief.title}`,
      `Explore ${brief.program} at Connected University`,
      `Join Our ${brief.program} ${brief.eventType}`,
    ];

    const subheadlines = [
      `Hosted by Connected University Admissions on ${dateLabel} for ${brief.audience}.`,
      `Discover curriculum, student outcomes, and admissions guidance on ${dateLabel}.`,
      `Connect live with ${brief.program} faculty, alumni, and advisors on ${dateLabel}.`,
    ];

    return {
      heroHeadline: heroHeadlines[seed % heroHeadlines.length],
      heroSubheadline: subheadlines[seed % subheadlines.length],
      eventSummary: `Join Connected University (connected.example.edu) for ${brief.title}, an interactive ${brief.eventType} designed for ${brief.audience}. Learn how our ${brief.program} supports your academic and professional goals without guesswork.`,
      agendaBullets: [
        `Program overview & ${brief.program} curriculum walkthrough`,
        "Faculty & current student panel with live Q&A",
        "Admissions requirements, deadlines, and scholarship overview",
        "Next steps for connecting 1-on-1 with an admissions advisor",
      ],
      ctaLabel: "Reserve Your Spot",
    };
  }

  async generateRegistrationForm(
    brief: CampaignBrief
  ): Promise<RegistrationFormContent> {
    return {
      formTitle: `Register for ${brief.title}`,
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
          id: "last_name",
          label: "Last Name",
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
          id: "start_term",
          label: "Intended Start Term",
          type: "select",
          required: false,
          enabled: true,
          options: ["Fall 2026", "Spring 2027", "Summer 2027", "Undecided"],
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
    };
  }
}
