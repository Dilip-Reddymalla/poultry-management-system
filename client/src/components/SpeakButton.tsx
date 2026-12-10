import { useTranslation } from "react-i18next";
import { Volume2 } from "lucide-react";
import type { SpeechLang } from "../lib/speech-registry.js";
import { getAudioUrl, invalidateAudioUrl } from "../lib/audio-cache.js";
import audioManifest from "../../public/audio/manifest.json";

interface SpeakButtonProps {
  /** Locale key whose text this button reads aloud (e.g. "common.save"). */
  labelKey: string;
  /** Preferred size: "sm" (inline, default) or "md". */
  size?: "sm" | "md";
  /** Explicit label; falls back to t(labelKey). */
  label?: string;
  className?: string;
}

const hasClip = (lang: SpeechLang, key: string): boolean =>
  Boolean(audioManifest[lang]?.includes(key));

/**
 * Shared singleton audio controller. A single Audio element is reused so that
 * playing one sentence automatically stops whichever was playing before — we
 * never have two recordings overlapping.
 */
const sharedAudio = typeof Audio !== "undefined" ? new Audio() : null;
let currentClipUrl: string | null = null;

function stopCurrent(): void {
  if (sharedAudio && currentClipUrl) {
    sharedAudio.pause();
    sharedAudio.currentTime = 0;
  }
  currentClipUrl = null;
}

function playClip(url: string): Promise<boolean> {
  if (!sharedAudio) return Promise.resolve(false);
  stopCurrent();
  currentClipUrl = url;
  sharedAudio.src = url;
  return sharedAudio.play().then(
    () => true,
    () => {
      currentClipUrl = null;
      return false;
    },
  );
}

/**
 * Small read-aloud button. Only renders when a real audio clip exists for the
 * current language (from the generated audio manifest). Clicking plays the
 * clip (offline-cached, re-downloaded if the cached copy is gone); starting a
 * new one stops the previous. No button is shown when a clip is missing — we
 * only speak what we have recordings for.
 */
export function SpeakButton({
  labelKey,
  size = "sm",
  label,
  className,
}: SpeakButtonProps): React.ReactElement | null {
  const { i18n, t } = useTranslation();
  const current = (i18n.language?.slice(0, 2) || "en") as SpeechLang;

  if (!hasClip(current, labelKey)) return null;

  const clipUrl = `/audio/${current}/${labelKey}.mp3`;
  const ariaLabel = label ?? t(labelKey);

  async function handleClick(): Promise<void> {
    // Resolve a playable blob URL (from cache or network). If a cached entry
    // was cleared, this re-downloads and re-stores it.
    let playUrl: string;
    try {
      playUrl = await getAudioUrl(clipUrl);
    } catch {
      return;
    }
    const ok = await playClip(playUrl);
    // If playback failed (e.g. a stale/corrupt cached entry), invalidate and
    // fetch once more before giving up.
    if (!ok) {
      try {
        await invalidateAudioUrl(clipUrl);
        playUrl = await getAudioUrl(clipUrl);
      } catch {
        return;
      }
      void playClip(playUrl);
    }
  }

  return (
    <button
      type="button"
      className={[
        "speak-btn",
        size === "md" ? "speak-btn--md" : "speak-btn--sm",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      onClick={handleClick}
      aria-label={ariaLabel}
      title={ariaLabel}
    >
      <Volume2 aria-hidden="true" />
      <span className="visually-hidden">{ariaLabel}</span>
    </button>
  );
}
