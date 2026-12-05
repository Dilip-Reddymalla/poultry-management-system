import webpush from "web-push";
import { env } from "../../config/env.js";
import { logger } from "../../config/logger.js";
import { isFcmV1Configured } from "./fcm-v1.js";

let isVapidConfigured = false;

export function initializeWebPush(): void {
  if (env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY && env.VAPID_SUBJECT) {
    try {
      webpush.setVapidDetails(
        env.VAPID_SUBJECT,
        env.VAPID_PUBLIC_KEY,
        env.VAPID_PRIVATE_KEY,
      );
      isVapidConfigured = true;
      logger.info("✅ Web Push VAPID details configured successfully");
    } catch (error) {
      logger.error({ error }, "❌ Failed to configure Web Push VAPID details");
    }
  } else if (isFcmV1Configured()) {
    // FCM HTTP v1 is the recommended transport and is fully configured, so
    // Web Push is still available even though legacy VAPID keys are absent.
    logger.info("VAPID keys not set, but FCM HTTP v1 is configured; push will be sent via FCM.");
  } else {
    logger.warn("⚠️ Web Push VAPID keys not configured and FCM HTTP v1 not configured; push notifications disabled.");
  }
}

export function isPushAvailable(): boolean {
  if (!isVapidConfigured) {
    initializeWebPush();
  }
  return isVapidConfigured || isFcmV1Configured();
}

// Auto-initialize on import if env is present
initializeWebPush();

export { webpush };
