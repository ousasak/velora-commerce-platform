import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  laravelApiUrl,
  setSessionCookie,
  UPSTREAM_TIMEOUT_MS,
} from "@/server/session";

export const maxDuration = 30;

type AuthSuccess = {
  success: true;
  message: string;
  data: {
    user: unknown;
    token: string;
    token_type: string;
  };
};

export async function POST(request: NextRequest) {
  const body = await request.json();

  let upstream: Response;
  try {
    upstream = await fetch(laravelApiUrl("/auth/register"), {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "Authentication service temporarily unavailable.",
      },
      { status: 503 }
    );
  }

  const payload = (await upstream.json()) as AuthSuccess | {
    success: false;
    message: string;
    errors?: Record<string, string[]>;
  };

  if (!upstream.ok || !payload.success) {
    return NextResponse.json(payload, { status: upstream.status });
  }

  const response = NextResponse.json({
    success: true,
    message: payload.message,
    data: {
      user: payload.data.user,
    },
  });

  setSessionCookie(response, payload.data.token);
  return response;
}
