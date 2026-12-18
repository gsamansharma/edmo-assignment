import type { CampaignContentGenerator } from "@/lib/ai/interface";
import { LlmContentGenerator } from "@/lib/ai/llm-generator";
import { TemplateContentGenerator } from "@/lib/ai/template-generator";

export function getContentGenerator(): CampaignContentGenerator {
  const provider = (
    process.env.CONTENT_GENERATOR_PROVIDER ?? "template"
  ).toLowerCase();
  const hasApiKey = Boolean(process.env.LLM_API_KEY?.trim());

  if (provider === "llm" && hasApiKey) {
    return new LlmContentGenerator();
  }

  return new TemplateContentGenerator();
}

export * from "@/lib/ai/interface";
export { TemplateContentGenerator } from "@/lib/ai/template-generator";
export { LlmContentGenerator } from "@/lib/ai/llm-generator";
