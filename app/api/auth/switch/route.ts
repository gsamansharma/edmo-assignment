import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getSessionUser,
  PERSONAS,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from "@/lib/auth/rbac";

const SwitchSchema = z.object({
  role: z.enum(["MARKETING", "ADMISSIONS_ADVISOR"]),
});

export async function GET(req: Request) {
  const user = await getSessionUser(req);
  return NextResponse.json({
    user,
    personas: Object.values(PERSONAS),
  });
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = SwitchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation error", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const role = parsed.data.role;
  const user = PERSONAS[role];
  const token = signSessionToken(role);

  const response = NextResponse.json({ user });
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 7,
  });

  return response;
}
