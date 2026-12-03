import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Bot, Globe } from "lucide-react";
import { statusLabel, formatDate } from "../../lib/display.js";
import { Button, StatusTag } from "../../components/ui.js";
import { SpeakButton } from "../../components/SpeakButton.js";
import { AttendanceAvatar } from "./AttendanceAvatar.js";
import type { Attendance } from "../../api/types.js";

interface AttendanceApprovalsInspectionModalProps {
  record: Attendance;
  isMobile: boolean;
  approvingId: string | null;
  onClose: () => void;
  onApprove: (id: string) => void;
}

/** Audit-review modal for a single attendance record. */
export function AttendanceApprovalsInspectionModal({
  record,
  isMobile,
  approvingId,
  onClose,
  onApprove,
}: AttendanceApprovalsInspectionModalProps): React.ReactElement {
  const { t } = useTranslation();

  return (
    <div
      role="dialog"
      aria-modal="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100,
        background: "rgba(0,0,0,0.65)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1rem",
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: "var(--surface)",
          borderRadius: "var(--radius-lg)",
          padding: isMobile ? "1.2rem" : "1.5rem",
          maxWidth: "520px",
          width: "100%",
          boxShadow: "var(--shadow-lg)",
          maxHeight: "90vh",
          overflowY: "auto",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "1rem",
            borderBottom: "1px solid var(--line)",
            paddingBottom: "0.75rem",
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: "1.1rem" }}>
              {t("attendanceApprovals.auditTitle")}
            </h3>
            <span style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
              {t("attendanceApprovals.idLine", { id: record.id, date: formatDate(record.date) })}
            </span>
          </div>
          <button
            type="button"
            className="button button--ghost"
            onClick={onClose}
            style={{ padding: "0.2rem 0.5rem", minHeight: "28px" }}
          >
            ✕
          </button>
        </div>

        {/* Person & Roster Profile */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.75rem",
            background: "var(--surface-sunk)",
            padding: "0.75rem",
            borderRadius: "var(--radius)",
            marginBottom: "1rem",
          }}
        >
          <AttendanceAvatar
            photoUrl={record.person.photoUrl}
            name={record.person.name}
            type={record.person.type}
            size={44}
          />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: "0.95rem" }}>
              {record.person.name}
            </div>
            <div style={{ fontSize: "0.8rem", color: "var(--ink-soft)" }}>
              {record.person.type === "EMPLOYEE" ? t("attendance.roster.employeeIcon") : t("attendance.roster.workerIcon")} ·{" "}
              <span className="numeric">{record.person.code}</span>
              {record.person.type === "EMPLOYEE" ? (
                <SpeakButton labelKey="attendance.roster.employeeIcon" />
              ) : (
                <SpeakButton labelKey="attendance.roster.workerIcon" />
              )}
            </div>
            <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: 2 }}>
              {t("attendanceApprovals.farmLine", {
                name: record.farm.name,
                code: record.farm.code,
                shed: record.shed?.number ? t("attendance.shedNumber", { number: record.shed.number }) : t("attendance.generalStaff"),
              })}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <StatusTag status={record.status} />
            <div style={{ fontSize: "0.75rem", color: "var(--ink-soft)", marginTop: 4 }}>
              {statusLabel(record.shift)}
            </div>
          </div>
        </div>

        {/* Audit Trigger Explanation Banner */}
        <div style={{ marginBottom: "1rem" }}>
          {record.locationSource === "GEOFENCE_EXCEEDED" ? (
            <div
              style={{
                background: "var(--rust-soft)",
                border: "1px solid color-mix(in srgb, var(--rust) 35%, transparent)",
                borderRadius: "var(--radius)",
                padding: "0.75rem",
              }}
            >
              <div
                style={{
                  fontWeight: 700,
                  color: "var(--rust)",
                  fontSize: "0.85rem",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <span>⚠️</span> {t("attendanceApprovals.outsideFarmAreaTitle")}
              </div>
              <p style={{ fontSize: "0.8rem", color: "var(--rust)", margin: "4px 0 0" }}>
                {t("attendanceApprovals.outsideFarmBody")}
              </p>
              {record.notes && (
                <div
                  style={{
                    marginTop: "0.5rem",
                    background: "var(--surface)",
                    padding: "6px 8px",
                    borderRadius: 4,
                    fontSize: "0.78rem",
                    fontWeight: 600,
                    color: "var(--rust)",
                    border: "1px solid color-mix(in srgb, var(--rust) 35%, transparent)",
                  }}
                >
                  {record.notes}
                </div>
              )}
            </div>
          ) : record.locationSource === "IP_FALLBACK" ? (
            <div
              style={{
                background: "var(--clay-soft)",
                border: "1px solid color-mix(in srgb, var(--clay) 35%, transparent)",
                borderRadius: "var(--radius)",
                padding: "0.75rem",
              }}
            >
              <div
                style={{
                  fontWeight: 700,
                  color: "var(--clay)",
                  fontSize: "0.85rem",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center" }}><Globe size={15} /></span> {t("attendanceApprovals.ipFallbackTitle")}
              </div>
              <p style={{ fontSize: "0.8rem", color: "var(--clay)", margin: "4px 0 0" }}>
                {t("attendanceApprovals.ipFallbackBody")}
              </p>
              <div style={{ marginTop: "0.5rem", fontSize: "0.78rem", color: "var(--clay)" }}>
                <strong>{t("attendanceApprovals.ipAddressColon")}</strong> {record.ipAddress || t("attendance.roster.unknown")} ·{" "}
                <strong>{t("attendanceApprovals.accuracyColon")}</strong> ±{record.accuracy ? Math.round(record.accuracy) + "m" : t("attendanceApprovals.approx")}
              </div>
            </div>
          ) : record.verificationMode === "FACE_AI" ? (
            <div
              style={{
                background: "#e8f0fe",
                border: "1px solid #c2d7ff",
                borderRadius: "var(--radius)",
                padding: "0.75rem",
              }}
            >
              <div
                style={{
                  fontWeight: 700,
                  color: "#1f4d8f",
                  fontSize: "0.85rem",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center" }}><Bot size={15} /></span> {t("attendanceApprovals.checkedByFaceTitle")}
              </div>
              <div style={{ fontSize: "0.8rem", color: "#1f4d8f", marginTop: 4 }}>
                {t("attendanceApprovals.confidenceMatch")}{" "}
                <strong>
                  {record.confidenceScore ? Math.round(record.confidenceScore) + "%" : t("attendanceApprovals.verified")}
                </strong>
                {record.livenessScore != null && (
                  <span>{t("attendanceApprovals.liveness", { value: (record.livenessScore * 100).toFixed(0) })}</span>
                )}
              </div>
            </div>
          ) : (
            <div
              style={{
                background: "var(--moss-soft)",
                border: "1px solid color-mix(in srgb, var(--moss) 35%, transparent)",
                borderRadius: "var(--radius)",
                padding: "0.75rem",
              }}
            >
              <div style={{ fontWeight: 700, color: "var(--moss)", fontSize: "0.85rem" }}>
                {t("attendanceApprovals.standardGpsTitle")}
              </div>
              <p style={{ fontSize: "0.8rem", color: "var(--moss)", margin: "4px 0 0" }}>
                {t("attendanceApprovals.standardGpsBody")}
              </p>
            </div>
          )}
        </div>

        {/* Face Snapshot Media Preview if Available */}
        {record.snapshotUrl && (
          <div style={{ textAlign: "center", marginBottom: "1rem" }}>
            <span style={{ fontSize: "0.75rem", color: "var(--muted)", display: "block", marginBottom: 4 }}>
              {t("attendanceApprovals.cameraSnapshot")}
            </span>
            <img
              src={record.snapshotUrl}
              alt={t("attendanceApprovals.snapshotAlt", { name: record.person.name })}
              style={{
                maxHeight: 180,
                borderRadius: "var(--radius)",
                border: "2px solid var(--line)",
                objectFit: "cover",
              }}
            />
          </div>
        )}

        {/* Location & Coordinates Breakdown */}
        <div
          style={{
            fontSize: "0.82rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.4rem",
            background: "var(--surface-sunk)",
            padding: "0.75rem",
            borderRadius: "var(--radius)",
            marginBottom: "1rem",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span className="muted">{t("attendanceApprovals.recordedCoordinates")}</span>
            {record.latitude != null && record.longitude != null ? (
              <span className="numeric font-medium">
                {record.latitude.toFixed(6)}, {record.longitude.toFixed(6)}
              </span>
            ) : (
              <><span className="muted">{t("common.notRecorded")}</span> <SpeakButton labelKey="common.notRecorded" /></>
            )}
          </div>
          {record.latitude != null && record.longitude != null && (
            <div style={{ textAlign: "right" }}>
              <a
                href={`https://www.google.com/maps?q=${record.latitude},${record.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="table__link"
                style={{ fontSize: "0.78rem" }}
              >
                {t("attendanceApprovals.openGoogleMaps")}
              </a>
            </div>
          )}
          <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px dashed var(--line)", paddingTop: "0.4rem" }}>
            <span className="muted">{t("attendanceApprovals.recordedByLabel")}</span>
            <span>{record.recordedBy?.name || t("attendanceApprovals.system")}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span className="muted">{t("attendanceApprovals.submissionTime")}</span>
            <span>
              {record.createdAt
                ? new Date(record.createdAt).toLocaleString()
                : "—"}
            </span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span className="muted">{t("attendanceApprovals.approvalStatus")}</span>
            <span>
              {record.approvedAt ? (
                <strong style={{ color: "var(--moss)" }}>
                  {t("attendanceApprovals.approvedOn", {
                    date: new Date(record.approvedAt).toLocaleDateString(),
                    name: record.approvedBy?.name || t("attendanceApprovals.manager"),
                  })}
                </strong>
              ) : (
                <strong style={{ color: "var(--clay)" }}>{t("attendanceApprovals.awaitingManager")}</strong>
              )}
            </span>
          </div>
        </div>

        {/* Modal Actions */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <Link
            to={`/attendance/${record.id}`}
            className="button button--ghost"
            style={{ fontSize: "0.82rem" }}
          >
            {t("attendanceApprovals.fullRecordPage")}
          </Link>

          <div style={{ display: "flex", gap: "0.5rem" }}>
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
            >
              {t("common.close")}
            </Button>
            {!record.approvedAt && (
              <Button
                type="button"
                variant="primary"
                disabled={approvingId === record.id}
                onClick={() => onApprove(record.id)}
              >
                {approvingId === record.id ? t("attendance.roster.approving") : t("attendanceApprovals.approveRecord")}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
