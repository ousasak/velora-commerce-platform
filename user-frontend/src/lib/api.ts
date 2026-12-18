import { useAuthStore } from "@/stores/auth-store";
import type { ApiResponse } from "@/types/api";

export class ApiRequestError extends Error {
  readonly rawErrors: Record<string, string[]>;
  readonly fieldErrors: Record<string, string>;

  constructor(
    message: string,
    readonly status: number,
    errors: Record<string, string[]> = {}
  ) {
    super(message);
    this.name = "ApiRequestError";
    this.rawErrors = errors;
    this.fieldErrors = Object.fromEntries(
      Object.entries(errors).map(([field, messages]) => [
        field,
        messages.join(" "),
      ])
    );
  }
}

/**
 * Primary BFF client for browser storefront calls; proxies through
 * `/api/proxy/v1/*` with HTTP-only customer Sanctum cookies.
 */
export async function api<T>(
  path: string,
  init?: RequestInit
): Promise<{ ok: boolean; status: number; payload: ApiResponse<T> }> {
  const headers = new Headers(init?.headers);
  headers.set("Accept", "application/json");
  const isFormData =
    typeof FormData !== "undefined" && init?.body instanceof FormData;

  if (isFormData) {
    headers.delete("Content-Type");
  } else if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  try {
    const response = await fetch(`/api/proxy/v1${path}`, {
      ...init,
      credentials: "include",
      headers,
      cache: "no-store",
      signal: init?.signal ?? AbortSignal.timeout(10_000),
    });

    const text = await response.text();
    let payload: ApiResponse<T>;
    try {
      payload = JSON.parse(text) as ApiResponse<T>;
    } catch {
      payload = {
        success: false,
        message: response.ok
          ? "Received an invalid response from the server."
          : `Request failed with status ${response.status}.`,
      };
    }

    if (response.status === 401 && typeof window !== "undefined") {
      useAuthStore.getState().setUser(null);
    }

    return { ok: response.ok, status: response.status, payload };
  } catch {
    return {
      ok: false,
      status: 503,
      payload: {
        success: false,
        message: "API temporarily unavailable. Please try again.",
      },
    };
  }
}

export const storeApi = api;

export async function requestData<T>(
  path: string,
  init?: RequestInit,
  fallbackMessage = "Unable to complete the request."
): Promise<T> {
  const { ok, status, payload } = await api<T>(path, init);
  if (!ok || !payload.success) {
    const errors = "errors" in payload ? payload.errors ?? {} : {};
    throw new ApiRequestError(payload.message || fallbackMessage, status, errors);
  }
  return payload.data;
}
