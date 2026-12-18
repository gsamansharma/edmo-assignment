import type { ChannelType } from "@prisma/client";
import { z } from "zod";
import type {
  AdCopyContent,
  CampaignBrief,
  CampaignContentGenerator,
  ChannelRecommendation,
  LandingPageContent,
  RegistrationFormContent,
} from "@/lib/ai/interface";
import { TemplateContentGenerator } from "@/lib/ai/template-generator";

const LandingPageSchema = z.object({
  heroHeadline: z.string().min(1),
  heroSubheadline: z.string().min(1),
  eventSummary: z.string().min(1),
  agendaBullets: z.array(z.string().min(1)).min(2),
  ctaLabel: z.string().min(1),
});

const AdCopySchema = z.discriminatedUnion("channelType", [
  z.object({
    channelType: z.literal("GOOGLE_SEARCH"),
    headline: z.string().min(1),
    description: z.string().min(1),
    cta: z.string().min(1),
  }),
  z.object({
    channelType: z.literal("LINKEDIN_ADS"),
    headline: z.string().min(1),
    introText: z.string().min(1),
    cta: z.string().min(1),
  }),
  z.object({
    channelType: z.literal("META_ADS"),
    headline: z.string().min(1),
    primaryText: z.string().min(1),
    cta: z.string().min(1),
  }),
  z.object({
    channelType: z.literal("RETARGETING"),
    headline: z.string().min(1),
    primaryText: z.string().min(1),
    cta: z.string().min(1),
  }),
  z.object({
    channelType: z.literal("EMAIL_NURTURE"),
    subject: z.string().min(1),
    previewText: z.string().min(1),
    body: z.string().min(1),
    cta: z.string().min(1),
  }),
  z.object({
    channelType: z.literal("ORGANIC_SOCIAL"),
    postText: z.string().min(1),
    hashtags: z.array(z.string()),
    cta: z.string().min(1),
  }),
]);

export class LlmContentGenerator implements CampaignContentGenerator {
  private readonly fallback = new TemplateContentGenerator();

  private async requestJson<T>(
    systemPrompt: string,
    userPrompt: string,
    schema: z.ZodType<T>
  ): Promise<T | null> {
    const apiKey = process.env.LLM_API_KEY?.trim();
    if (!apiKey) return null;

    const provider = (process.env.LLM_PROVIDER ?? "openai").toLowerCase();
    const model = process.env.LLM_MODEL ?? "gpt-4o-mini";

    try {
      let rawText: string | undefined;

      if (provider === "gemini") {
        const geminiModel = model.startsWith("gemini") ? model : "gemini-2.0-flash";
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [
                {
                  role: "user",
                  parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }],
                },
              ],
              generationConfig: { responseMimeType: "application/json" },
            }),
          }
        );
        if (!res.ok) return null;
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      } else {
        const res = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
          }),
        });
        if (!res.ok) return null;
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        rawText = data.choices?.[0]?.message?.content;
      }

      if (!rawText) return null;
      const parsed = JSON.parse(rawText);
      const validated = schema.safeParse(parsed);
      return validated.success ? validated.data : null;
    } catch {
      return null;
    }
  }

  async generateRecommendations(
    brief: CampaignBrief
  ): Promise<ChannelRecommendation[]> {
    // Channel CPR math and budget allocation remain deterministic for reliable pacing.
    return this.fallback.generateRecommendations(brief);
  }

  async generateAdCopy(
    brief: CampaignBrief,
    channel: ChannelType,
    variationSeed: number
  ): Promise<AdCopyContent> {
    const prompt = `Generate compliant US higher-ed admissions ad copy for Connected University (connected.example.edu) as JSON.
Channel: ${channel}
Variation seed: ${variationSeed}
Brief: ${JSON.stringify(brief)}
Rules: Never promise guaranteed admission, 100% acceptance, guaranteed job placement, or promised salary. Respect channel char limits: GOOGLE_SEARCH (headline<=30, description<=90), LINKEDIN_ADS (headline<=70, introText<=150), META_ADS/RETARGETING (headline<=40, primaryText<=125), EMAIL_NURTURE (subject<=60).`;

    const result = await this.requestJson(
      "You are a US higher-education admissions marketing copywriter. Return valid JSON only matching the requested channelType schema.",
      prompt,
      AdCopySchema
    );

    if (result && result.channelType === channel) {
      return result;
    }
    return this.fallback.generateAdCopy(brief, channel, variationSeed);
  }

  async generateLandingPage(
    brief: CampaignBrief,
    variationSeed = 0
  ): Promise<LandingPageContent> {
    const prompt = `Generate a landing page JSON for Connected University (connected.example.edu).
Variation seed: ${variationSeed}
Brief: ${JSON.stringify(brief)}
Keys: heroHeadline, heroSubheadline, eventSummary, agendaBullets (array of 4 strings), ctaLabel. Never promise guaranteed admission or job placement.`;

    const result = await this.requestJson(
      "You are a US higher-education admissions copywriter. Return valid JSON only.",
      prompt,
      LandingPageSchema
    );

    return result ?? this.fallback.generateLandingPage(brief, variationSeed);
  }

  async generateRegistrationForm(
    brief: CampaignBrief
  ): Promise<RegistrationFormContent> {
    return this.fallback.generateRegistrationForm(brief);
  }
}
