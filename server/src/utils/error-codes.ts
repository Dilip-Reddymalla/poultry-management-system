/**
 * Stable error codes returned by the API.
 *
 * The client maps these to friendly, localized messages — it never renders
 * English server text directly. A code is a machine-readable key that stays
 * stable across UI language changes; the `message` field is a developer-facing
 * fallback only.
 *
 * When a service throws an `AppError` without an explicit code, the error
 * middleware derives a default from the HTTP status via `defaultForStatus`.
 */

/** Domain-specific codes. Add entries here as services adopt explicit codes. */
export const ErrorCodes = {
  // Attendance domain
  SHED_MISMATCH: "SHED_MISMATCH",
  ALREADY_APPROVED: "ALREADY_APPROVED",
  EMPLOYEE_NOT_FOUND: "EMPLOYEE_NOT_FOUND",
  WORKER_NOT_FOUND: "WORKER_NOT_FOUND",
  SHED_NOT_FOUND: "SHED_NOT_FOUND",
  ATTENDANCE_NOT_FOUND: "ATTENDANCE_NOT_FOUND",
  RECORD_FOR_INACTIVE_PERSON: "RECORD_FOR_INACTIVE_PERSON",
  EMPLOYEE_PHONE_REQUIRED: "EMPLOYEE_PHONE_REQUIRED",

  // Generic fallbacks (derived from status when a service omits a code)
  BAD_REQUEST: "BAD_REQUEST",
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  TOO_MANY_REQUESTS: "TOO_MANY_REQUESTS",
  INTERNAL: "INTERNAL",
} as const;

export type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];

/**
 * Return a stable code for a status code when a service did not supply one.
 * This guarantees every AppError response carries a code, so the client always
 * has a stable key to translate.
 */
export function defaultCodeForStatus(status: number): ErrorCode {
  if (status === 401) return ErrorCodes.UNAUTHORIZED;
  if (status === 403) return ErrorCodes.FORBIDDEN;
  if (status === 404) return ErrorCodes.NOT_FOUND;
  if (status === 409) return ErrorCodes.CONFLICT;
  if (status === 429) return ErrorCodes.TOO_MANY_REQUESTS;
  if (status >= 500) return ErrorCodes.INTERNAL;
  return ErrorCodes.BAD_REQUEST;
}
