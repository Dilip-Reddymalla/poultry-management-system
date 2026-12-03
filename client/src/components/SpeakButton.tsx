import { useTranslation } from "react-i18next";
import { Volume2 } from "lucide-react";
import { SPEECH_SENTENCES, type SpeechLang } from "../lib/speech-registry.js";

interface SpeakButtonProps {
  /** Stable sentence id from the speech registry. */
  sentenceId: string;
  /** Preferred size: "sm" (inline, default) or "md". */
  size?: "sm" | "md";
  /** Hidden label for screen readers; falls back to the sentence text. */
  label?: string;
  className?: string;
}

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

function playClip(url: string): void {
  if (!sharedAudio) return;
  stopCurrent();
  currentClipUrl = url;
  sharedAudio.src = url;
  void sharedAudio.play().catch(() => {
    currentClipUrl = null;
  });
}

/**
 * Small read-aloud button. Renders a speaker icon next to a sentence and plays
 * the matching clip for the current language on click. Only one sentence plays
 * at a time: starting a new one stops the previous.
 *
 * Clips are supplied per language in `lib/speech-registry.ts`. Until a clip is
 * mapped the button is quiet (no-op) so the UI is stable; the button still
 * renders so it can be wired up once recordings are provided.
 */
export function SpeakButton({
  sentenceId,
  size = "sm",
  label,
  className,
}: SpeakButtonProps): React.ReactElement | null {
  const { i18n } = useTranslation();
  const current = (i18n.language?.slice(0, 2) || "en") as SpeechLang;
  const sentence = SPEECH_SENTENCES.find((s) => s.id === sentenceId);

  if (!sentence) return null;

  const clipUrl = sentence.clips[current];
  const ariaLabel = label ?? sentence[current];

  function handleClick(): void {
    if (!clipUrl) return; // quiet until a clip is mapped
    playClip(clipUrl);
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
      title={clipUrl ? ariaLabel : undefined}
      data-clip-ready={clipUrl ? "true" : "false"}
    >
      <Volume2 aria-hidden="true" />
      <span className="visually-hidden">{ariaLabel}</span>
    </button>
  );
}
