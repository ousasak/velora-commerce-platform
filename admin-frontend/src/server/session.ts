import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { ADMIN_API_ORIGIN } from "@/lib/env";
import {
  coordinateRefresh,
  invalidateRefreshTokenCache,
  type RefreshOutcome,
  type SessionTokens,
} from "@/server/refresh-coordinator";

export const LARAVEL_API_ORIGIN = ADMIN_API_ORIGIN;

export const ACCESS_COOKIE = "velora_admin_token";
export const REFRESH_COOKIE = "velora_admin_refresh";
export const UPSTREAM_TIMEOUT_MS = 25_000;
const ACCESS_COOKIE_MAX_AGE = 15 * 60;
const REFRESH_COOKIE_MAX_AGE = 30 * 24 * 60 * 60;
const ADMIN_ROLES = new Set(["super-admin", "admin", "staff"]);
const SERVICE_UNAVAILABLE_BODY = JSON.stringify({
  success: false,
  message: "Authentication service temporarily unavailable.",
});

export { invalidateRefreshTokenCache, type SessionTokens };

export type AuthenticatedFetch = {
  response: Response;
  renewedTokens?: SessionTokens;
  clearCookies?: boolean;
};

export function laravelApiUrl(path: string): string {
  return `${LARAVEL_API_ORIGIN}/api/v1${path}`;
}

export function hasAdminRole(
  user?: { roles?: Array<{ slug: string }> } | null
): boolean {
  return Boolean(user?.roles?.some((role) => ADMIN_ROLES.has(role.slug)));
}

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

export function setSessionCookies(
  response: NextResponse,
  tokens: SessionTokens
) {
  response.cookies.set(
    ACCESS_COOKIE,
    tokens.accessToken,
    cookieOptions(ACCESS_COOKIE_MAX_AGE)
  );
  response.cookies.set(
    REFRESH_COOKIE,
    tokens.refreshToken,
    cookieOptions(REFRESH_COOKIE_MAX_AGE)
  );
}

export function clearSessionCookies(response: NextResponse) {
  response.cookies.set(ACCESS_COOKIE, "", cookieOptions(0));
  response.cookies.set(REFRESH_COOKIE, "", cookieOptions(0));
}

export function applySessionUpdate(
  response: NextResponse,
  result: Pick<AuthenticatedFetch, "clearCookies" | "renewedTokens">
) {
  if (result.clearCookies) {
    clearSessionCookies(response);
  } else if (result.renewedTokens) {
    setSessionCookies(response, result.renewedTokens);
  }
}

function serviceUnavailableResponse() {
  return NextResponse.json(
    {
      success: false,
      message: "Authentication service temporarily unavailable.",
    },
    { status: 503 }
  );
}

function tokensFromPayload(payload: unknown): SessionTokens | null {
  if (!payload || typeof payload !== "object" || !("data" in payload)) {
    return null;
  }

  const data = payload.data;
  if (
    !data ||
    typeof data !== "object" ||
    !("token" in data) ||
    !("refresh_token" in data)
  ) {
    return null;
  }

  const accessToken = data.token;
  const refreshToken = data.refresh_token;
  if (typeof accessToken !== "string" || typeof refreshToken !== "string") {
    return null;
  }

  return { accessToken, refreshToken };
}

async function performUpstreamRefresh(
  refreshToken: string
): Promise<RefreshOutcome> {
  let refreshResponse: Response;
  try {
    refreshResponse = await fetch(laravelApiUrl("/auth/refresh"), {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
      cache: "no-store",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch {
    return {
      ok: false,
      status: 503,
      bodyText: SERVICE_UNAVAILABLE_BODY,
      contentType: "application/json",
    };
  }

  if (refreshResponse.status === 401) {
    let bodyText = "";
    try {
      bodyText = await refreshResponse.text();
    } catch {
      bodyText = JSON.stringify({
        success: false,
        message: "Invalid or expired refresh session.",
      });
    }
    return {
      ok: false,
      status: 401,
      bodyText:
        bodyText ||
        JSON.stringify({
          success: false,
          message: "Invalid or expired refresh session.",
        }),
      contentType:
        refreshResponse.headers.get("content-type") || "application/json",
    };
  }

  if (!refreshResponse.ok) {
    return {
      ok: false,
      status: 503,
      bodyText: SERVICE_UNAVAILABLE_BODY,
      contentType: "application/json",
    };
  }

  let tokens: SessionTokens | null = null;
  try {
    tokens = tokensFromPayload(await refreshResponse.json());
  } catch {
    return {
      ok: false,
      status: 503,
      bodyText: SERVICE_UNAVAILABLE_BODY,
      contentType: "application/json",
    };
  }

  if (!tokens) {
    return {
      ok: false,
      status: 503,
      bodyText: SERVICE_UNAVAILABLE_BODY,
      contentType: "application/json",
    };
  }

  return { ok: true, tokens };
}

async function refreshAndRetry(
  target: string,
  init: RequestInit,
  refreshToken: string
): Promise<AuthenticatedFetch> {
  const outcome = await coordinateRefresh(refreshToken, performUpstreamRefresh);

  if (!outcome.ok) {
    return {
      response: new Response(outcome.bodyText, {
        status: outcome.status,
        headers: { "content-type": outcome.contentType },
      }),
      clearCookies: outcome.status === 401,
    };
  }

  const retryHeaders = new Headers(init.headers);
  retryHeaders.set("Authorization", `Bearer ${outcome.tokens.accessToken}`);

  try {
    const retry = await fetch(target, {
      ...init,
      headers: retryHeaders,
      cache: "no-store",
    });

    if (retry.status === 401) {
      invalidateRefreshTokenCache(refreshToken);
    }

    return {
      response: retry,
      renewedTokens: outcome.tokens,
      clearCookies: retry.status === 401,
    };
  } catch {
    return {
      response: serviceUnavailableResponse(),
      renewedTokens: outcome.tokens,
    };
  }
}

export async function fetchWithRefresh(
  request: NextRequest,
  target: string,
  init: RequestInit
): Promise<AuthenticatedFetch> {
  const accessToken = request.cookies.get(ACCESS_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;

  if (!accessToken && refreshToken) {
    return refreshAndRetry(target, init, refreshToken);
  }

  const headers = new Headers(init.headers);
  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const upstream = await fetch(target, {
    ...init,
    headers,
    cache: "no-store",
  });

  if (upstream.status !== 401) {
    return { response: upstream };
  }

  if (!refreshToken) {
    return {
      response: upstream,
      clearCookies: Boolean(accessToken),
    };
  }

  return refreshAndRetry(target, init, refreshToken);
}
