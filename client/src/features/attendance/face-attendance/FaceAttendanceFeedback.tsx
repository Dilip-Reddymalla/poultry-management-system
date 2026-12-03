import type React from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, CheckCircle2, Search } from "lucide-react";
import type { FrameProcessResult } from "../../../api/face-attendance.api.js";
import { styles } from "./face-attendance.styles.js";
import { SpeakButton } from "../../../components/SpeakButton.js";

interface FaceAttendanceFeedbackProps {
  result: FrameProcessResult | null;
  error: string | null;
  submitResult: { markedCount: number; duplicateCount: number } | null;
  onNavigateToManual: () => void;
}

export function FaceAttendanceFeedback({
  result,
  error,
  submitResult,
  onNavigateToManual,
}: FaceAttendanceFeedbackProps): React.ReactElement {
  const { t } = useTranslation();
  const liveFaces = result?.faces.filter((f) => f.status === "LIVE") ?? [];

  return (
    <>
      {/* Processing stats */}
      {result && (
        <div
          style={{
            display: "flex",
            gap: 16,
            flexWrap: "wrap",
            marginBottom: 16,
          }}
        >
          <div style={{ ...styles.card, flex: 1, minWidth: 140, textAlign: "center", marginBottom: 0 }}>
            <div style={{ fontSize: 28, fontWeight: 700, color: "#6366f1" }}>
              {result.faceCount}
            </div>
            <div style={{ fontSize: 13, color: "#6b7280" }}>
              {t("attendance.face.feedback.facesDetected")} <SpeakButton labelKey="attendance.face.feedback.facesDetected" />
            </div>
          </div>
          <div style={{ ...styles.card, flex: 1, minWidth: 140, textAlign: "center", marginBottom: 0 }}>
            <div style={{ fontSize: 28, fontWeight: 700, color: "#10b981" }}>
              {liveFaces.length}
            </div>
            <div style={{ fontSize: 13, color: "#6b7280" }}>
              {t("attendance.face.feedback.liveFaces")} <SpeakButton labelKey="attendance.face.feedback.liveFaces" />
            </div>
          </div>
          <div style={{ ...styles.card, flex: 1, minWidth: 140, textAlign: "center", marginBottom: 0 }}>
            <div style={{ fontSize: 28, fontWeight: 700, color: "#f59e0b" }}>
              {t("faceAttendanceFeedback.processTime", { ms: result.processTimeMs.toFixed(0) })}
            </div>
            <div style={{ fontSize: 13, color: "#6b7280" }}>{t("attendance.face.feedback.processTime")}</div>
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div
          style={{
            ...styles.error,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
          }}
        >
          <span><AlertTriangle size={15} style={{ verticalAlign: "middle", marginRight: 4 }} /> {error}</span>
          {(error.toLowerCase().includes("manual attendance") ||
            error.toLowerCase().includes("circuit breaker") ||
            error.toLowerCase().includes("unavailable") ||
            error.toLowerCase().includes("offline")) && (
              <button
                type="button"
                style={{
                  background: "#b91c1c",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: 6,
                  padding: "6px 14px",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                  boxShadow: "0 2px 4px rgba(185, 28, 28, 0.25)",
                }}
                onClick={onNavigateToManual}
              >
                {t("attendance.face.feedback.openManual")}
              </button>
            )}
        </div>
      )}

      {/* Submit result */}
      {submitResult && (
        <div
          style={{
            ...styles.summary,
            display: "flex",
            alignItems: "center",
            gap: 14,
            padding: "16px 20px",
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center" }} aria-hidden="true">
            <CheckCircle2 size={32} />
          </span>
          <div>
            <strong style={{ fontSize: 18 }}>{t("attendance.face.feedback.marked", { count: submitResult.markedCount })}</strong>
            {submitResult.duplicateCount > 0 && (
              <p style={{ margin: "2px 0 0", fontSize: 13 }}>
                {t("attendance.face.feedback.alreadyRecorded", { count: submitResult.duplicateCount })}
              </p>
            )}
          </div>
        </div>
      )}

      {/* No faces detected notice */}
      {result && result.faceCount === 0 && (
        <div
          style={{
            ...styles.card,
            background: "#fffbeb",
            border: "1px solid #fde68a",
            padding: "20px 24px",
            textAlign: "center",
          }}
        >
          <div style={{ marginBottom: 8 }}><Search size={32} aria-hidden="true" /></div>
          <div style={{ fontWeight: 700, color: "#92400e", fontSize: 16 }}>
            {t("attendance.face.feedback.noFacesTitle")}{" "}
            <SpeakButton labelKey="attendance.face.feedback.noFacesTitle" />
          </div>
          <div style={{ color: "#b45309", fontSize: 14, marginTop: 6, maxWidth: 600, margin: "6px auto 0" }}>
            {t("attendance.face.feedback.noFacesBody")}{" "}
            <SpeakButton labelKey="attendance.face.feedback.noFacesBody" />
          </div>
        </div>
      )}

      {/* Faces detected but none usable (low quality / blur / extreme angle / spoof) */}
      {result && result.faceCount > 0 && liveFaces.length === 0 && (
        <div
          style={{
            ...styles.card,
            background: "#fef2f2",
            border: "1px solid #fecaca",
            padding: "20px 24px",
            textAlign: "center",
          }}
        >
          <div style={{ marginBottom: 8 }}><AlertTriangle size={32} aria-hidden="true" /></div>
          <div style={{ fontWeight: 700, color: "#991b1b", fontSize: 16 }}>
            {t("attendance.face.feedback.cannotVerifyTitle")}{" "}
            <SpeakButton labelKey="attendance.face.feedback.cannotVerifyTitle" />
          </div>
          <div style={{ color: "#b91c1c", fontSize: 14, marginTop: 6, maxWidth: 600, margin: "6px auto 0" }}>
            {t("attendance.face.feedback.cannotVerifyBody")}{" "}
            <SpeakButton labelKey="attendance.face.feedback.cannotVerifyBody" />
          </div>
        </div>
      )}
    </>
  );
}
