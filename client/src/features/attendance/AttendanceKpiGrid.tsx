import type { Shift } from "../../api/types.js";
import { SHIFT_CONFIG, type AttendanceMetrics } from "./attendance-dashboard-types.js";
import { useIsMobile } from "../../hooks/useIsMobile.js";
import { useTranslation } from "react-i18next";
import { Briefcase, CheckCircle2, Globe, Hourglass, ScanFace, Tractor, TrendingUp, UserX } from "lucide-react";
import { SpeakButton } from "../../components/SpeakButton.js";

export function AttendanceKpiGrid({
  metrics,
  dashboardShift,
  scopedRecordsCount,
  totalActiveWorkforce,
  canApprove,
  bulkApproving,
  onApproveAllPending,
  onApproveIpFallbackPending,
  onResetShift,
  isMobile: isMobileProp,
  simplified,
}: {
  metrics: AttendanceMetrics;
  dashboardShift: Shift | "";
  scopedRecordsCount: number;
  totalActiveWorkforce: number;
  canApprove: boolean;
  bulkApproving: boolean;
  onApproveAllPending: () => void;
  onApproveIpFallbackPending?: () => void;
  onResetShift: () => void;
  isMobile?: boolean;
  simplified?: boolean;
}): React.ReactElement {
  const { t } = useTranslation();
  const resolvedIsMobile = useIsMobile();
  const isMobile = isMobileProp ?? resolvedIsMobile;

  if (isMobile) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
        {/* Compact Shift Scope Chip for Mobile */}
        {dashboardShift && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "0.35rem 0.75rem",
              background: "var(--surface)",
              border: `1px solid ${SHIFT_CONFIG[dashboardShift].color}`,
              borderLeft: `4px solid ${SHIFT_CONFIG[dashboardShift].color}`,
              borderRadius: "var(--radius)",
              fontSize: "0.8rem",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
              <span>{SHIFT_CONFIG[dashboardShift].icon}</span>
              <strong>{t("attendance.kpi.shiftLabel", { shift: SHIFT_CONFIG[dashboardShift].label })}</strong>
              <span className="muted">{t("attendance.kpi.recordsCount", { count: scopedRecordsCount })}</span>
            </div>
            <button
              type="button"
              className="button button--ghost"
              style={{ fontSize: "0.75rem", padding: "0.15rem 0.4rem", minHeight: "22px" }}
              onClick={onResetShift}
            >
              {t("attendance.kpi.reset")}
            </button>
          </div>
        )}

        {/* Horizontal Scrolling KPI Chips */}
        <div
          style={{
            display: "flex",
            overflowX: "auto",
            gap: "0.5rem",
            paddingBottom: "0.35rem",
            scrollbarWidth: "none",
            WebkitOverflowScrolling: "touch",
          }}
        >
          {/* Chip 1: Attendance Rate */}
          <div
            style={{
              flex: "0 0 130px",
              background: "var(--surface)",
              border: "1px solid var(--line)",
              borderTop: "3px solid var(--moss)",
              borderRadius: "var(--radius)",
              padding: "0.5rem 0.65rem",
              display: "flex",
              flexDirection: "column",
              gap: "0.2rem",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="eyebrow" style={{ fontSize: "0.68rem" }}>{t("attendance.kpi.rate")} <SpeakButton labelKey="attendance.kpi.rate" /></span>
              <TrendingUp size={16} aria-hidden="true" style={{ color: "var(--moss)" }} />
            </div>
            <div style={{ fontSize: "1.4rem", fontWeight: 700, color: "var(--moss)", lineHeight: 1.1 }}>
              {metrics.attendanceRate}%
            </div>
            <div style={{ height: "4px", background: "var(--slate-soft)", borderRadius: "2px", overflow: "hidden" }}>
              <div
                style={{
                  width: `${metrics.attendanceRate}%`,
                  height: "100%",
                  background: "var(--moss)",
                }}
              />
            </div>
            <span className="muted" style={{ fontSize: "0.68rem" }}>
              {t("attendance.kpi.marked", { present: metrics.totalPresent + metrics.halfDayCount, total: dashboardShift ? metrics.totalMarked : (totalActiveWorkforce || metrics.totalMarked) })}
            </span>
          </div>

          {/* Chip 2: Present Today */}
          <div
            style={{
              flex: "0 0 130px",
              background: "var(--surface)",
              border: "1px solid var(--line)",
              borderTop: "3px solid var(--moss)",
              borderRadius: "var(--radius)",
              padding: "0.5rem 0.65rem",
              display: "flex",
              flexDirection: "column",
              gap: "0.2rem",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="eyebrow" style={{ fontSize: "0.68rem" }}>{t("attendance.kpi.presentTitle")} <SpeakButton labelKey="attendance.kpi.presentTitle" /></span>
              <CheckCircle2 size={16} aria-hidden="true" style={{ color: "var(--moss)" }} />
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: "0.3rem" }}>
              <span style={{ fontSize: "1.4rem", fontWeight: 700, color: "var(--ink)", lineHeight: 1.1 }}>
                {metrics.totalPresent}
              </span>
              {metrics.halfDayCount > 0 && (
                <span style={{ fontSize: "0.72rem", color: "var(--clay)", fontWeight: 600 }}>
                  +{metrics.halfDayCount}H
                </span>
              )}
            </div>
            <span className="muted" style={{ fontSize: "0.68rem" }}>
              <Briefcase size={13} aria-hidden="true" style={{ verticalAlign: "middle", marginRight: 3 }} /> {metrics.presentEmployees} · <Tractor size={13} aria-hidden="true" style={{ verticalAlign: "middle", marginRight: 3 }} /> {metrics.presentWorkers}
            </span>
          </div>

          {/* Chip 3: Absences & Leaves */}
          <div
            style={{
              flex: "0 0 130px",
              background: "var(--surface)",
              border: "1px solid var(--line)",
              borderTop: "3px solid var(--rust)",
              borderRadius: "var(--radius)",
              padding: "0.5rem 0.65rem",
              display: "flex",
              flexDirection: "column",
              gap: "0.2rem",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="eyebrow" style={{ fontSize: "0.68rem" }}>{t("attendance.kpi.absencesTitle")} <SpeakButton labelKey="attendance.kpi.absencesTitle" /></span>
              <UserX size={16} aria-hidden="true" style={{ color: "var(--rust)" }} />
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: "0.3rem" }}>
              <span style={{ fontSize: "1.4rem", fontWeight: 700, color: "var(--rust)", lineHeight: 1.1 }}>
                {metrics.absentCount}
              </span>
              {metrics.leaveCount > 0 && (
                <span style={{ fontSize: "0.72rem", color: "var(--clay)", fontWeight: 600 }}>
                  · {metrics.leaveCount}L
                </span>
              )}
            </div>
            <span className="muted" style={{ fontSize: "0.68rem" }}>
              {t("attendance.kpi.unplanned", { count: metrics.absentCount + metrics.leaveCount })}
            </span>
          </div>

          {!simplified && (
          <>
          {/* Chip 4: Face AI */}
          <div
            style={{
              flex: "0 0 130px",
              background: "var(--surface)",
              border: "1px solid var(--line)",
              borderTop: "3px solid #1f4d8f",
              borderRadius: "var(--radius)",
              padding: "0.5rem 0.65rem",
              display: "flex",
              flexDirection: "column",
              gap: "0.2rem",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="eyebrow" style={{ fontSize: "0.68rem" }}>{t("attendance.kpi.faceAiTitle")} <SpeakButton labelKey="attendance.kpi.faceAiTitle" /></span>
              <ScanFace size={16} aria-hidden="true" style={{ color: "#1f4d8f" }} />
            </div>
            <div style={{ fontSize: "1.4rem", fontWeight: 700, color: "#1f4d8f", lineHeight: 1.1 }}>
              {metrics.faceAiCount}
            </div>
            <span className="muted" style={{ fontSize: "0.68rem" }}>
              {metrics.avgConfidence ? t("attendance.kpi.avgMatch", { value: metrics.avgConfidence }) : <>{t("attendance.kpi.manualGps")} <SpeakButton labelKey="attendance.kpi.manualGps" /></>}
            </span>
          </div>

          {/* Chip 5: Pending Signoffs */}
          <div
            style={{
              flex: "0 0 135px",
              background: "var(--surface)",
              border: "1px solid var(--line)",
              borderTop: `3px solid ${metrics.pendingApprovalCount > 0 ? "var(--clay)" : "var(--moss)"}`,
              borderRadius: "var(--radius)",
              padding: "0.5rem 0.65rem",
              display: "flex",
              flexDirection: "column",
              gap: "0.2rem",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="eyebrow" style={{ fontSize: "0.68rem" }}>{t("attendance.kpi.pendingTitle")} <SpeakButton labelKey="attendance.kpi.pendingTitle" /></span>
              <Hourglass size={16} aria-hidden="true" style={{ color: metrics.pendingApprovalCount > 0 ? "var(--clay)" : "var(--moss)" }} />
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: "1.4rem", fontWeight: 700, color: metrics.pendingApprovalCount > 0 ? "var(--clay)" : "var(--moss)", lineHeight: 1.1 }}>
                {metrics.pendingApprovalCount}
              </span>
              {metrics.pendingApprovalCount > 0 && canApprove && (
                <button
                  type="button"
                  className="button button--secondary"
                  style={{ padding: "0.15rem 0.4rem", fontSize: "0.7rem", minHeight: "22px" }}
                  onClick={onApproveAllPending}
                  disabled={bulkApproving}
                >
                  {bulkApproving ? "..." : t("attendance.kpi.approve")}
                </button>
              )}
            </div>
            <span className="muted" style={{ fontSize: "0.68rem" }}>
              {metrics.pendingApprovalCount === 0 ? <>{t("attendance.kpi.allSignedOff")} <SpeakButton labelKey="attendance.kpi.allSignedOff" /></> : <>{t("attendance.kpi.awaitingReview")} <SpeakButton labelKey="attendance.kpi.awaitingReview" /></>}
            </span>
          </div>

          {/* Chip 6: IP Fallback Audit */}
          {metrics.ipFallbackCount > 0 && (
            <div
              style={{
                flex: "0 0 135px",
                background: "var(--surface)",
                border: "1px solid var(--line)",
                borderTop: "3px solid #d97706",
                borderRadius: "var(--radius)",
                padding: "0.5rem 0.65rem",
                display: "flex",
                flexDirection: "column",
                gap: "0.2rem",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="eyebrow" style={{ fontSize: "0.68rem" }}>{t("attendance.kpi.ipFallbackTitle")} <SpeakButton labelKey="attendance.kpi.ipFallbackTitle" /></span>
                <Globe size={16} aria-hidden="true" style={{ color: "#d97706" }} />
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontSize: "1.4rem", fontWeight: 700, color: "#d97706", lineHeight: 1.1 }}>
                  {metrics.ipFallbackCount}
                </span>
                {metrics.pendingIpFallbackCount > 0 && canApprove && onApproveIpFallbackPending && (
                  <button
                    type="button"
                    className="button button--secondary"
                    style={{ padding: "0.15rem 0.4rem", fontSize: "0.7rem", minHeight: "22px", borderColor: "#d97706", color: "#b45309" }}
                    onClick={onApproveIpFallbackPending}
                    disabled={bulkApproving}
                  >
                    {bulkApproving ? "..." : t("attendance.kpi.approve")}
                  </button>
                )}
              </div>
              <span className="muted" style={{ fontSize: "0.68rem" }}>
                {metrics.pendingIpFallbackCount === 0 ? <>{t("attendance.kpi.allIpApproved")} <SpeakButton labelKey="attendance.kpi.allIpApproved" /></> : t("attendance.kpi.pendingReview", { count: metrics.pendingIpFallbackCount })}
              </span>
            </div>
          )}
          </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="stack" style={{ gap: "1rem" }}>
      {/* Shift Scope Banner */}
      {dashboardShift && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0.6rem 1rem",
            background: "var(--surface)",
            border: `1px solid ${SHIFT_CONFIG[dashboardShift].color}`,
            borderLeft: `5px solid ${SHIFT_CONFIG[dashboardShift].color}`,
            borderRadius: "var(--radius)",
            fontSize: "0.88rem",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
            <span style={{ fontSize: "1.2rem" }}>{SHIFT_CONFIG[dashboardShift].icon}</span>
            <span>
              {t("attendance.kpi.viewingShift", { shift: SHIFT_CONFIG[dashboardShift].label })} ({SHIFT_CONFIG[dashboardShift].timeRange}) —{" "}
              <strong>{scopedRecordsCount}</strong> {t("attendance.kpi.recordsMarked", { count: scopedRecordsCount })}
            </span>
          </div>
          <button
            type="button"
            className="button button--ghost"
            style={{ fontSize: "0.8rem", padding: "0.2rem 0.6rem" }}
            onClick={onResetShift}
          >
            {t("attendance.kpi.showAllShifts")}
          </button>
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
          gap: "1rem",
        }}
      >
        {/* Card 1: Attendance Rate */}
        <div
          style={{
            background: "var(--surface)",
            border: "1px solid var(--line)",
            borderTop: "3px solid var(--moss)",
            borderRadius: "var(--radius-lg)",
            padding: "1rem 1.25rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.5rem",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span className="eyebrow" style={{ color: "var(--ink-soft)" }}>
              {dashboardShift ? t("attendance.kpi.shiftAttendance", { shift: SHIFT_CONFIG[dashboardShift].label }) : t("attendance.kpi.attendanceRate")}
              <SpeakButton labelKey="attendance.kpi.attendanceRate" />
            </span>
            <span style={{ fontSize: "1.1rem" }}>📈</span>
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: "0.5rem" }}>
            <span style={{ fontSize: "2rem", fontWeight: 700, color: "var(--moss)", lineHeight: 1 }}>
              {metrics.attendanceRate}%
            </span>
            <span className="muted" style={{ fontSize: "0.8rem" }}>
              {dashboardShift ? <>{t("attendance.kpi.shiftTurnout")} <SpeakButton labelKey="attendance.kpi.shiftTurnout" /></> : <>{t("attendance.kpi.ofActiveWorkforce")} <SpeakButton labelKey="attendance.kpi.ofActiveWorkforce" /></>}
            </span>
          </div>
          {/* Progress bar */}
          <div style={{ height: "6px", background: "var(--slate-soft)", borderRadius: "3px", overflow: "hidden" }}>
            <div
              style={{
                width: `${metrics.attendanceRate}%`,
                height: "100%",
                background: "var(--moss)",
                transition: "width 300ms ease",
              }}
            />
          </div>
          <div style={{ fontSize: "0.78rem", color: "var(--ink-soft)" }}>
            {t("attendance.kpi.workersMarked", {
              present: metrics.totalPresent + metrics.halfDayCount,
              total: dashboardShift ? metrics.totalMarked : (totalActiveWorkforce || metrics.totalMarked),
            })}
          </div>
        </div>

        {/* Card 2: Present Today */}
        <div
          style={{
            background: "var(--surface)",
            border: "1px solid var(--line)",
            borderTop: "3px solid var(--moss)",
            borderRadius: "var(--radius-lg)",
            padding: "1rem 1.25rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.5rem",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span className="eyebrow" style={{ color: "var(--ink-soft)" }}>{t("attendance.kpi.presentOnDuty")} <SpeakButton labelKey="attendance.kpi.presentOnDuty" /></span>
            <span style={{ fontSize: "1.1rem" }}>🟢</span>
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: "0.5rem" }}>
            <span style={{ fontSize: "2rem", fontWeight: 700, color: "var(--ink)", lineHeight: 1 }}>
              {metrics.totalPresent}
            </span>
            {metrics.halfDayCount > 0 && (
              <span style={{ fontSize: "0.85rem", color: "var(--clay)", fontWeight: 600 }}>
                {t("attendance.kpi.halfDay", { count: metrics.halfDayCount })}
              </span>
            )}
          </div>
          <div style={{ display: "flex", gap: "0.75rem", fontSize: "0.78rem", color: "var(--ink-soft)" }}>
            <span>👔 {t("attendance.kpi.employees")}: <SpeakButton labelKey="attendance.kpi.employees" /> <strong>{metrics.presentEmployees}</strong></span>
            <span>🚜 {t("attendance.kpi.workers")}: <SpeakButton labelKey="attendance.kpi.workers" /> <strong>{metrics.presentWorkers}</strong></span>
          </div>
        </div>

        {/* Card 3: Absences & Leaves */}
        <div
          style={{
            background: "var(--surface)",
            border: "1px solid var(--line)",
            borderTop: "3px solid var(--rust)",
            borderRadius: "var(--radius-lg)",
            padding: "1rem 1.25rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.5rem",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span className="eyebrow" style={{ color: "var(--ink-soft)" }}>{t("attendance.kpi.absencesAndLeaves")} <SpeakButton labelKey="attendance.kpi.absencesAndLeaves" /></span>
            <span style={{ fontSize: "1.1rem" }}>🔴</span>
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: "0.75rem" }}>
            <span style={{ fontSize: "2rem", fontWeight: 700, color: "var(--rust)", lineHeight: 1 }}>
              {metrics.absentCount}
            </span>
            <span className="muted" style={{ fontSize: "0.85rem" }}>{t("attendance.kpi.absent")} <SpeakButton labelKey="attendance.kpi.absent" /></span>
            {metrics.leaveCount > 0 && (
              <span style={{ fontSize: "0.95rem", fontWeight: 600, color: "var(--clay)" }}>
                {t("attendance.kpi.onLeave", { count: metrics.leaveCount })}
              </span>
            )}
          </div>
          <div style={{ fontSize: "0.78rem", color: "var(--ink-soft)" }}>
            {t("attendance.kpi.totalUnplannedVariance", { count: metrics.absentCount + metrics.leaveCount })}
          </div>
        </div>

        {!simplified && (
        <>
        {/* Card 4: Face AI Verified */}
        <div
          style={{
            background: "var(--surface)",
            border: "1px solid var(--line)",
            borderTop: "3px solid #1f4d8f",
            borderRadius: "var(--radius-lg)",
            padding: "1rem 1.25rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.5rem",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span className="eyebrow" style={{ color: "var(--ink-soft)" }}>{t("attendance.kpi.faceAiVerification")} <SpeakButton labelKey="attendance.kpi.faceAiVerification" /></span>
            <span style={{ fontSize: "1.1rem" }}>📸</span>
          </div>
          <div style={{ display: "flex", alignItems: "baseline", gap: "0.5rem" }}>
            <span style={{ fontSize: "2rem", fontWeight: 700, color: "#1f4d8f", lineHeight: 1 }}>
              {metrics.faceAiCount}
            </span>
            <span className="muted" style={{ fontSize: "0.85rem" }}>
              {metrics.totalMarked > 0 ? `(${Math.round((metrics.faceAiCount / metrics.totalMarked) * 100)}%)` : ""}
            </span>
          </div>
          <div style={{ fontSize: "0.78rem", color: "var(--ink-soft)" }}>
            {metrics.avgConfidence ? (
              <span>{t("attendance.kpi.avgConfidence", { value: metrics.avgConfidence })}</span>
            ) : (
              <span>{t("attendance.kpi.manualGpsFallback")} <SpeakButton labelKey="attendance.kpi.manualGpsFallback" /></span>
            )}
          </div>
        </div>

        {/* Card 5: Pending Signoffs */}
        <div
          style={{
            background: "var(--surface)",
            border: "1px solid var(--line)",
            borderTop: `3px solid ${metrics.pendingApprovalCount > 0 ? "var(--clay)" : "var(--moss)"}`,
            borderRadius: "var(--radius-lg)",
            padding: "1rem 1.25rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.5rem",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span className="eyebrow" style={{ color: "var(--ink-soft)" }}>{t("attendance.kpi.managerApprovals")} <SpeakButton labelKey="attendance.kpi.managerApprovals" /></span>
            <span style={{ fontSize: "1.1rem" }}>✍️</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: "0.4rem" }}>
              <span style={{ fontSize: "2rem", fontWeight: 700, color: metrics.pendingApprovalCount > 0 ? "var(--clay)" : "var(--moss)", lineHeight: 1 }}>
                {metrics.pendingApprovalCount}
              </span>
              <span className="muted" style={{ fontSize: "0.85rem" }}>{t("attendance.kpi.pending")} <SpeakButton labelKey="attendance.kpi.pending" /></span>
            </div>
            {metrics.pendingApprovalCount > 0 && canApprove && (
              <button
                type="button"
                className="button button--secondary"
                style={{ padding: "0.25rem 0.6rem", fontSize: "0.75rem", minHeight: "26px", flexShrink: 0, whiteSpace: "nowrap" }}
                onClick={onApproveAllPending}
                disabled={bulkApproving}
              >
                {bulkApproving ? t("attendance.kpi.approving") : t("attendance.kpi.approveAll")}
              </button>
            )}
          </div>
          <div style={{ fontSize: "0.78rem", color: "var(--ink-soft)" }}>
            {metrics.pendingApprovalCount === 0 ? <>{t("attendance.kpi.allRecordsApproved")} <SpeakButton labelKey="attendance.kpi.allRecordsApproved" /></> : <>{t("attendance.kpi.awaitingSignoff")} <SpeakButton labelKey="attendance.kpi.awaitingSignoff" /></>}
          </div>
        </div>

        {/* Card 6: IP Fallback Audit */}
        <div
          style={{
            background: "var(--surface)",
            border: "1px solid var(--line)",
            borderTop: `3px solid ${metrics.pendingIpFallbackCount > 0 ? "#d97706" : "var(--moss)"}`,
            borderRadius: "var(--radius-lg)",
            padding: "1rem 1.25rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.5rem",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span className="eyebrow" style={{ color: "var(--ink-soft)" }}>{t("attendance.kpi.ipFallbackAudit")} <SpeakButton labelKey="attendance.kpi.ipFallbackAudit" /></span>
            <span style={{ fontSize: "1.1rem" }}>🌐</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem" }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: "0.4rem" }}>
              <span style={{ fontSize: "2rem", fontWeight: 700, color: "#d97706", lineHeight: 1 }}>
                {metrics.ipFallbackCount}
              </span>
              <span className="muted" style={{ fontSize: "0.85rem" }}>
                {t("attendance.kpi.pendingCount", { count: metrics.pendingIpFallbackCount })}
              </span>
            </div>
            {metrics.pendingIpFallbackCount > 0 && canApprove && onApproveIpFallbackPending && (
              <button
                type="button"
                className="button button--secondary"
                style={{ padding: "0.25rem 0.6rem", fontSize: "0.75rem", minHeight: "26px", borderColor: "#d97706", color: "#b45309", flexShrink: 0, whiteSpace: "nowrap" }}
                onClick={onApproveIpFallbackPending}
                disabled={bulkApproving}
              >
                {bulkApproving ? t("attendance.kpi.approving") : t("attendance.kpi.approveFallbacks")}
              </button>
            )}
          </div>
          <div style={{ fontSize: "0.78rem", color: "var(--ink-soft)" }}>
            {metrics.ipFallbackCount === 0
              ? <>{t("attendance.kpi.allVerifiedSatellite")} <SpeakButton labelKey="attendance.kpi.allVerifiedSatellite" /></>
              : metrics.pendingIpFallbackCount === 0
                ? <>{t("attendance.kpi.allIpVerified")} <SpeakButton labelKey="attendance.kpi.allIpVerified" /></>
                : <>{t("attendance.kpi.ipFallbackActive")} <SpeakButton labelKey="attendance.kpi.ipFallbackActive" /></>}
          </div>
        </div>
        </>
        )}
      </div>
    </div>
  );
}
