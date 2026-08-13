import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  QA_MODE_COOKIE,
  QA_MODE_COOKIE_VALUE,
  QA_MODE_MAX_AGE_SECONDS,
} from "@/lib/qa/constants";

/** Enable or exit Launch QA Mode. SUPER_ADMIN only. */
export async function POST(request: Request) {
  const session = await auth();
  if (session?.user?.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: { action?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (body.action !== "enable" && body.action !== "disable") {
    return NextResponse.json({ error: "action must be enable or disable" }, { status: 400 });
  }

  const active = body.action === "enable";
  const response = NextResponse.json({ active });

  if (active) {
    response.cookies.set({
      name: QA_MODE_COOKIE,
      value: QA_MODE_COOKIE_VALUE,
      path: "/",
      sameSite: "lax",
      maxAge: QA_MODE_MAX_AGE_SECONDS,
      secure: process.env.NODE_ENV === "production",
    });
  } else {
    response.cookies.set({ name: QA_MODE_COOKIE, value: "", path: "/", maxAge: 0 });
  }

  return response;
}
