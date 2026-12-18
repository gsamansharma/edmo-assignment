import { NextResponse } from "next/server";
import { z } from "zod";
import { requireMarketingRole } from "@/lib/auth/rbac";

const ChatRequestSchema = z.object({
  message: z.string().min(1).max(1000),
});

export interface ParsedChatAction {
  intent: "CREATE_BRIEF" | "APPROVE_PLAN" | "GENERATE_DRAFTS" | "LAUNCH_CAMPAIGN" | "UNKNOWN";
  summary: string;
  brief?: {
    eventType: string;
    program: string;
    title: string;
    eventDateTime: string;
    audience: string;
    registrationGoal: number;
    paidBudget: number;
  };
}

function parseOfflineBrief(message: string): ParsedChatAction {
  const lower = message.toLowerCase();

  if (/\b(approve|lock)\b.*\bplan\b/.test(lower)) {
    return {
      intent: "APPROVE_PLAN",
      summary: "Approve the current channel plan and lock selected channels.",
    };
  }

  if (/\b(generate|create)\b.*\bdrafts?\b/.test(lower)) {
    return {
      intent: "GENERATE_DRAFTS",
      summary: "Generate ad copy, landing page, and registration form drafts.",
    };
  }

  if (/\blaunch\b/.test(lower)) {
    return {
      intent: "LAUNCH_CAMPAIGN",
      summary: "Run final compliance checks and launch the active campaign.",
    };
  }

  // Extract budget e.g. "$4,000" or "$4000" or "budget 4000"
  const budgetMatch = message.match(/\$\s?([\d,]+)|budget\s+(?:of\s+)?([\d,]+)/i);
  const paidBudget = budgetMatch
    ? Number((budgetMatch[1] ?? budgetMatch[2]).replace(/,/g, "")) || 4000
    : 4000;

  // Extract goal e.g. "120 registrations" or "goal 150"
  const goalMatch = message.match(/(\d+)\s*(?:registrations?|regs|attendees|signups?)|goal\s+(?:of\s+)?(\d+)/i);
  const registrationGoal = goalMatch
    ? Number(goalMatch[1] ?? goalMatch[2]) || 120
    : 120;

  // Extract eventType
  let eventType = "Webinar";
  if (/open\s*house/i.test(message)) eventType = "Open House";
  else if (/info\s*session/i.test(message)) eventType = "Info Session";
  else if (/campus\s*tour/i.test(message)) eventType = "Campus Tour";
  else if (/workshop/i.test(message)) eventType = "Workshop";

  // Extract program e.g. "for the Online MBA" or "for MS Data Science"
  const programMatch = message.match(
    /(?:for\s+(?:the\s+)?|about\s+)([A-Za-z0-9 &+\-]{2,45}?)(?=\s+(?:on|with|targeting|budget|goal|$))/i
  );
  const program = programMatch ? programMatch[1].trim() : "Online MBA";

  // Default eventDateTime: 14 days from now at 6:00 PM
  const defaultDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  defaultDate.setHours(18, 0, 0, 0);

  const audience = /mba|grad|master|executive/i.test(program)
    ? "Working professionals & prospective graduate students"
    : "Prospective undergraduate & transfer students";

  const title = `${program} ${eventType}`;

  return {
    intent: "CREATE_BRIEF",
    summary: `Create ${eventType} brief for ${program} with $${paidBudget.toLocaleString()} paid budget and ${registrationGoal} registration goal.`,
    brief: {
      eventType,
      program,
      title,
      eventDateTime: defaultDate.toISOString(),
      audience,
      registrationGoal,
      paidBudget,
    },
  };
}

export async function POST(req: Request) {
  const auth = await requireMarketingRole(req, {
    entityType: "ChatParser",
    entityId: "chat",
  });
  if (!auth.authorized) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = ChatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation error", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const action = parseOfflineBrief(parsed.data.message);
  return NextResponse.json({ action });
}
