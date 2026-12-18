import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  apiOrigin,
  clearSessionCookie,
  setSessionCookie,
  TOKEN_COOKIE,
  UPSTREAM_TIMEOUT_MS,
} from "@/server/session";

export const maxDuration = 30;

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

function isAllowedStorefrontPath(segments: string[], targetPath: string): boolean {
  if (
    segments.some(
      (segment) =>
        segment === "." ||
        segment === ".." ||
        segment.includes("..") ||
        segment.includes("\\")
    )
  ) {
    return false;
  }

  if (targetPath.includes("://") || !targetPath.startsWith("v1/")) {
    return false;
  }

  if (
    targetPath === "v1/admin" ||
    targetPath.startsWith("v1/admin/") ||
    targetPath === "v1/auth/refresh" ||
    targetPath === "v1/auth/admin-logout"
  ) {
    return false;
  }

  return true;
}

async function proxy(request: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  const targetPath = path.join("/");
  if (!isAllowedStorefrontPath(path, targetPath)) {
    return NextResponse.json(
      {
        success: false,
        message: "This endpoint is not available through the storefront proxy.",
      },
      { status: 404 }
    );
  }

  const url = new URL(request.url);
  const target = `${apiOrigin()}/api/${targetPath}${url.search}`;
  const token = request.cookies.get(TOKEN_COOKIE)?.value;

  const headers = new Headers();
  headers.set("Accept", "application/json");

  const contentType = request.headers.get("content-type");
  if (contentType) {
    headers.set("Content-Type", contentType);
  }

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const hasBody = !["GET", "HEAD"].includes(request.method);
  const body = hasBody ? await request.arrayBuffer() : undefined;

  try {
    const upstream = await fetch(target, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    const text = await upstream.text();
    const responseHeaders = new Headers();
    const upstreamContentType = upstream.headers.get("content-type");
    if (upstreamContentType) {
      responseHeaders.set("content-type", upstreamContentType);
    }
    responseHeaders.set("Cache-Control", "no-store, private");

    if (
      targetPath === "v1/account/password" &&
      request.method === "PUT" &&
      upstream.ok
    ) {
      try {
        const parsed = JSON.parse(text) as {
          success?: boolean;
          message?: string;
          data?: { token?: string } | null;
        };
        const nextToken = parsed?.data?.token;
        if (typeof nextToken === "string" && nextToken.length > 0) {
          const response = NextResponse.json(
            {
              ...parsed,
              data: null,
            },
            { status: upstream.status }
          );
          setSessionCookie(response, nextToken);
          return response;
        }
      } catch {
        // Fall through to standard response handling if JSON parsing fails.
      }
    }

    const response = new NextResponse(text, {
      status: upstream.status,
      headers: responseHeaders,
    });
    if (token && upstream.status === 401) {
      clearSessionCookie(response);
    }
    return response;
  } catch {
    return NextResponse.json(
      {
        success: false,
        message:
          "Laravel API unreachable (timeout). Check service health and LARAVEL_API_ORIGIN.",
      },
      { status: 503 }
    );
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
