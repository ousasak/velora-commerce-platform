import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  clearSessionCookie,
  hasCustomerRole,
  laravelApiUrl,
  setSessionCookie,
  TOKEN_COOKIE,
  UPSTREAM_TIMEOUT_MS,
} from "@/server/session";

export const maxDuration = 30;

type AuthUser = {
  roles?: Array<{ slug: string }>;
};

type AuthSuccess = {
  success: true;
  message: string;
  data: {
    user: AuthUser;
    token: string;
    token_type: string;
  };
};

export async function POST(request: NextRequest) {
  const body = await request.json();

  let upstream: Response;
  try {
    upstream = await fetch(laravelApiUrl("/auth/login"), {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        ...body,
        portal: "store",
      }),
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

  if (!hasCustomerRole(payload.data.user)) {
    return NextResponse.json(
      {
        success: false,
        message: "Only customer accounts can sign in to the store.",
        errors: {
          email: ["Only customer accounts can sign in to the store."],
        },
      },
      { status: 403 }
    );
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

export async function DELETE(request: NextRequest) {
  const token = request.cookies.get(TOKEN_COOKIE)?.value;

  if (token) {
    try {
      await fetch(laravelApiUrl("/auth/logout"), {
        method: "POST",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });
    } catch {
      // Clear local session cookie even if upstream logout fails.
    }
  }

  const response = NextResponse.json({
    success: true,
    message: "Logged out successfully",
    data: null,
  });

  clearSessionCookie(response);
  return response;
}
