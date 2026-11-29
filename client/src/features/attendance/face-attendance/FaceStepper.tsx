import { useTranslation } from "react-i18next";
import { Camera, CheckCircle2, Settings2, UserCheck } from "lucide-react";

interface FaceStepperProps {
  /** 1..4: setup → capture → confirm → done */
  current: number;
}

const STEPS = [
  { icon: Settings2, key: "faceAttendance.step.setup" },
  { icon: Camera, key: "faceAttendance.step.capture" },
  { icon: UserCheck, key: "faceAttendance.step.confirm" },
  { icon: CheckCircle2, key: "faceAttendance.step.done" },
] as const;

/**
 * A compact progress rail that maps the four phases of the face-attendance
 * flow (setup → capture → confirm → done) so field staff always know where
 * they are. It is additive — it does not gate or hide the underlying steps.
 */
export function FaceStepper({ current }: FaceStepperProps): React.ReactElement {
  const { t } = useTranslation();

  return (
    <nav
      aria-label={t("faceAttendance.step.ariaLabel")}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 6,
        flexWrap: "wrap" as const,
        padding: "10px 14px",
        borderRadius: 10,
        background: "var(--surface, #fff)",
        border: "1px solid var(--border, #e5e7eb)",
        marginBottom: 18,
      }}
    >
      {STEPS.map((step, index) => {
        const n = index + 1;
        const active = n === current;
        const completed = n < current;
        const Icon = step.icon;
        return (
          <div
            key={step.key}
            role="listitem"
            style={{ display: "flex", alignItems: "center", gap: 6 }}
          >
            {index > 0 && (
              <span aria-hidden="true" style={{ color: "var(--text-secondary, #9ca3af)", fontSize: 14 }}>
                →
              </span>
            )}
            <span
              aria-current={active ? "step" : undefined}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                fontWeight: 600,
                fontSize: 13,
                color: active
                  ? "var(--primary, #6366f1)"
                  : completed
                    ? "var(--text-primary, #1a1a2e)"
                    : "var(--text-secondary, #9ca3af)",
              }}
            >
              <Icon
                size={16}
                strokeWidth={active ? 2.5 : 2}
                color={completed ? "#10b981" : undefined}
                aria-hidden="true"
              />
              {t(step.key)}
            </span>
          </div>
        );
      })}
    </nav>
  );
}
