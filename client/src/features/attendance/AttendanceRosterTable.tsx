import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import type { Attendance, Shed, Shift } from "../../api/types.js";
import { statusLabel, formatDate } from "../../lib/display.js";
import { EmptyState, Panel, StatusTag, Button } from "../../components/ui.js";
import { AttendanceAvatar } from "./AttendanceAvatar.js";
import { SHIFT_CONFIG, type SnapshotPreviewData } from "./attendance-dashboard-types.js";
import { useIsMobile } from "../../hooks/useIsMobile.js";

export function AttendanceRosterTable({
  records,
  allRecords,
  shedList,
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
  selectedShedId,
  onShedChange,
  dashboardShift,
  onShiftChange,
  onResetAllFilters,
  loading,
  date,
  canApprove,
  approvingId,
  onApproveSingle,
  onSnapshotPreview,
  isMobile: isMobileProp,
}: {
  records: Attendance[];
  allRecords: Attendance[];
  shedList: Shed[];
  activeTab: "ALL" | "PRESENT" | "ABSENT" | "HALF_DAY" | "LEAVE" | "FACE_AI" | "PENDING" | "IP_FALLBACK" | "GEOFENCE_EXCEEDED";
  onTabChange: (tab: "ALL" | "PRESENT" | "ABSENT" | "HALF_DAY" | "LEAVE" | "FACE_AI" | "PENDING" | "IP_FALLBACK" | "GEOFENCE_EXCEEDED") => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  selectedShedId: string;
  onShedChange: (shedId: string) => void;
  dashboardShift: Shift | "";
  onShiftChange: (shift: Shift | "") => void;
  onResetAllFilters: () => void;
  loading: boolean;
  date: string;
  canApprove: boolean;
  approvingId: string | null;
  onApproveSingle: (recordId: string) => void;
  onSnapshotPreview: (preview: SnapshotPreviewData) => void;
  isMobile?: boolean;
}): React.ReactElement {
  const { t } = useTranslation();
  const resolvedIsMobile = useIsMobile();
  const isMobile = isMobileProp ?? resolvedIsMobile;

  // Tab badge counts: when viewing All Shifts, take the max of the day's all shifts
  // so counts represent peak workforce deployment rather than summing multiple shifts.
  const tabCounts = useMemo(() => {
    if (dashboardShift) {
      const scoped = allRecords.filter((r) => r.shift === dashboardShift);
      return {
        all: scoped.filter((r) => r.status !== "ABSENT").length,
        present: scoped.filter((r) => r.status === "PRESENT").length,
        halfDay: scoped.filter((r) => r.status === "HALF_DAY").length,
        absent: scoped.filter((r) => r.status === "ABSENT").length,
        leave: scoped.filter((r) => r.status === "LEAVE").length,
        faceAi: scoped.filter((r) => r.verificationMode === "FACE_AI").length,
        pending: scoped.filter((r) => !r.approvedAt).length,
        ipFallback: scoped.filter((r) => r.locationSource === "IP_FALLBACK").length,
        geofenceExceeded: scoped.filter((r) => r.locationSource === "GEOFENCE_EXCEEDED").length,
      };
    }

    const SHIFTS_LIST: Shift[] = ["MORNING_SHIFT", "AFTERNOON_SHIFT", "NIGHT_SHIFT", "OVERTIME"];
    const maxPresent = Math.max(0, ...SHIFTS_LIST.map((s) => allRecords.filter((r) => r.shift === s && r.status === "PRESENT").length));
    const maxHalfDay = Math.max(0, ...SHIFTS_LIST.map((s) => allRecords.filter((r) => r.shift === s && r.status === "HALF_DAY").length));
    const maxAbsent = Math.max(0, ...SHIFTS_LIST.map((s) => allRecords.filter((r) => r.shift === s && r.status === "ABSENT").length));
    const maxLeave = Math.max(0, ...SHIFTS_LIST.map((s) => allRecords.filter((r) => r.shift === s && r.status === "LEAVE").length));
    const maxFaceAi = Math.max(0, ...SHIFTS_LIST.map((s) => allRecords.filter((r) => r.shift === s && r.verificationMode === "FACE_AI").length));

    return {
      all: maxPresent + maxHalfDay,
      present: maxPresent,
      halfDay: maxHalfDay,
      absent: maxAbsent,
      leave: maxLeave,
      faceAi: maxFaceAi,
      pending: allRecords.filter((r) => !r.approvedAt).length,
      ipFallback: allRecords.filter((r) => r.locationSource === "IP_FALLBACK").length,
      geofenceExceeded: allRecords.filter((r) => r.locationSource === "GEOFENCE_EXCEEDED").length,
    };
  }, [allRecords, dashboardShift]);

  return (
    <Panel bleed>
      {/* Table Filters & Tab Row */}
      <div style={{ padding: isMobile ? "0.5rem 0.75rem" : "0.75rem 1.25rem", borderBottom: "1px solid var(--line)", background: "var(--surface-sunk)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: isMobile ? "0.5rem" : "1rem" }}>
          {/* Status Filter Tabs */}
          <div
            style={{
              display: "flex",
              gap: "0.25rem",
              overflowX: "auto",
              scrollbarWidth: "none",
              WebkitOverflowScrolling: "touch",
              width: isMobile ? "100%" : "auto",
              paddingBottom: "2px",
            }}
          >
            <button
              type="button"
              className={`button ${activeTab === "ALL" ? "button--primary" : "button--ghost"}`}
              style={{ padding: "0.25rem 0.55rem", fontSize: "0.75rem", minHeight: "26px", flex: "0 0 auto", whiteSpace: "nowrap" }}
              onClick={() => onTabChange("ALL")}
            >
              {t("attendance.roster.tabAll", { count: tabCounts.all })}
            </button>
            <button
              type="button"
              className={`button ${activeTab === "PRESENT" ? "button--primary" : "button--ghost"}`}
              style={{ padding: "0.25rem 0.55rem", fontSize: "0.75rem", minHeight: "26px", flex: "0 0 auto", whiteSpace: "nowrap" }}
              onClick={() => onTabChange("PRESENT")}
            >
              {t("attendance.roster.tabPresent", { count: tabCounts.present })}
            </button>
            <button
              type="button"
              className={`button ${activeTab === "HALF_DAY" ? "button--primary" : "button--ghost"}`}
              style={{ padding: "0.25rem 0.55rem", fontSize: "0.75rem", minHeight: "26px", flex: "0 0 auto", whiteSpace: "nowrap" }}
              onClick={() => onTabChange("HALF_DAY")}
            >
              {t("attendance.roster.tabHalfDay", { count: tabCounts.halfDay })}
            </button>
            <button
              type="button"
              className={`button ${activeTab === "ABSENT" ? "button--primary" : "button--ghost"}`}
              style={{ padding: "0.25rem 0.55rem", fontSize: "0.75rem", minHeight: "26px", flex: "0 0 auto", whiteSpace: "nowrap" }}
              onClick={() => onTabChange("ABSENT")}
            >
              {t("attendance.roster.tabAbsent", { count: tabCounts.absent })}
            </button>
            <button
              type="button"
              className={`button ${activeTab === "LEAVE" ? "button--primary" : "button--ghost"}`}
              style={{ padding: "0.25rem 0.55rem", fontSize: "0.75rem", minHeight: "26px", flex: "0 0 auto", whiteSpace: "nowrap" }}
              onClick={() => onTabChange("LEAVE")}
            >
              {t("attendance.roster.tabLeave", { count: tabCounts.leave })}
            </button>
            <button
              type="button"
              className={`button ${activeTab === "FACE_AI" ? "button--primary" : "button--ghost"}`}
              style={{ padding: "0.25rem 0.55rem", fontSize: "0.75rem", minHeight: "26px", flex: "0 0 auto", whiteSpace: "nowrap" }}
              onClick={() => onTabChange("FACE_AI")}
            >
              {t("attendance.roster.tabFaceAi", { count: tabCounts.faceAi })}
            </button>
            <button
              type="button"
              className={`button ${activeTab === "PENDING" ? "button--primary" : "button--ghost"}`}
              style={{ padding: "0.25rem 0.55rem", fontSize: "0.75rem", minHeight: "26px", flex: "0 0 auto", whiteSpace: "nowrap" }}
              onClick={() => onTabChange("PENDING")}
            >
              {t("attendance.roster.tabPending", { count: tabCounts.pending })}
            </button>
            <button
              type="button"
              className={`button ${activeTab === "IP_FALLBACK" ? "button--primary" : "button--ghost"}`}
              style={{
                padding: "0.25rem 0.55rem",
                fontSize: "0.75rem",
                minHeight: "26px",
                flex: "0 0 auto",
                whiteSpace: "nowrap",
                ...(activeTab === "IP_FALLBACK"
                  ? { backgroundColor: "#d97706", borderColor: "#d97706", color: "#ffffff" }
                  : {}),
              }}
              onClick={() => onTabChange("IP_FALLBACK")}
            >
              {t("attendance.roster.tabIpFallback", { count: tabCounts.ipFallback })}
            </button>
            <button
              type="button"
              className={`button ${activeTab === "GEOFENCE_EXCEEDED" ? "button--primary" : "button--ghost"}`}
              style={{
                padding: "0.25rem 0.55rem",
                fontSize: "0.75rem",
                minHeight: "26px",
                flex: "0 0 auto",
                whiteSpace: "nowrap",
                ...(activeTab === "GEOFENCE_EXCEEDED"
                  ? { backgroundColor: "#dc2626", borderColor: "#dc2626", color: "#ffffff" }
                  : {}),
              }}
              onClick={() => onTabChange("GEOFENCE_EXCEEDED")}
            >
              {t("attendance.roster.tabOffset", { count: tabCounts.geofenceExceeded })}
            </button>
          </div>

          {/* Quick Search */}
          <div style={{ minWidth: isMobile ? "100%" : "220px", flex: isMobile ? "1 1 100%" : "0 1 280px" }}>
            <input
              type="text"
              className="input"
              placeholder={t("attendance.roster.searchPlaceholder")}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              style={{ padding: "0.35rem 0.65rem", fontSize: "0.82rem", width: "100%" }}
            />
          </div>
        </div>

        {/* Active Context Filter Indicators */}
        {(selectedShedId || dashboardShift) && (
          <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", marginTop: "0.5rem", fontSize: "0.8rem", flexWrap: "wrap" }}>
            <span className="muted">{t("attendance.roster.filteredBy")}</span>
            {selectedShedId && (
              <span className="tag" style={{ background: "var(--paper)", fontSize: "0.75rem" }}>
                {t("attendance.roster.shedFilter")} {selectedShedId === "unassigned"
                  ? t("attendance.generalStaff")
                  : (() => {
                      const num = shedList.find((s) => s.id === selectedShedId)?.number;
                      if (!num) return selectedShedId;
                      if (num.toLowerCase().includes("ac room")) return t("attendance.acRoom");
                      return num.toLowerCase().startsWith("shed") ? num.replace("-", " ") : t("attendance.shedNumber", { number: num });
                    })()}
                <button
                  type="button"
                  onClick={() => onShedChange("")}
                  style={{ border: "none", background: "transparent", cursor: "pointer", marginLeft: "4px" }}
                >
                  ✕
                </button>
              </span>
            )}
            {dashboardShift && (
              <span className="tag" style={{ background: "var(--paper)", fontSize: "0.75rem", borderColor: SHIFT_CONFIG[dashboardShift].color }}>
                {t("attendance.roster.shiftFilter")} {SHIFT_CONFIG[dashboardShift].icon} {statusLabel(dashboardShift)}
                <button
                  type="button"
                  onClick={() => onShiftChange("")}
                  style={{ border: "none", background: "transparent", cursor: "pointer", marginLeft: "4px" }}
                >
                  ✕
                </button>
              </span>
            )}
            <button
              type="button"
              className="button button--ghost"
              style={{ padding: "1px 6px", fontSize: "0.75rem", minHeight: "20px" }}
              onClick={onResetAllFilters}
            >
              {t("attendance.roster.resetAllFilters")}
            </button>
          </div>
        )}
      </div>

      {/* Table Content */}
      {loading ? (
        <div style={{ textAlign: "center", padding: "4rem", color: "var(--ink-soft)" }}>
          {t("attendance.roster.loadingRecords")}
        </div>
      ) : records.length === 0 ? (
        <div className="panel__pad">
          <EmptyState
            title={t("attendance.roster.noMatchesTitle")}
            description={t("attendance.roster.noMatchesDescription", { date: formatDate(date) })}
            action={
              <Button variant="secondary" onClick={onResetAllFilters}>
                {t("attendance.roster.clearFilters")}
              </Button>
            }
          />
        </div>
      ) : isMobile ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", padding: "0.5rem" }}>
          {records.map((record) => {
            const isPending = !record.approvedAt;
            const isFaceAi = record.verificationMode === "FACE_AI";
            const statusBorderColor =
              record.status === "PRESENT"
                ? "var(--moss)"
                : record.status === "ABSENT"
                ? "var(--rust)"
                : record.status === "HALF_DAY"
                ? "var(--clay)"
                : "var(--ink-faint)";

            return (
              <div
                key={record.id}
                style={{
                  background: "var(--surface)",
                  border: "1px solid var(--line)",
                  borderLeft: `4px solid ${statusBorderColor}`,
                  borderRadius: "var(--radius)",
                  padding: "0.55rem 0.65rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.35rem",
                  boxShadow: "var(--shadow-sm)",
                }}
              >
                {/* Header row: Person & Status */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", minWidth: 0 }}>
                    <AttendanceAvatar
                      photoUrl={record.person.photoUrl}
                      name={record.person.name}
                      type={record.person.type}
                      size={32}
                      onPreview={
                        record.person.photoUrl
                          ? () =>
                              onSnapshotPreview({
                                url: record.person.photoUrl!,
                                name: record.person.name,
                                title: t("attendance.roster.profilePhotoTitle", {
                                  personType: record.person.type === "EMPLOYEE" ? t("attendance.employee") : t("attendance.worker"),
                                }),
                              })
                          : undefined
                      }
                    />
                    <div style={{ minWidth: 0 }}>
                      <Link
                        className="table__link"
                        to={`/attendance/${record.id}`}
                        style={{ fontWeight: 700, fontSize: "0.85rem", display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                      >
                        {record.person.name}
                      </Link>
                      <div className="table__sub numeric" style={{ fontSize: "0.7rem" }}>
                        {record.person.type === "EMPLOYEE" ? t("attendance.roster.employeeIcon") : t("attendance.roster.workerIcon")} · {record.person.code}
                      </div>
                    </div>
                  </div>
                  <StatusTag status={record.status} />
                </div>

                {/* Meta row: Date & Shift & Station & Time */}
                <div style={{ display: "flex", alignItems: "center", gap: "0.35rem", flexWrap: "wrap", fontSize: "0.72rem" }}>
                  <span className="tag" style={{ background: "var(--surface-sunk)", fontWeight: 600, fontSize: "0.7rem", padding: "1px 6px" }}>
                    📅 {formatDate(record.date)}
                  </span>

                  <span
                    className="tag"
                    style={{
                      background: "var(--surface-sunk)",
                      border: `1px solid ${SHIFT_CONFIG[record.shift]?.color || "var(--line)"}`,
                      fontSize: "0.7rem",
                      padding: "1px 6px",
                      fontWeight: 600,
                    }}
                  >
                    {SHIFT_CONFIG[record.shift]?.icon} {statusLabel(record.shift)}
                  </span>

                  {record.shed?.number ? (
                    <span className="tag" style={{ background: "var(--surface-sunk)", fontWeight: 500, fontSize: "0.7rem", padding: "1px 5px" }}>
                      {record.shed.number.toLowerCase().includes("ac room")
                        ? t("attendance.acRoom")
                        : record.shed.number.toLowerCase().startsWith("shed")
                        ? record.shed.number.replace("-", " ")
                        : t("attendance.shedNumber", { number: record.shed.number })}
                    </span>
                  ) : (
                    <span className="tag" style={{ background: "var(--surface-sunk)", fontSize: "0.7rem", padding: "1px 5px" }}>
                      {t("attendance.generalStaff")}
                    </span>
                  )}

                  {record.createdAt && (
                    <span className="muted" style={{ fontSize: "0.7rem", marginLeft: "auto", fontWeight: 500, whiteSpace: "nowrap" }}>
                      🕒 {new Date(record.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  )}
                </div>

                {/* Footer row: Verification & Actions */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: "0.25rem", borderTop: "1px dashed var(--line)", fontSize: "0.72rem", gap: "0.4rem" }}>
                  <div>
                    {isFaceAi ? (
                      <div style={{ display: "flex", alignItems: "center", gap: "0.25rem" }}>
                        <span
                          className="tag"
                          style={{
                            background: "#e8f0fe",
                            borderColor: "#c2d7ff",
                            color: "#1f4d8f",
                            fontSize: "0.68rem",
                            fontWeight: 600,
                            padding: "1px 4px",
                          }}
                        >
                          📸 {record.confidenceScore ? `${Math.round(record.confidenceScore)}%` : t("attendance.roster.faceAi")}
                        </span>
                        {record.snapshotUrl && (
                          <button
                            type="button"
                            className="button button--ghost"
                            style={{ padding: "0 3px", fontSize: "0.65rem", minHeight: "18px" }}
                            onClick={() =>
                              onSnapshotPreview({
                                url: record.snapshotUrl!,
                                name: record.person.name,
                                score: record.confidenceScore,
                              })
                            }
                          >
                            {t("attendance.roster.photo")}
                          </button>
                        )}
                      </div>
                    ) : record.locationSource === "GEOFENCE_EXCEEDED" && record.latitude != null && record.longitude != null ? (
                      <a
                        href={`https://www.google.com/maps?q=${record.latitude},${record.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          textDecoration: "none",
                          fontSize: "0.68rem",
                          fontWeight: 600,
                          color: "#b91c1c",
                          background: "#fee2e2",
                          padding: "1px 5px",
                          borderRadius: 4,
                          border: "1px solid #fca5a5",
                        }}
                        title={record.notes || t("attendance.roster.outsideGeofence")}
                      >
                        {t("attendance.roster.offsetLink")}
                      </a>
                    ) : record.locationSource === "IP_FALLBACK" && record.latitude != null && record.longitude != null ? (
                      <a
                        href={`https://www.google.com/maps?q=${record.latitude},${record.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          textDecoration: "none",
                          fontSize: "0.68rem",
                          fontWeight: 600,
                          color: "#92400e",
                          background: "#fef3c7",
                          padding: "1px 5px",
                          borderRadius: 4,
                          border: "1px solid #fde68a",
                        }}
                        title={`${t("attendance.roster.ipPrefix")} ${record.ipAddress || t("attendance.roster.unknown")}, ${t("attendance.roster.accuracyPrefix")} ±${record.accuracy ? Math.round(record.accuracy > 1000 ? record.accuracy / 1000 : record.accuracy) + (record.accuracy > 1000 ? t("attendance.roster.km") : t("attendance.roster.m")) : t("attendance.roster.na")}`}
                      >
                        {t("attendance.roster.ipFallbackLink")}
                      </a>
                    ) : record.latitude != null && record.longitude != null ? (
                      <a
                        href={`https://www.google.com/maps?q=${record.latitude},${record.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ textDecoration: "none", color: "var(--ink-soft)" }}
                      >
                        {t("attendance.roster.gpsLink")}
                      </a>
                    ) : (
                      <span className="muted" style={{ fontSize: "0.68rem" }}>{t("attendance.roster.manual")}</span>
                    )}
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
                    {isPending ? (
                      canApprove ? (
                        <button
                          type="button"
                          className="button button--secondary"
                          style={{
                            padding: "0.15rem 0.4rem",
                            fontSize: "0.7rem",
                            minHeight: "22px",
                            borderColor: "var(--clay)",
                            color: "var(--clay)",
                          }}
                          disabled={approvingId === record.id}
                          onClick={() => onApproveSingle(record.id)}
                        >
                          {approvingId === record.id ? "..." : t("attendance.roster.approve")}
                        </button>
                      ) : (
                        <span className="tag" style={{ background: "var(--clay-soft)", color: "var(--clay)", fontSize: "0.68rem", padding: "1px 4px" }}>
                          {t("common.pending")}
                        </span>
                      )
                    ) : (
                      <span className="tag" style={{ background: "var(--moss-soft)", color: "var(--moss)", fontSize: "0.68rem", padding: "1px 4px" }}>
                        {t("attendance.roster.approved")}
                      </span>
                    )}

                    <Link
                      to={`/attendance/${record.id}`}
                      className="button button--ghost"
                      style={{ padding: "0.15rem 0.4rem", fontSize: "0.7rem", minHeight: "22px" }}
                    >
                      {t("attendance.roster.details")}
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">{t("attendance.roster.colPersonRole")}</th>
                <th scope="col">{t("attendance.roster.colStationShed")}</th>
                <th scope="col">{t("attendance.shift.label")}</th>
                <th scope="col">{t("common.status")}</th>
                <th scope="col">{t("attendance.roster.colVerificationMethod")}</th>
                <th scope="col">{t("attendance.roster.colRecordedTimeBy")}</th>
                <th scope="col">{t("attendance.approval")}</th>
                <th scope="col" style={{ textAlign: "right" }}>{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {records.map((record) => {
                const isPending = !record.approvedAt;
                const isFaceAi = record.verificationMode === "FACE_AI";

                return (
                  <tr key={record.id}>
                    {/* Person */}
                    <td data-label={t("attendance.person")}>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.65rem" }}>
                        <AttendanceAvatar
                          photoUrl={record.person.photoUrl}
                          name={record.person.name}
                          type={record.person.type}
                          size={36}
                          onPreview={
                            record.person.photoUrl
                              ? () =>
                                  onSnapshotPreview({
                                    url: record.person.photoUrl!,
                                    name: record.person.name,
                                    title: t("attendance.roster.profilePhotoTitle", {
                                  personType: record.person.type === "EMPLOYEE" ? t("attendance.employee") : t("attendance.worker"),
                                }),
                                  })
                              : undefined
                          }
                        />
                        <div>
                          <Link className="table__link" to={`/attendance/${record.id}`}>
                            {record.person.name}
                          </Link>
                          <span className="table__sub numeric">
                            {record.person.type === "EMPLOYEE" ? t("attendance.roster.employeeIcon") : t("attendance.roster.workerIcon")} · {record.person.code}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Station / Shed */}
                    <td data-label={t("attendance.shed")}>
                      {record.shed?.number ? (
                        <span className="tag" style={{ background: "var(--surface-sunk)", fontWeight: 600 }}>
                          {record.shed.number.toLowerCase().includes("ac room")
                            ? t("attendance.acRoom")
                            : record.shed.number.toLowerCase().startsWith("shed")
                            ? record.shed.number.replace("-", " ")
                            : t("attendance.shedNumber", { number: record.shed.number })}
                        </span>
                      ) : (
                        <span className="muted">{t("attendance.generalStaff")}</span>
                      )}
                    </td>

                    {/* Shift */}
                    <td data-label={t("attendance.shift.label")}>
                      <span style={{ fontSize: "0.85rem", fontWeight: 500 }}>
                        {statusLabel(record.shift)}
                      </span>
                    </td>

                    {/* Status */}
                    <td data-label={t("common.status")}>
                      <StatusTag status={record.status} />
                    </td>

                    {/* Verification Method */}
                    <td data-label={t("attendance.roster.dataVerification")}>
                      {isFaceAi ? (
                        <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                          <span
                            className="tag"
                            style={{
                              background: "#e8f0fe",
                              borderColor: "#c2d7ff",
                              color: "#1f4d8f",
                              fontSize: "0.75rem",
                              fontWeight: 600,
                            }}
                          >
                            📸 {t("attendance.roster.faceAi")} {record.confidenceScore ? `(${Math.round(record.confidenceScore)}%)` : ""}
                          </span>
                          {record.snapshotUrl && (
                            <button
                              type="button"
                              className="button button--ghost"
                              style={{ padding: "1px 4px", fontSize: "0.7rem", minHeight: "20px" }}
                              onClick={() =>
                                onSnapshotPreview({
                                  url: record.snapshotUrl!,
                                  name: record.person.name,
                                  score: record.confidenceScore,
                                })
                              }
                              title={t("attendance.roster.viewFaceSnapshot")}
                            >
                              {t("attendance.roster.photoZoom")}
                            </button>
                          )}
                        </div>
                      ) : record.locationSource === "GEOFENCE_EXCEEDED" && record.latitude != null && record.longitude != null ? (
                        <a
                          href={`https://www.google.com/maps?q=${record.latitude},${record.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            fontSize: "0.78rem",
                            fontWeight: 600,
                            textDecoration: "none",
                            color: "#b91c1c",
                            background: "#fee2e2",
                            padding: "2px 8px",
                            borderRadius: 4,
                            border: "1px solid #fca5a5",
                            display: "inline-block",
                          }}
                          title={record.notes || t("attendance.roster.outsideGeofenceKm")}
                        >
                          {t("attendance.roster.locationOffsetLink")}
                        </a>
                      ) : record.locationSource === "IP_FALLBACK" && record.latitude != null && record.longitude != null ? (
                        <a
                          href={`https://www.google.com/maps?q=${record.latitude},${record.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            fontSize: "0.78rem",
                            fontWeight: 600,
                            textDecoration: "none",
                            color: "#92400e",
                            background: "#fef3c7",
                            padding: "2px 8px",
                            borderRadius: 4,
                            border: "1px solid #fde68a",
                            display: "inline-block",
                          }}
                          title={`${t("attendance.roster.ipAddressPrefix")} ${record.ipAddress || t("attendance.roster.unknown")}, ${t("attendance.roster.accuracyPrefix")} ±${record.accuracy ? Math.round(record.accuracy > 1000 ? record.accuracy / 1000 : record.accuracy) + (record.accuracy > 1000 ? t("attendance.roster.km") : t("attendance.roster.m")) : t("attendance.roster.na")}`}
                        >
                          🌐 {t("attendance.roster.ipFallback")} {record.ipAddress ? `(${record.ipAddress})` : ""} ↗
                        </a>
                      ) : record.latitude != null && record.longitude != null ? (
                        <a
                          href={`https://www.google.com/maps?q=${record.latitude},${record.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ fontSize: "0.8rem", textDecoration: "none", color: "var(--ink-soft)" }}
                          title={t("attendance.roster.gpsCoordinates", { lat: record.latitude, lng: record.longitude })}
                        >
                          {t("attendance.roster.gpsLocationLink")}
                        </a>
                      ) : (
                        <span className="muted" style={{ fontSize: "0.8rem" }}>{t("attendance.roster.manualEntry")}</span>
                      )}
                    </td>

                    {/* Time & Recorded By */}
                    <td data-label={t("attendance.roster.dataRecordedBy")}>
                      <div style={{ fontSize: "0.85rem" }}>
                        {record.createdAt
                          ? new Date(record.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                          : "—"}
                      </div>
                      {record.recordedBy?.name && (
                        <span className="table__sub">{t("attendance.roster.byPrefix")} {record.recordedBy.name}</span>
                      )}
                    </td>

                    {/* Approval Status */}
                    <td data-label={t("attendance.approval")}>
                      {isPending ? (
                        canApprove ? (
                          <button
                            type="button"
                            className="button button--secondary"
                            style={{
                              padding: "0.2rem 0.55rem",
                              fontSize: "0.75rem",
                              minHeight: "26px",
                              borderColor: "var(--clay)",
                              color: "var(--clay)",
                            }}
                            disabled={approvingId === record.id}
                            onClick={() => onApproveSingle(record.id)}
                          >
                            {approvingId === record.id ? t("attendance.roster.approving") : t("attendance.roster.approve")}
                          </button>
                        ) : (
                          <span className="tag" style={{ background: "var(--clay-soft)", color: "var(--clay)" }}>
                            {t("common.pending")}
                          </span>
                        )
                      ) : (
                        <span
                          className="tag"
                          style={{ background: "var(--moss-soft)", color: "var(--moss)" }}
                          title={record.approvedBy?.name ? t("attendance.roster.approvedBy", { name: record.approvedBy.name }) : undefined}
                        >
                          {t("attendance.roster.approved")}
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td data-label="Actions" style={{ textAlign: "right" }}>
                      <Link
                        to={`/attendance/${record.id}`}
                        className="button button--ghost"
                        style={{ padding: "0.2rem 0.5rem", fontSize: "0.8rem", minHeight: "26px" }}
                      >
                        {t("attendance.roster.details")}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
