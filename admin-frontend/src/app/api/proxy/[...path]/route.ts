import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  applySessionUpdate,
  fetchWithRefresh,
  LARAVEL_API_ORIGIN,
  UPSTREAM_TIMEOUT_MS,
} from "@/server/session";

export const maxDuration = 30;

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

async function proxy(request: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  const hasTraversal = path.some(
    (segment) =>
      segment === "." ||
      segment === ".." ||
      segment.includes("..") ||
      segment.includes("\\")
  );
  const targetPath = path.join("/");
  if (
    hasTraversal ||
    targetPath.includes("://") ||
    !targetPath.startsWith("v1/") ||
    targetPath === "v1/auth/refresh"
  ) {
    return NextResponse.json(
      {
        success: false,
        message: "This endpoint is not available through the admin proxy.",
      },
      { status: 404 }
    );
  }

  const url = new URL(request.url);
  const target = `${LARAVEL_API_ORIGIN}/api/${targetPath}${url.search}`;

  const headers = new Headers();
  headers.set("Accept", "application/json");

  const contentType = request.headers.get("content-type");
  if (contentType) {
    headers.set("Content-Type", contentType);
  }

  const hasBody = !["GET", "HEAD"].includes(request.method);
  const body = hasBody ? await request.arrayBuffer() : undefined;

  try {
    const result = await fetchWithRefresh(request, target, {
      method: request.method,
      headers,
      body,
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    const bodyBuffer = await result.response.arrayBuffer();
    const responseHeaders = new Headers();
    const upstreamContentType = result.response.headers.get("content-type");
    if (upstreamContentType) {
      responseHeaders.set("content-type", upstreamContentType);
    }
    responseHeaders.set("Cache-Control", "no-store, private");

    const response = new NextResponse(bodyBuffer, {
      status: result.response.status,
      headers: responseHeaders,
    });
    applySessionUpdate(response, result);

    return response;
  } catch {
    return NextResponse.json(
      {
        success: false,
        message:
          "Laravel API unreachable. Check the service and LARAVEL_API_ORIGIN.",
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
