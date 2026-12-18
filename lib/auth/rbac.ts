import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { UserRole } from "@prisma/client";
import { recordAuditLog } from "@/lib/audit";

export const SESSION_COOKIE_NAME = "edmo_session";

export interface SessionUser {
  email: string;
  role: UserRole;
  name: string;
  title: string;
}

export const PERSONAS: Record<UserRole, SessionUser> = {
  MARKETING: {
    email: "maya.chen@connected.example.edu",
    role: "MARKETING",
    name: "Maya Chen",
    title: "Marketing Manager",
  },
  ADMISSIONS_ADVISOR: {
    email: "david.miller@connected.example.edu",
    role: "ADMISSIONS_ADVISOR",
    name: "David Miller",
    title: "Admissions Advisor",
  },
};

function getAuthSecret(): string {
  return (
    process.env.AUTH_SECRET?.trim() ||
    "dev-secret-change-in-production-32chars"
  );
}

export function signSessionToken(role: UserRole): string {
  const payload = Buffer.from(JSON.stringify({ role }), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionUser {
  if (!token) {
    return PERSONAS.MARKETING;
  }

  const parts = token.split(".");
  if (parts.length !== 2) {
    return PERSONAS.MARKETING;
  }

  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(payload)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return PERSONAS.MARKETING;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { role?: UserRole };
    if (decoded.role && decoded.role in PERSONAS) {
      return PERSONAS[decoded.role];
    }
  } catch {
    // Fall through to default persona
  }

  return PERSONAS.MARKETING;
}

function parseCookieHeader(
  cookieHeader: string | null,
  name: string
): string | undefined {
  if (!cookieHeader) return undefined;
  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const [k, ...rest] = pair.trim().split("=");
    if (k === name) {
      return decodeURIComponent(rest.join("="));
    }
  }
  return undefined;
}

export async function getSessionUser(req?: Request): Promise<SessionUser> {
  if (req) {
    const token = parseCookieHeader(
      req.headers.get("cookie"),
      SESSION_COOKIE_NAME
    );
    if (token) {
      return verifySessionToken(token);
    }
  }

  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    return verifySessionToken(token);
  } catch {
    // Outside Next.js request async context (e.g., direct Vitest call without cookie)
    return PERSONAS.MARKETING;
  }
}

export async function requireMarketingRole(
  req?: Request,
  context?: { campaignId?: string; entityType?: string; entityId?: string }
): Promise<
  | { authorized: true; user: SessionUser }
  | { authorized: false; user: SessionUser; response: NextResponse }
> {
  const user = await getSessionUser(req);

  if (user.role !== "MARKETING") {
    try {
      await recordAuditLog({
        campaignId: context?.campaignId ?? null,
        actorEmail: user.email,
        actorRole: user.role,
        action: "ACCESS_DENIED",
        entityType: context?.entityType ?? "API_ENDPOINT",
        entityId: context?.entityId ?? (req ? new URL(req.url).pathname : "unknown"),
        metadata: {
          reason: "Requires MARKETING role",
        },
      });
    } catch {
      // Do not fail 403 response if audit write fails
    }

    return {
      authorized: false,
      user,
      response: NextResponse.json(
        {
          error: "Forbidden",
          message:
            "Admissions Advisors do not have permission to access marketing campaign workflows.",
          actorRole: user.role,
        },
        { status: 403 }
      ),
    };
  }

  return { authorized: true, user };
}
