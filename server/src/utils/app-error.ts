import { defaultCodeForStatus } from "./error-codes.js";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly details?: Record<string, any> | undefined;
  public readonly code: string;

  constructor(
    message: string,
    statusCode: number,
    details?: Record<string, any> | undefined,
    code?: string | undefined,
  ) {
    super(message);

    this.name = "AppError";
    this.statusCode = statusCode;
    // Every AppError carries a stable machine-readable code. A service can opt
    // into a specific code; otherwise a default is derived from the status so
    // the client always has a stable key to localize.
    this.code = code || defaultCodeForStatus(statusCode);
    if (details !== undefined) {
      this.details = details;
    }
  }
}