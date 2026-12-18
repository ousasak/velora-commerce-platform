import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  clearSessionCookie,
  hasCustomerRole,
  laravelApiUrl,
  TOKEN_COOKIE,
  UPSTREAM_TIMEOUT_MS,
} from "@/server/session";

export const maxDuration = 30;

type AuthUser = {
  roles?: Array<{ slug: string }>;
};

export async function GET(request: NextRequest) {
  const token = request.cookies.get(TOKEN_COOKIE)?.value;

  if (!token) {
    return NextResponse.json(
      {
        success: false,
        message: "Unauthenticated",
      },
      { status: 401 }
    );
  }

  try {
    const upstream = await fetch(laravelApiUrl("/auth/me"), {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    let payload: unknown = null;
    try {
      payload = await upstream.json();
    } catch {
      payload = {
        success: false,
        message: "Invalid auth response from API",
      };
    }

    if (!upstream.ok) {
      const response = NextResponse.json(payload, { status: upstream.status });
      if (upstream.status === 401) {
        clearSessionCookie(response);
      }
      return response;
    }

    const user = (payload as { data?: { user?: AuthUser } })?.data?.user;
    if (!hasCustomerRole(user)) {
      const response = NextResponse.json(
        {
          success: false,
          message: "Only customer accounts can use the storefront.",
        },
        { status: 403 }
      );
      clearSessionCookie(response);
      return response;
    }

    return NextResponse.json(payload);
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "Authentication service temporarily unavailable",
      },
      { status: 503 }
    );
  }
}
