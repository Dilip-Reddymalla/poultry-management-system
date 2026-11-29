import type { Shift } from "../../api/types.js";
import { SHIFTS } from "../../api/types.js";
import { useTranslation } from "react-i18next";
import {
  SHIFT_TIMINGS,
  isTimeInShiftWindow,
  validateShiftTiming,
  type ShiftTimingRule,
} from "../../lib/shift-timing.js";

interface ShiftChoiceProps {
  value: Shift;
  onChange: (shift: Shift) => void;
  label?: string;
  errors?: string[] | undefined;
  shiftRules?: Record<Shift, ShiftTimingRule>;
  /** Compact mode: just short plain labels, no time-range subtitle, no live/off
   *  badges — used in the entry modals to keep the form light. */
  compact?: boolean;
}

export function ShiftChoice({
  value,
  onChange,
  label,
  errors,
  shiftRules = SHIFT_TIMINGS,
  compact = false,
}: ShiftChoiceProps): React.ReactElement {
  const { t } = useTranslation();
  const resolvedLabel = label ?? t("attendance.shift.label");
  const message = errors?.[0];
  const timingCheck = validateShiftTiming(value, new Date(), shiftRules);

  return (
    <div className="field">
      <span className="field__label">{resolvedLabel}</span>
      <div className="statuschoice" role="group" aria-label={resolvedLabel}>
        {SHIFTS.map((shift) => {
          const active = shift === value;
          const timing = shiftRules[shift] ?? SHIFT_TIMINGS[shift];
          const isLiveNow = timing ? isTimeInShiftWindow(timing) : false;
          const disabled = timing?.isEnabled === false;

          return (
            <button
              key={shift}
              type="button"
              disabled={disabled}
              className={
                active
                  ? `statuschoice__item statuschoice__item--active${compact ? " statuschoice__item--compact" : ""}`
                  : `statuschoice__item${compact ? " statuschoice__item--compact" : ""}`
              }
              data-tone="running"
              aria-pressed={active}
              title={compact ? (timing?.shortLabel ?? shift) : timing?.timeRange}
              onClick={() => {
                if (!disabled) {
                  onChange(shift);
                }
              }}
              style={{
                opacity: disabled ? 0.45 : 1,
                cursor: disabled ? "not-allowed" : "pointer",
                position: "relative",
              }}
            >
              <span className="statuschoice__dot" aria-hidden="true" />
              {compact ? (
                <span style={{ fontWeight: 600 }}>{timing?.shortLabel ?? shift}</span>
              ) : (
                <>
                  {isLiveNow && !disabled && (
                    <span
                      style={{
                        fontSize: "0.62rem",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        letterSpacing: "0.04em",
                        backgroundColor: "var(--moss, #2e7d32)",
                        color: "#fff",
                        padding: "1px 5px",
                        borderRadius: "999px",
                      }}
                    >
                      ● {t("attendance.shift.live")}
                    </span>
                  )}
                  {disabled && (
                    <span
                      style={{
                        fontSize: "0.62rem",
                        fontWeight: 700,
                        backgroundColor: "var(--surface-muted, #78716c)",
                        color: "#fff",
                        padding: "1px 5px",
                        borderRadius: "999px",
                      }}
                    >
                      {t("attendance.shift.off")}
                    </span>
                  )}
                </>
              )}
              {!compact && (
                <span style={{ fontWeight: 600 }}>{timing?.shortLabel ?? shift}</span>
              )}
            </button>
          );
        })}
      </div>
      {!compact && !timingCheck.allowed && (
        <p className="field__hint" style={{ color: "var(--clay, #d97706)", marginTop: "0.35rem" }}>
          ⚠️ <strong>{t("attendance.shift.note")}</strong> {timingCheck.message}
        </p>
      )}
      {message ? <p className="field__error">{message}</p> : null}
    </div>
  );
}
