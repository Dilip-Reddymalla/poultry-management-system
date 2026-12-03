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
 * never have two recordings overlapping. If a clip is not mapped, we fall back
 * to the browser's speechSynthesis in the current language so the read-aloud
 * still works everywhere.
 */
const sharedAudio = typeof Audio !== "undefined" ? new Audio() : null;
let currentClipUrl: string | null = null;
let currentSpeech: SpeechSynthesisUtterance | null = null;

function stopCurrent(): void {
  if (sharedAudio && currentClipUrl) {
    sharedAudio.pause();
    sharedAudio.currentTime = 0;
  }
  currentClipUrl = null;
  if (currentSpeech && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  currentSpeech = null;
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

function speakText(text: string, lang: SpeechLang): void {
  if (!("speechSynthesis" in window)) return;
  stopCurrent();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang === "hi" ? "hi-IN" : lang === "te" ? "te-IN" : "en-IN";
  u.rate = 0.95;
  currentSpeech = u;
  window.speechSynthesis.speak(u);
}

/**
 * Small read-aloud button. Renders a speaker icon next to a sentence and plays
 * it on click in the current language — using the mapped audio clip if one
 * exists, otherwise the browser's text-to-speech. Only one thing plays at a
 * time: starting a new one stops the previous.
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
  const sentenceText = sentence[current];

  function handleClick(): void {
    if (clipUrl) {
      playClip(clipUrl);
    } else {
      speakText(sentenceText, current);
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
