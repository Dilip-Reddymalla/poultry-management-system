import { Prisma } from "@prisma/client";
import type { ErrorRequestHandler } from "express";
import { z } from "zod";

import { AppError } from "../utils/app-error.js";
import { logger } from "../config/logger.js";
import { reportUnhandledServerError } from "../services/unhandled-error.service.js";

// Maps a Zod issue code to a stable, UI-localizable rule code. Keep the values
// stable — the client renders friendly messages keyed by these codes.
//
// `isMissing` indicates the offending field was absent from the request body
// (undefined), which maps to REQUIRED rather than INVALID_FORMAT. Zod v4 does
// not expose a reliable `received` on invalid_type issues, so the middleware
// derives this from the parsed body instead of parsing message text.
function ruleCodeForIssue(issue: z.ZodIssue, isMissing: boolean): string {
  switch (issue.code) {
    case "invalid_type":
      return isMissing ? "REQUIRED" : "INVALID_FORMAT";
    case "too_small":
      return "TOO_SHORT";
    case "too_big":
      return "TOO_LONG";
    case "invalid_value":
      return "INVALID_OPTION";
    case "invalid_format":
      return "INVALID_FORMAT";
    case "custom":
      return "CUSTOM";
    default:
      return "INVALID_FORMAT";
  }
}

// Prisma error codes that represent an expected client-caused outcome. Modules
// normally translate their own constraint violations into a domain message; this
// map is the safety net so an untranslated one still reaches the frontend as a
// meaningful 4xx instead of a 500. Messages are deliberately generic — Prisma's
// `meta` carries table and column names and is never forwarded.
const PRISMA_ERROR_MAP: Record<string, { status: number; message: string }> = {
  P2000: { status: 400, message: "A provided value is too long" },
  P2002: { status: 409, message: "A record with these values already exists" },
  P2003: { status: 409, message: "Related record constraint failed" },
  P2024: { status: 503, message: "Database connection pool timed out while connecting. Please retry." },
  P2025: { status: 404, message: "Record not found" },
  P1001: { status: 503, message: "Database server is unreachable or waking up. Please retry." },
  P1002: { status: 503, message: "Database server timed out while connecting. Please retry." },
  P1008: { status: 503, message: "Database operation timed out. Please retry." },
};

export const errorMiddleware: ErrorRequestHandler = (
  err,
  req,
  res,
  _next,
) => {
  const reqLogger = req?.log || logger;

  if (err instanceof z.ZodError) {
    // fieldErrors stays under `errors` (unchanged contract); formErrors carries
    // object-level issues that belong to no single field. `errorCodes` maps the
    // same fields/forms to stable rule codes (REQUIRED, TOO_SHORT, ...) so the
    // client can render localized messages beside each input.
    const flattened = z.flattenError(err);

    const fieldErrorCodes: Record<string, string[]> = {};
    const formErrorCodes: string[] = [];
    const body = req.body as Record<string, unknown> | undefined;
    for (const issue of err.issues) {
      const isMissing =
        issue.path.length > 0 &&
        (body === undefined || body[String(issue.path[0])] === undefined);
      const rule = ruleCodeForIssue(issue, isMissing);
      if (issue.path.length === 0) {
        formErrorCodes.push(rule);
      } else {
        const field = String(issue.path[0]);
        (fieldErrorCodes[field] ||= []).push(rule);
      }
    }

    res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: flattened.fieldErrors,
      formErrors: flattened.formErrors,
      errorCodes: fieldErrorCodes,
      formErrorCodes,
    });

    return;
  }

  // Handle malformed JSON request body from body-parser
  if (err instanceof SyntaxError && "status" in err && (err as { status?: number }).status === 400 && "body" in err) {
    res.status(400).json({
      success: false,
      message: "Malformed JSON payload in request body",
    });

    return;
  }

  // Handle oversized JSON/urlencoded bodies — body-parser's PayloadTooLargeError
  // carries status 413 and type "entity.too.large". Without this it would fall
  // through to the generic 500 handler (and spam the System Admin alert).
  if (
    (err as { type?: string })?.type === "entity.too.large" &&
    (err as { status?: number })?.status === 413
  ) {
    res.status(413).json({
      success: false,
      message: "Request body is too large",
    });

    return;
  }

  if (err instanceof AppError) {
    const errorPayload = {
      path: req?.originalUrl || req?.url,
      statusCode: err.statusCode,
      err,
    };

    if (err.statusCode >= 500) {
      reqLogger.error(errorPayload, `[AppError ${err.statusCode}] ${err.message}`);
    } else {
      reqLogger.warn(errorPayload, `[AppError ${err.statusCode}] ${err.message}`);
    }

    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.code ? { code: err.code } : {}),
      ...(err.details ? err.details : {}),
    });

    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    const mapped = PRISMA_ERROR_MAP[err.code];

    if (mapped) {
      res.status(mapped.status).json({
        success: false,
        message: mapped.message,
      });

      return;
    }
  }

  // Handle client-initiated connection aborts (e.g. mobile camera frame upload cancelled)
  const isClientAbort =
    (err as Error)?.message === "Request aborted" ||
    (err as { code?: string })?.code === "ECONNABORTED" ||
    (err as { code?: string })?.code === "ERR_HTTP_REQUEST_ABORTED";

  if (isClientAbort) {
    reqLogger.warn(
      { path: req?.originalUrl || req?.url },
      "Client aborted request mid-flight",
    );

    if (!res.headersSent) {
      res.status(400).json({
        success: false,
        message: "Client closed connection before request could complete",
      });
    }

    return;
  }

  // Handle database connection timeouts (e.g. Neon serverless wake-up)
  const isDbConnectionTimeout =
    (typeof (err as Error)?.message === "string" &&
      ((err as Error).message.includes("timeout exceeded when trying to connect") ||
        (err as Error).message.toLowerCase().includes("connection timeout") ||
        (err as Error).message.includes("listOnTimeout") ||
        (err as { code?: string })?.code === "P2024" ||
        (err as { code?: string })?.code === "P1001" ||
        (err as { code?: string })?.code === "P1002" ||
        (err as { code?: string })?.code === "P1008")) ||
    err instanceof Prisma.PrismaClientInitializationError;

  if (isDbConnectionTimeout) {
    reqLogger.error(
      { err, path: req?.originalUrl || req?.url },
      "Database connection timed out during serverless wake-up / high load",
    );

    res.status(503).json({
      success: false,
      message: "Database temporarily unavailable while connecting. Please retry.",
    });

    return;
  }

  // Only genuinely unexpected failures are logged, so the log stays a signal of
  // real defects rather than a stream of ordinary validation/permission noise.
  reqLogger.error({ err, path: req?.originalUrl || req?.url }, "Unhandled internal server error");

  // Persist to system_error_logs and alert the System Admin via the central
  // unhandled-error service (single dependency, lower coupling).
  void reportUnhandledServerError(err, req);

  res.status(500).json({
    success: false,
    message: "Internal server error",
  });
};
