import crypto from "crypto";
import { env } from "../../config/env.js";
import { logger } from "../../config/logger.js";

// ---------------------------------------------------------------------------
// FCM HTTP v1 transport (recommended)
//
// Sends web-push notifications through the Firebase Cloud Messaging HTTP v1
// API using a service-account OAuth2 token, instead of the legacy
// /fcm/send endpoint that couples delivery to the VAPID sender identity.
// The client still subscribes with the VAPID public key; the registration
// token is parsed out of the legacy-style subscription endpoint.
// ---------------------------------------------------------------------------

function base64UrlEncode(buf: Buffer): string {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function isFcmV1Configured(): boolean {
  return Boolean(env.FCM_PROJECT_ID && env.FCM_CLIENT_EMAIL && resolvePrivateKey());
}

/**
 * Resolve the service-account private key from either the raw PEM
 * (FCM_PRIVATE_KEY) or a single-line base64-encoded PEM
 * (FCM_PRIVATE_KEY_BASE64), which some hosting platforms require because they
 * strip newlines from env values.
 */
function resolvePrivateKey(): string | null {
  if (env.FCM_PRIVATE_KEY) return env.FCM_PRIVATE_KEY;
  if (env.FCM_PRIVATE_KEY_BASE64) {
    try {
      const decoded = Buffer.from(env.FCM_PRIVATE_KEY_BASE64, "base64").toString("utf8");
      return decoded.includes("BEGIN") ? decoded : null;
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Extract the FCM registration token from a subscription endpoint.
 * Legacy browser push endpoints look like:
 *   https://fcm.googleapis.com/fcm/send/<token>
 */
export function extractFcmToken(endpoint: string): string | null {
  const match = endpoint.match(/\/fcm\/send\/(.+)$/);
  return match?.[1] ?? null;
}

let cachedAccessToken: { value: string; expiresAt: number } | null = null;

async function getAccessToken(): Promise<string> {
  const now = Date.now();
  if (cachedAccessToken && cachedAccessToken.expiresAt > now + 60000) {
    return cachedAccessToken.value;
  }

  const clientEmail = env.FCM_CLIENT_EMAIL;
  const privateKey = resolvePrivateKey();
  if (!clientEmail || !privateKey) {
    throw new Error("FCM service account not configured");
  }

  const iat = Math.floor(now / 1000);
  const exp = iat + 3600;
  const header = { alg: "RS256", typ: "JWT" };
  const claims = {
    iss: clientEmail,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat,
    exp,
  };

  const signingInput =
    base64UrlEncode(Buffer.from(JSON.stringify(header))) +
    "." +
    base64UrlEncode(Buffer.from(JSON.stringify(claims)));
  const signature = crypto.sign("RSA-SHA256", Buffer.from(signingInput), privateKey);
  const jwt = signingInput + "." + base64UrlEncode(signature);

  const form = new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion: jwt,
  });

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
  });
  const data = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) {
    throw new Error(`Failed to obtain FCM access token (HTTP ${res.status})`);
  }

  const expiresInMs = (data.expires_in ?? 3600) * 1000;
  cachedAccessToken = { value: data.access_token, expiresAt: now + expiresInMs };
  return data.access_token;
}

export interface FcmV1Message {
  token: string;
  title: string;
  body: string;
  linkUrl?: string;
  tag?: string;
}

/**
 * Send a push notification via the FCM HTTP v1 API.
 * Throws an error carrying `statusCode` (404 = unregistered token).
 */
export async function sendFcmV1(message: FcmV1Message): Promise<void> {
  const token = await getAccessToken();

  const body = {
    message: {
      token: message.token,
      notification: { title: message.title, body: message.body },
      webpush: {
        fcm_options: { link: message.linkUrl || "/notifications" },
        headers: { TTL: "86400" },
      },
    },
  };

  const res = await fetch(
    `https://fcm.googleapis.com/v1/projects/${env.FCM_PROJECT_ID}/messages:send`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
  );

  if (!res.ok) {
    const text = await res.text();
    const error = new Error(`FCM v1 send failed (HTTP ${res.status})`) as Error & {
      statusCode?: number;
      responseText?: string;
    };
    error.statusCode = res.status;
    error.responseText = text;
    throw error;
  }
}

export function logFcmUnavailable(): void {
  logger.warn(
    "FCM HTTP v1 not configured (FCM_PROJECT_ID / FCM_CLIENT_EMAIL / FCM_PRIVATE_KEY missing); falling back to legacy VAPID transport.",
  );
}
