export type ErrorStatusCode = 400 | 401 | 403 | 404 | 408 | 429 | 500 | 503;

export type ErrorInfoDescriptor = {
  status: ErrorStatusCode;
  titleKey: string;
  descriptionKey: string;
  isChunkError?: boolean;
  requiresSignIn?: boolean;
};

type ErrorLike = {
  name?: string;
  message?: string;
  status?: unknown;
  statusCode?: unknown;
  response?: { status?: unknown };
  digest?: string;
};

function parseNumericStatus(error: ErrorLike): number | null {
  const candidates = [error.status, error.statusCode, error.response?.status];
  for (const candidate of candidates) {
    if (typeof candidate === "number" && Number.isInteger(candidate)) {
      return candidate;
    }
  }

  const match = error.message?.match(/\b(400|401|403|404|408|429|500|502|503|504)\b/);
  return match ? Number(match[1]) : null;
}

export function isChunkLoadFailure(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as ErrorLike;
  const message = err.message ?? "";
  return (
    err.name === "ChunkLoadError" ||
    /Loading chunk [\w-]+ failed|Failed to fetch dynamically imported module/i.test(
      message
    )
  );
}

function isNetworkFailure(error: ErrorLike): boolean {
  const message = error.message ?? "";
  return (
    error.name === "AbortError" ||
    error.name === "TimeoutError" ||
    /Failed to fetch|NetworkError|ECONNREFUSED|ENOTFOUND|network|unavailable/i.test(
      message
    )
  );
}

export function resolveErrorInfo(
  error?: unknown,
  explicitStatus?: ErrorStatusCode
): ErrorInfoDescriptor {
  if (explicitStatus) {
    return descriptorForStatus(explicitStatus);
  }

  if (isChunkLoadFailure(error)) {
    return {
      status: 503,
      titleKey: "Application update available",
      descriptionKey:
        "A newer version of the admin portal was deployed. Reload the page to continue.",
      isChunkError: true,
    };
  }

  if (error && typeof error === "object") {
    const err = error as ErrorLike;
    const detectedStatus = parseNumericStatus(err);
    if (detectedStatus !== null) {
      return descriptorForStatus(detectedStatus);
    }
    if (isNetworkFailure(err)) {
      return descriptorForStatus(503);
    }
  }

  return descriptorForStatus(500);
}

function descriptorForStatus(status: number): ErrorInfoDescriptor {
  switch (status) {
    case 400:
      return {
        status: 400,
        titleKey: "Invalid request",
        descriptionKey:
          "The submitted request could not be processed. Please review your input and try again.",
      };
    case 401:
      return {
        status: 401,
        titleKey: "Session expired",
        descriptionKey:
          "Your admin session has expired or requires sign-in before continuing.",
        requiresSignIn: true,
      };
    case 403:
      return {
        status: 403,
        titleKey: "Access denied",
        descriptionKey:
          "You do not have permission to view this admin page or perform this action.",
      };
    case 404:
      return {
        status: 404,
        titleKey: "Page not found",
        descriptionKey: "The requested admin page could not be found.",
      };
    case 408:
    case 504:
      return {
        status: 408,
        titleKey: "Request timed out",
        descriptionKey:
          "The server took too long to respond. Please try again in a moment.",
      };
    case 429:
      return {
        status: 429,
        titleKey: "Too many requests",
        descriptionKey:
          "Too many requests were sent in a short time. Please wait briefly and try again.",
      };
    case 502:
    case 503:
      return {
        status: 503,
        titleKey: "Service unavailable",
        descriptionKey:
          "The API or network connection is temporarily unavailable. Check your connection and retry.",
      };
    default:
      return {
        status: 500,
        titleKey: "Server error",
        descriptionKey:
          "An unexpected server error occurred. Please retry or contact technical support.",
      };
  }
}
