import { useTranslation } from "react-i18next";

import { useOfflineQueue } from "../hooks/useOfflineQueue.js";

/**
 * Always-visible save-status chip.
 *
 * Surfaces the existing offline queue so a user always knows whether their work
 * reached the server, is sending, or is waiting for a connection. The queue
 * already handles retry; this chip just makes its state visible.
 */
export function SaveStateChip(): React.ReactElement | null {
  const { t } = useTranslation();
  const { online, pendingCount, syncing } = useOfflineQueue();

  let tone: "ok" | "sending" | "offline" = "ok";
  let label = t("savestate.saved");

  if (syncing) {
    tone = "sending";
    label = t("savestate.sending");
  } else if (!online || pendingCount > 0) {
    tone = "offline";
    label = t("savestate.waiting", { count: pendingCount });
  }

  return (
    <span
      className={`savestate savestate--${tone}`}
      role="status"
      aria-live="polite"
    >
      <span className="savestate__dot" aria-hidden="true" />
      {label}
    </span>
  );
}
