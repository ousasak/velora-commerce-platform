import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  applySessionUpdate,
  clearSessionCookies,
  fetchWithRefresh,
  hasAdminRole,
  laravelApiUrl,
  UPSTREAM_TIMEOUT_MS,
} from "@/server/session";

export const maxDuration = 30;

type AuthUser = {
  roles?: Array<{ slug: string }>;
};

export async function GET(request: NextRequest) {
  try {
    const result = await fetchWithRefresh(request, laravelApiUrl("/auth/me"), {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    const upstream = result.response;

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
      applySessionUpdate(response, result);
      return response;
    }

    const user = (payload as { data?: { user?: AuthUser } })?.data?.user;
    if (!hasAdminRole(user)) {
      const response = NextResponse.json(
        {
          success: false,
          message:
            "Only Super Admin, Admin, or Staff accounts can use the admin portal.",
        },
        { status: 403 }
      );
      clearSessionCookies(response);
      return response;
    }

    const response = NextResponse.json(payload);
    applySessionUpdate(response, result);
    return response;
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
