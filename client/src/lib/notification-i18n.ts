import type { TFunction } from "i18next";
import type { NotificationItem } from "../api/notifications.js";

/**
 * Resolves display text for an in-app notification. When the server attached a
 * translation key (metadata.i18nKey), render the message in the user's current
 * language via the app's own locale files. Otherwise fall back to the raw
 * title/body the server stored (English).
 */
export function notificationText(
  item: NotificationItem,
  t: TFunction,
): { title: string; body: string } {
  const meta = (item.metadata ?? {}) as {
    i18nKey?: string;
    i18nParams?: Record<string, string>;
  };

  if (meta.i18nKey) {
    const params = meta.i18nParams ?? {};
    return {
      title: t(`${meta.i18nKey}.title`, params) || item.title,
      body: t(`${meta.i18nKey}.body`, params) || item.body,
    };
  }

  return { title: item.title, body: item.body };
}
