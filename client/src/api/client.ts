/**
 * The single door to the API. Every request goes through here so the base URL,
 * the session cookie, JSON handling and error shape are decided in one place.
 */

import { cacheGet, cachePut } from "../lib/http-cache.js";
import { needsSameOriginCookies } from "../lib/platform.js";

/**
 * On Apple devices (Safari / iOS) third-party cookies are blocked by ITP, so we
 * route the API through a same-origin reverse proxy ("/api"). Everywhere else
 * we keep the configured cross-origin API URL.
 */
const sameOriginApi = import.meta.env.PROD && needsSameOriginCookies();

const rawBaseUrl: unknown = sameOriginApi
  ? "/api"
  : import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL;

export const API_BASE_URL = (
  typeof rawBaseUrl === "string" && rawBaseUrl.trim().length > 0
    ? rawBaseUrl.trim()
    : "http://localhost:5000/api"
).replace(/\/+$/, "");

export type FieldErrors = Record<string, string[]>;

/** Normalized failure: every error path in the app throws one of these. */
export class ApiError extends Error {
  /** HTTP status, or 0 when the request never reached the server. */
  readonly status: number;
  /** Stable machine-readable code from the server (S1), when present. */
  readonly code?: string;
  /** Per-field messages from Zod validation, keyed by field name. */
  readonly fieldErrors: FieldErrors;
  /** Validation messages that belong to the form as a whole. */
  readonly formErrors: string[];

  constructor(
    status: number,
    message: string,
    fieldErrors: FieldErrors = {},
    formErrors: string[] = [],
    code?: string,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.formErrors = formErrors;
    if (code !== undefined) {
      this.code = code;
    }
  }

  /** True when the user is signed in but lacks the required permission. */
  get isForbidden(): boolean {
    return this.status === 403;
  }
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  query?: Record<string, any>;
  signal?: AbortSignal | undefined;
  /**
   * Sign-in endpoints answer 401 for wrong credentials, which is a form error
   * rather than an expired session, so they opt out of the global handler.
   */
  keepSessionOnUnauthorized?: boolean;
  /** @internal — set on a retry after a silent token refresh, to bound retries. */
  _retried?: boolean;
}

type SessionExpiredHandler = () => void;
type SessionRefreshedHandler = (user: unknown) => void;

let sessionExpiredHandler: SessionExpiredHandler | null = null;
let sessionRefreshedHandler: SessionRefreshedHandler | null = null;

/** AuthProvider registers here so any 401 drops the app back to sign-in. */
export function setSessionExpiredHandler(
  handler: SessionExpiredHandler | null,
): void {
  sessionExpiredHandler = handler;
}

/**
 * AuthProvider registers here to receive the new user object after a silent
 * token refresh, so the in-memory session stays current without a page reload.
 */
export function setSessionRefreshedHandler(
  handler: SessionRefreshedHandler | null,
): void {
  sessionRefreshedHandler = handler;
}

// ---------------------------------------------------------------------------
// Silent token refresh (single-flight)
// ---------------------------------------------------------------------------

/**
 * A single-flight promise for the in-progress token refresh.
 * All concurrent requests that hit 401 share one refresh call.
 */
let refreshingPromise: Promise<boolean> | null = null;

/**
 * Attempt to silently refresh the access token using the httpOnly refresh cookie.
 * Returns true if the refresh succeeded (new access token cookie is set),
 * false if the refresh token is also expired / revoked / missing.
 */
export async function tryRefreshToken(): Promise<boolean> {
  // If a refresh is already in progress, wait for it rather than making a second call.
  if (refreshingPromise) return refreshingPromise;

  refreshingPromise = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: "POST",
        credentials: "include", // Must send the refresh cookie
        headers: { "Content-Type": "application/json" },
      });

      if (!response.ok) return false;

      // Update in-memory session with the refreshed user data
      const data = await response.json().catch(() => null);
      if (data?.user && sessionRefreshedHandler) {
        sessionRefreshedHandler(data.user);
      }

      return true;
    } catch {
      return false;
    } finally {
      refreshingPromise = null;
    }
  })();

  return refreshingPromise;
}


function buildUrl(
  path: string,
  query: ApiRequestOptions["query"] | undefined,
): string {
  // On the Apple/Safari same-origin path, API_BASE_URL is relative ("/api").
  // new URL() requires an absolute base, so resolve it against the app origin.
  const base =
    API_BASE_URL.startsWith("/") && typeof window !== "undefined"
      ? `${window.location.origin}${API_BASE_URL}`
      : API_BASE_URL;

  const url = new URL(`${base}${path}`);

  if (query && typeof query === "object") {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }

  return url.toString();
}

interface ErrorEnvelope {
  message?: unknown;
  errors?: unknown;
  formErrors?: unknown;
  code?: unknown;
}

function readFieldErrors(errors: unknown): FieldErrors {
  if (typeof errors !== "object" || errors === null) {
    return {};
  }

  const result: FieldErrors = {};

  for (const [field, messages] of Object.entries(errors)) {
    if (Array.isArray(messages)) {
      result[field] = messages.filter(
        (message): message is string => typeof message === "string",
      );
    }
  }

  return result;
}

function readFormErrors(formErrors: unknown): string[] {
  return Array.isArray(formErrors)
    ? formErrors.filter((message): message is string => typeof message === "string")
    : [];
}

const FALLBACK_MESSAGES: Record<number, string> = {
  401: "Your session has ended. Sign in again to continue.",
  403: "You do not have permission to do that.",
  404: "That record no longer exists.",
  429: "Too many attempts. Wait a moment and try again.",
  500: "The server ran into a problem. Try again.",
};

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { method = "GET", body, query, signal } = options;
  const url = buildUrl(path, query);
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;

  let response: Response;

  try {
    response = await fetch(url, {
      method,
      // The session lives in an httpOnly cookie, so every call must carry it.
      credentials: "include",
      headers:
        body === undefined || isFormData ? {} : { "Content-Type": "application/json" },
      ...(body === undefined
        ? {}
        : { body: isFormData ? body : JSON.stringify(body) }),
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }

    // Offline fallback: serve the last successful response for this GET if we
    // have one cached, so the app stays usable without a connection.
    const cached = await cacheGet(url);
    if (cached !== undefined) {
      return cached as T;
    }

    throw new ApiError(
      0,
      "Cannot reach the server. Check that the API is running.",
    );
  }

  const payload: unknown =
    response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    const envelope = (payload ?? {}) as ErrorEnvelope;

    const message =
      typeof envelope.message === "string"
        ? envelope.message
        : (FALLBACK_MESSAGES[response.status] ?? "Something went wrong.");

    const code = typeof envelope.code === "string" ? envelope.code : undefined;

    if (
      response.status === 401 &&
      !options.keepSessionOnUnauthorized &&
      !options._retried
    ) {
      // ---------------------------------------------------------------
      // Silent refresh: attempt to renew the access token using the
      // httpOnly refresh cookie before kicking the user to sign-in.
      // ---------------------------------------------------------------
      const refreshed = await tryRefreshToken();
      if (refreshed) {
        // Token renewed — retry the original request exactly once. The
        // `_retried` marker prevents an infinite refresh/retry loop if the
        // retried request also comes back 401.
        return apiRequest<T>(path, { ...options, _retried: true });
      }

      // Refresh also failed — session is truly gone.
      sessionExpiredHandler?.();
    }

    throw new ApiError(
      response.status,
      message,
      readFieldErrors(envelope.errors),
      readFormErrors(envelope.formErrors),
      code,
    );
  }

  // Cache successful GET responses for offline reads.
  if (method === "GET" && response.status === 200) {
    void cachePut(url, payload);
  }

  return payload as T;
}

// Convenience wrapper so callers can write `apiClient.get(...)` instead of
// `apiRequest(path, { method: "GET", ... })`.
export const apiClient = {
  get<T = any>(path: string, options?: Omit<ApiRequestOptions, "method" | "body">): Promise<T> {
    return apiRequest<T>(path, { ...options, method: "GET" });
  },
  post<T = any>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, "method" | "body">): Promise<T> {
    return apiRequest<T>(path, { ...options, method: "POST", body });
  },
  patch<T = any>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, "method" | "body">): Promise<T> {
    return apiRequest<T>(path, { ...options, method: "PATCH", body });
  },
  put<T = any>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, "method" | "body">): Promise<T> {
    return apiRequest<T>(path, { ...options, method: "PUT", body });
  },
  delete<T = any>(path: string, options?: Omit<ApiRequestOptions, "method" | "body">): Promise<T> {
    return apiRequest<T>(path, { ...options, method: "DELETE" });
  },
};
