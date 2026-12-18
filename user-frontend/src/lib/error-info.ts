export type StoreErrorStatus = 400 | 401 | 403 | 404 | 408 | 429 | 500 | 503;

export type StoreErrorDescriptor = {
  status: StoreErrorStatus;
  titleKey:
    | "badRequestTitle"
    | "unauthorizedTitle"
    | "forbiddenTitle"
    | "notFoundTitle"
    | "timeoutTitle"
    | "rateLimitTitle"
    | "unavailableTitle"
    | "updateTitle"
    | "errorTitle";
  descriptionKey:
    | "badRequestDescription"
    | "unauthorizedDescription"
    | "forbiddenDescription"
    | "notFoundDescription"
    | "timeoutDescription"
    | "rateLimitDescription"
    | "unavailableDescription"
    | "updateDescription"
    | "errorDescription";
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

export function resolveStoreErrorInfo(
  error?: unknown,
  explicitStatus?: StoreErrorStatus
): StoreErrorDescriptor {
  if (explicitStatus) {
    return descriptorForStatus(explicitStatus);
  }

  if (isChunkLoadFailure(error)) {
    return {
      status: 503,
      titleKey: "updateTitle",
      descriptionKey: "updateDescription",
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

function descriptorForStatus(status: number): StoreErrorDescriptor {
  switch (status) {
    case 400:
      return {
        status: 400,
        titleKey: "badRequestTitle",
        descriptionKey: "badRequestDescription",
      };
    case 401:
      return {
        status: 401,
        titleKey: "unauthorizedTitle",
        descriptionKey: "unauthorizedDescription",
        requiresSignIn: true,
      };
    case 403:
      return {
        status: 403,
        titleKey: "forbiddenTitle",
        descriptionKey: "forbiddenDescription",
      };
    case 404:
      return {
        status: 404,
        titleKey: "notFoundTitle",
        descriptionKey: "notFoundDescription",
      };
    case 408:
    case 504:
      return {
        status: 408,
        titleKey: "timeoutTitle",
        descriptionKey: "timeoutDescription",
      };
    case 429:
      return {
        status: 429,
        titleKey: "rateLimitTitle",
        descriptionKey: "rateLimitDescription",
      };
    case 502:
    case 503:
      return {
        status: 503,
        titleKey: "unavailableTitle",
        descriptionKey: "unavailableDescription",
      };
    default:
      return {
        status: 500,
        titleKey: "errorTitle",
        descriptionKey: "errorDescription",
      };
  }
}
