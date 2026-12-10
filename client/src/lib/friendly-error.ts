import type { TFunction } from "i18next";

import type { ApiError } from "../api/client.js";

/**
 * Map a stable server error code (S1) to a locale key.
 *
 * The key resolves to a friendly sentence plus "what to do next" — never raw
 * English server text. Codes not listed here fall back to the status-based
 * default, which is also friendly and localized.
 */
function codeKey(code: string): string | null {
  switch (code) {
    case "SHED_MISMATCH":
      return "error.code.SHED_MISMATCH";
    case "ALREADY_APPROVED":
      return "error.code.ALREADY_APPROVED";
    case "EMPLOYEE_NOT_FOUND":
      return "error.code.EMPLOYEE_NOT_FOUND";
    case "WORKER_NOT_FOUND":
      return "error.code.WORKER_NOT_FOUND";
    case "SHED_NOT_FOUND":
      return "error.code.SHED_NOT_FOUND";
    case "ATTENDANCE_NOT_FOUND":
      return "error.code.ATTENDANCE_NOT_FOUND";
    case "RECORD_FOR_INACTIVE_PERSON":
      return "error.code.RECORD_FOR_INACTIVE_PERSON";
    case "EMPLOYEE_PHONE_REQUIRED":
      return "error.code.EMPLOYEE_PHONE_REQUIRED";
    default:
      return null;
  }
}

const STATUS_KEYS: Record<number, string> = {
  0: "error.offline",
  401: "error.sessionEnded",
  403: "error.forbidden",
  404: "error.notFound",
  409: "error.conflict",
  429: "error.tooManyAttempts",
  500: "error.serverProblem",
};

/**
 * Resolve an ApiError to a friendly, localized message. Uses the stable server
 * `code` when known, otherwise a status-based default. Never surfaces raw
 * English server text as a primary message.
 */
export function friendlyErrorMessage(error: ApiError, t: TFunction): string {
  if (error.code) {
    const key = codeKey(error.code);
    if (key) return t(key);
  }

  const statusKey = STATUS_KEYS[error.status];
  if (statusKey) return t(statusKey);

  return t("error.generic");
}
