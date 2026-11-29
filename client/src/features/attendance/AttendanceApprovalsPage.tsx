import { useState, useMemo, useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Bot, Globe, MapPin, PartyPopper } from "lucide-react";
import { useAuth } from "../../auth/use-auth.js";
import { ApiError } from "../../api/client.js";
import { friendlyErrorMessage } from "../../lib/friendly-error.js";
import {
  fetchAttendance,
  fetchFarms,
  bulkApproveAttendance,
  approveAttendance,
  type AttendanceListResponse,
} from "../../api/resources.js";
import type { Attendance, Farm, Shift } from "../../api/types.js";
import { SHIFTS } from "../../api/types.js";
import { PageHeader } from "../../layout/PageHeader.js";
import { useResource } from "../../hooks/useResource.js";
import { useToast } from "../../components/use-toast.js";
import { statusLabel, todayInputValue, formatDate } from "../../lib/display.js";
import { SHIFT_ICONS } from "../../lib/shift-timing.js";
import {
  Button,
  Panel,
  StatusTag,
  EmptyState,
  TableSkeleton,
  ErrorState,
} from "../../components/ui.js";
import { AttendanceAvatar } from "./AttendanceAvatar.js";
import { SnapshotPreviewModal } from "./SnapshotPreviewModal.js";
import { ConfirmDialog } from "../../components/Dialog.js";
import type { SnapshotPreviewData } from "./attendance-dashboard-types.js";
import { useIsMobile } from "../../hooks/useIsMobile.js";
import { useAutoSelectFarm } from "../../lib/farm-selection.js";
import "./Attendance.css";

type SourceFilter =
  | "ALL"
  | "GEOFENCE_EXCEEDED"
  | "IP_FALLBACK"
  | "FACE_AI"
  | "GPS_EXACT";

export function AttendanceApprovalsPage(): React.ReactElement {
  const { user } = useAuth();
  const { notify } = useToast();
  const { t } = useTranslation();
  const isMobile = useIsMobile();

  const [params, setParams] = useSearchParams();
  const setParam = useCallback(
    (key: string, value: string) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value) next.set(key, value);
          else next.delete(key);
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  // Filters
  const rawSource = params.get("source") || params.get("filter") || "ALL";
  const sourceFilter = (
    ["ALL", "GEOFENCE_EXCEEDED", "IP_FALLBACK", "FACE_AI", "GPS_EXACT"].includes(
      rawSource,
    )
      ? rawSource
      : "ALL"
  ) as SourceFilter;

  // Date Filter: If navigated from notification without explicit date, default to All Dates
  const dateParam = params.get("date");
  const date =
    dateParam !== null
      ? dateParam
      : sourceFilter === "IP_FALLBACK" || sourceFilter === "GEOFENCE_EXCEEDED"
        ? ""
        : todayInputValue();

  const farmId = params.get("farmId") || "";
  const shift = (params.get("shift") || "") as Shift | "";
  const approvalTab = (params.get("tab") || "PENDING") as
    | "PENDING"
    | "APPROVED"
    | "ALL";
  const search = params.get("q") || "";
  const page = Number(params.get("page")) || 1;

  // Selected rows & modals
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [bulkApproving, setBulkApproving] = useState(false);
  const [confirmingBulk, setConfirmingBulk] = useState<
    "selected" | "all" | null
  >(null);
  const [inspectingRecord, setInspectingRecord] = useState<Attendance | null>(
    null,
  );
  const [snapshotPreview, setSnapshotPreview] =
    useState<SnapshotPreviewData | null>(null);

  const showFarm =
    user?.scope.level === "COMPANY" || user?.scope.level === "GLOBAL";

  const farms = useResource<Farm[]>("farms:approvals", () => fetchFarms(), {
    enabled: showFarm,
  });
  const farmOptions = farms.data ?? [];

  const onSelectFarm = useCallback(
    (id: string) => {
      setParam("farmId", id);
    },
    [setParam],
  );

  const { handleFarmChange } = useAutoSelectFarm(
    farmId,
    onSelectFarm,
    farmOptions,
  );

  const attendanceResource = useResource<AttendanceListResponse>(
    `approvals:${date}:${farmId}:${shift}:${sourceFilter}:${approvalTab}:${search}:${page}`,
    (signal) =>
      fetchAttendance(
        {
          ...(date ? { date } : {}),
          ...(farmId ? { farmId } : {}),
          ...(shift ? { shift } : {}),
          ...(sourceFilter !== "ALL" && sourceFilter !== "FACE_AI"
            ? { locationSource: sourceFilter as any }
            : {}),
          ...(approvalTab === "PENDING"
            ? { pendingApproval: true }
            : approvalTab === "APPROVED"
              ? { approvalStatus: "APPROVED" }
              : {}),
          ...(search ? { search } : {}),
          limit: 200,
          page,
        },
        signal,
      ),
  );

  // Overview resource to calculate persistent KPI counts across filters
  const overviewResource = useResource<AttendanceListResponse>(
    `approvals-overview:${date}:${farmId}:${shift}:${sourceFilter}`,
    (signal) =>
      fetchAttendance(
        {
          ...(date ? { date } : {}),
          ...(farmId ? { farmId } : {}),
          ...(shift ? { shift } : {}),
          ...(sourceFilter !== "ALL" && sourceFilter !== "FACE_AI"
            ? { locationSource: sourceFilter as any }
            : {}),
          limit: 500,
        },
        signal,
      ),
  );

  const rawRecords: Attendance[] = attendanceResource.data?.attendance ?? [];
  const overviewRecords: Attendance[] =
    overviewResource.data?.attendance ?? rawRecords;

  // Client-side filter for FACE_AI if selected
  const records = useMemo(() => {
    if (sourceFilter === "FACE_AI") {
      return rawRecords.filter((r) => r.verificationMode === "FACE_AI");
    }
    return rawRecords;
  }, [rawRecords, sourceFilter]);

  // KPI Metrics. All counts derive from the unfiltered overview (no tab filter)
  // so the cards stay correct no matter which status tab is active.
  const kpis = useMemo(() => {
    const pendingList = overviewRecords.filter((r) => !r.approvedAt);
    return {
      totalShown: overviewRecords.length,
      pending: pendingList.length,
      geofenceExceeded: pendingList.filter(
        (r) => r.locationSource === "GEOFENCE_EXCEEDED",
      ).length,
      ipFallback: pendingList.filter(
        (r) => r.locationSource === "IP_FALLBACK",
      ).length,
      faceAi: pendingList.filter((r) => r.verificationMode === "FACE_AI").length,
      approved: overviewRecords.filter((r) => r.approvedAt).length,
    };
  }, [overviewRecords, records]);

  // Selection helpers
  const pendingRecords = useMemo(
    () => records.filter((r) => !r.approvedAt),
    [records],
  );
  const allPendingSelected =
    pendingRecords.length > 0 &&
    pendingRecords.every((r) => selectedIds.has(r.id));

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const toggleSelectAll = () => {
    if (allPendingSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(pendingRecords.map((r) => r.id)));
    }
  };

  // Single Approve
  const handleApproveSingle = async (id: string) => {
    setApprovingId(id);
    try {
      await approveAttendance(id);
      notify("success", t("attendance.toast.approved"));
      attendanceResource.reload();
      overviewResource.reload();
      if (inspectingRecord?.id === id) {
        setInspectingRecord((prev) =>
          prev
            ? { ...prev, approvedAt: new Date().toISOString(), approvedBy: { id: user?.id ?? "", name: user?.employee?.name || "You" } }
            : null,
        );
      }
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    } catch (err: unknown) {
      notify(
        "error",
        err instanceof ApiError ? friendlyErrorMessage(err, t) : t("attendance.toast.approveFailed"),
      );
    } finally {
      setApprovingId(null);
    }
  };

  // Bulk Approve Selected
  const handleBulkApproveSelected = async () => {
    setConfirmingBulk("selected");
    if (selectedIds.size === 0) return;
  };

  // Bulk Approve All Pending
  const handleBulkApproveAll = async () => {
    setConfirmingBulk("all");
    if (pendingRecords.length === 0) return;
  };

  const approveBulk = async (mode: "selected" | "all") => {
    const ids =
      mode === "selected" ? Array.from(selectedIds) : pendingRecords.map((r) => r.id);
    if (ids.length === 0) return;
    setConfirmingBulk(null);
    setBulkApproving(true);
    try {
      const res = await bulkApproveAttendance(ids);
      notify("success", t("attendance.toast.approveAllSuccess", { count: res.approvedCount }));
      setSelectedIds(new Set());
      attendanceResource.reload();
      overviewResource.reload();
    } catch (err: unknown) {
      notify(
        "error",
        err instanceof ApiError ? friendlyErrorMessage(err, t) : t("attendance.toast.approveAllFailed"),
      );
    } finally {
      setBulkApproving(false);
    }
  };

  // Render informative reason badge for review
  const renderReasonBadge = (record: Attendance) => {
    if (record.locationSource === "GEOFENCE_EXCEEDED") {
      return (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            padding: "2px 8px",
            borderRadius: 6,
            background: "var(--rust-soft)",
            border: "1px solid color-mix(in srgb, var(--rust) 35%, transparent)",
            color: "var(--rust)",
            fontSize: "0.74rem",
            fontWeight: 700,
          }}
          title={record.notes || t("attendanceApprovals.outsideFarmGeofence")}
        >
          {t("attendanceApprovals.outsideFarmArea")}
        </span>
      );
    }
    if (record.locationSource === "IP_FALLBACK") {
      return (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            padding: "2px 8px",
            borderRadius: 6,
            background: "var(--clay-soft)",
            border: "1px solid color-mix(in srgb, var(--clay) 35%, transparent)",
            color: "var(--clay)",
            fontSize: "0.74rem",
            fontWeight: 700,
          }}
          title={t("attendanceApprovals.ipBadgeTitle", {
            ip: record.ipAddress || t("attendance.roster.unknown"),
            acc: record.accuracy ? Math.round(record.accuracy) + "m" : t("attendance.roster.na"),
          })}
        >
          {t("attendanceApprovals.locationNotFound")}
        </span>
      );
    }
    if (record.verificationMode === "FACE_AI") {
      return (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            padding: "2px 8px",
            borderRadius: 6,
            background: "#e8f0fe",
            border: "1px solid #c2d7ff",
            color: "#1f4d8f",
            fontSize: "0.74rem",
            fontWeight: 700,
          }}
        >
          {t("attendanceApprovals.checkedByFace")} {record.confidenceScore ? `(${Math.round(record.confidenceScore)}%)` : ""}
        </span>
      );
    }
    return (
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 4,
          padding: "2px 8px",
          borderRadius: 6,
          background: "var(--moss-soft)",
          border: "1px solid color-mix(in srgb, var(--moss) 35%, transparent)",
          color: "var(--moss)",
          fontSize: "0.74rem",
          fontWeight: 600,
        }}
      >
        {t("attendanceApprovals.gpsExact")}
      </span>
    );
  };

  return (
    <>
      <div className="stack" style={{ gap: isMobile ? "0.85rem" : "1.25rem" }}>
      <PageHeader title={t("attendance.approvalsTitle")} />

      {/* KPI Insight Metric Cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: isMobile
            ? "repeat(2, 1fr)"
            : "repeat(5, 1fr)",
          gap: isMobile ? "0.5rem" : "0.75rem",
        }}
      >
        {[
          {
            label: t("attendanceApprovals.totalRecords"),
            value: kpis.totalShown,
            color: "var(--ink-soft)",
            bg: "var(--surface-sunk)",
            filterSource: "ALL",
          },
          {
            label: t("attendanceApprovals.pendingReview"),
            value: kpis.pending,
            color: "var(--clay)",
            bg: "var(--clay-soft)",
            tabKey: "PENDING",
          },
          {
            label: t("attendanceApprovals.outsideFarmArea"),
            value: kpis.geofenceExceeded,
            color: "var(--rust)",
            bg: "var(--rust-soft)",
            filterSource: "GEOFENCE_EXCEEDED",
          },
          {
            label: t("attendanceApprovals.locationNotFound"),
            value: kpis.ipFallback,
            color: "var(--clay)",
            bg: "var(--clay-soft)",
            filterSource: "IP_FALLBACK",
          },
          {
            label: t("attendanceApprovals.approvedKpi"),
            value: kpis.approved,
            color: "var(--moss)",
            bg: "var(--moss-soft)",
            tabKey: "APPROVED",
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            onClick={() => {
              if (kpi.filterSource) {
                setParam("source", kpi.filterSource === "ALL" ? "" : kpi.filterSource);
              }
              if (kpi.tabKey) {
                setParam("tab", kpi.tabKey === "PENDING" ? "" : kpi.tabKey);
              }
            }}
            style={{
              padding: isMobile ? "8px 10px" : "12px 14px",
              borderRadius: "var(--radius)",
              background: kpi.bg,
              border: `1px solid color-mix(in srgb, ${kpi.color} 30%, var(--surface))`,
              cursor: "pointer",
              transition: "transform 0.1s ease, box-shadow 0.1s ease",
            }}
            title={t("attendanceApprovals.filterByCategory")}
          >
            <div
              style={{
                fontSize: isMobile ? 20 : 26,
                fontWeight: 700,
                color: kpi.color,
                lineHeight: 1.1,
              }}
            >
              {kpi.value}
            </div>
            <div
              style={{
                fontSize: isMobile ? 11 : 12,
                color: kpi.color,
                fontWeight: 600,
                marginTop: 3,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {kpi.label}
            </div>
          </div>
        ))}
      </div>

      {/* Filter Toolbar */}
      <Panel bleed>
        <div
          style={{
            padding: isMobile ? "0.6rem 0.75rem" : "0.75rem 1.25rem",
            borderBottom: "1px solid var(--line)",
            background: "var(--surface-sunk)",
          }}
        >
          <div
            style={{
              display: "flex",
              gap: isMobile ? "0.4rem" : "0.75rem",
              flexWrap: "wrap",
              alignItems: "center",
            }}
          >
            {/* Date Selector */}
            <div style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <input
                type="date"
                className="input"
                value={date}
                onChange={(e) => setParam("date", e.target.value)}
                style={{
                  padding: "0.3rem 0.5rem",
                  fontSize: "0.82rem",
                  width: isMobile ? "100%" : "auto",
                }}
              />
              {date ? (
                <button
                  type="button"
                  className="button button--ghost"
                  onClick={() => setParam("date", "")}
                  title={t("attendanceApprovals.viewAllDates")}
                  style={{
                    fontSize: "0.72rem",
                    padding: "0.2rem 0.45rem",
                    minHeight: "28px",
                    color: "var(--ink-soft)",
                    whiteSpace: "nowrap",
                  }}
                >
                  {t("attendanceApprovals.allDates")}
                </button>
              ) : (
                <button
                  type="button"
                  className="button button--secondary"
                  onClick={() => setParam("date", todayInputValue())}
                  title={t("attendanceApprovals.filterToday")}
                  style={{
                    fontSize: "0.72rem",
                    padding: "0.2rem 0.5rem",
                    minHeight: "28px",
                    whiteSpace: "nowrap",
                  }}
                >
                  {t("attendanceApprovals.today")}
                </button>
              )}
            </div>

            {/* Farm Picker */}
            {showFarm && (
              <select
                className="input"
                value={farmId}
                onChange={(e) => handleFarmChange(e.target.value)}
                style={{
                  padding: "0.3rem 0.5rem",
                  fontSize: "0.82rem",
                  minWidth: 130,
                }}
              >
                <option value="">{t("common.allFarms")}</option>
                {farmOptions.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            )}

            {/* Shift Emoji Tabs */}
            <div className="segmented" role="group" aria-label={t("attendance.shift.label")}>
              <button
                type="button"
                className={shift === "" ? "segmented__item segmented__item--active" : "segmented__item"}
                aria-pressed={shift === ""}
                title={t("attendanceApprovals.allShiftsTitle")}
                onClick={() => setParam("shift", "")}
              >
                {t("attendanceApprovals.all")}
              </button>
              {SHIFTS.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={shift === s ? "segmented__item segmented__item--active" : "segmented__item"}
                  aria-pressed={shift === s}
                  aria-label={statusLabel(s)}
                  title={statusLabel(s)}
                  onClick={() => setParam("shift", s)}
                >
                  {SHIFT_ICONS[s]}
                </button>
              ))}
            </div>

            {/* Reason / Source Filter */}
            <select
              className="input"
              value={sourceFilter}
              onChange={(e) =>
                setParam("source", e.target.value === "ALL" ? "" : e.target.value)
              }
              style={{
                padding: "0.3rem 0.5rem",
                fontSize: "0.82rem",
                minWidth: 140,
                fontWeight: 600,
              }}
            >
              <option value="ALL">{t("attendanceApprovals.allReviewReasons")}</option>
              <option value="GEOFENCE_EXCEEDED">{t("attendanceApprovals.outsideFarmArea")}</option>
              <option value="IP_FALLBACK">{t("attendanceApprovals.locationNotFoundNoGps")}</option>
              <option value="FACE_AI">{t("attendanceApprovals.checkedByFace")}</option>
              <option value="GPS_EXACT">{t("attendanceApprovals.gpsVerifiedExact")}</option>
            </select>

            {/* Search Input */}
            <input
              type="text"
              className="input"
              placeholder={t("attendanceApprovals.searchPlaceholder")}
              value={search}
              onChange={(e) => setParam("q", e.target.value)}
              style={{
                padding: "0.3rem 0.5rem",
                fontSize: "0.82rem",
                flex: isMobile ? "1 1 100%" : "0 1 220px",
              }}
            />
          </div>

          {/* Status Tabs */}
          <div
            style={{
              display: "flex",
              gap: "0.35rem",
              marginTop: "0.6rem",
              overflowX: "auto",
              scrollbarWidth: "none",
            }}
          >
            {(
              [
                {
                  key: "PENDING" as const,
                  label: t("attendanceApprovals.pendingReviewTab", { count: kpis.pending }),
                  color: "var(--clay)",
                },
                {
                  key: "APPROVED" as const,
                  label: t("attendanceApprovals.approvedRecordsTab", { count: kpis.approved }),
                  color: "var(--moss)",
                },
                {
                  key: "ALL" as const,
                  label: t("attendanceApprovals.allSessionsTab", { count: kpis.totalShown }),
                  color: undefined,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                className={`button ${approvalTab === tab.key ? "button--primary" : "button--ghost"}`}
                style={{
                  padding: "0.25rem 0.65rem",
                  fontSize: "0.76rem",
                  minHeight: 28,
                  whiteSpace: "nowrap",
                  ...(approvalTab === tab.key && tab.color
                    ? { backgroundColor: tab.color, borderColor: tab.color }
                    : {}),
                }}
                onClick={() =>
                  setParam("tab", tab.key === "PENDING" ? "" : tab.key)
                }
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Bulk Action Controls */}
        {pendingRecords.length > 0 && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: isMobile ? "0.4rem" : "0.75rem",
              padding: isMobile ? "0.45rem 0.75rem" : "0.55rem 1.25rem",
              borderBottom: "1px solid var(--line)",
              background: "var(--clay-soft)",
              flexWrap: "wrap",
            }}
          >
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={allPendingSelected}
                onChange={toggleSelectAll}
              />
              {t("attendanceApprovals.selectAllPending", { count: pendingRecords.length })}
            </label>

            <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
              <Button
                type="button"
                variant="primary"
                disabled={selectedIds.size === 0 || bulkApproving}
                onClick={handleBulkApproveSelected}
                style={{ padding: "4px 12px", fontSize: 12 }}
              >
                {bulkApproving
                  ? t("attendance.roster.approving")
                  : t("attendanceApprovals.approveSelected", { count: selectedIds.size })}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={pendingRecords.length === 0 || bulkApproving}
                onClick={handleBulkApproveAll}
                style={{
                  padding: "4px 12px",
                  fontSize: 12,
                  borderColor: "var(--clay)",
                  color: "var(--clay)",
                }}
              >
                {t("attendanceApprovals.approveAllPending")}
              </Button>
            </div>
          </div>
        )}

        {/* Content Section: Table vs Mobile Cards */}
        {attendanceResource.loading ? (
          <div className="panel__pad">
            <TableSkeleton columns={7} />
          </div>
        ) : attendanceResource.error ? (
          <div className="panel__pad">
            <ErrorState
              error={attendanceResource.error}
              onRetry={attendanceResource.reload}
            />
          </div>
        ) : records.length === 0 ? (
          <div className="panel__pad">
            {approvalTab === "PENDING" && kpis.approved > 0 ? (
              <div
                style={{
                  padding: "1.25rem 1.5rem",
                  background: "var(--moss-soft)",
                  border: "1px solid color-mix(in srgb, var(--moss) 30%, transparent)",
                  borderRadius: "var(--radius)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "1rem",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ display: "inline-flex", alignItems: "center" }}><PartyPopper size={30} aria-hidden="true" /></span>
                  <div>
                    <div
                      style={{
                        fontWeight: 700,
                        color: "var(--moss)",
                        fontSize: "0.95rem",
                      }}
                    >
                      {t("attendanceApprovals.allReviewedApproved")}
                    </div>
                    <div
                      style={{
                        color: "var(--moss)",
                        fontSize: "0.82rem",
                        marginTop: 3,
                      }}
                    >
                      {t("attendanceApprovals.confirmedInDatabase", { count: kpis.approved })}
                    </div>
                  </div>
                </div>
                <Button
                  variant="secondary"
                  onClick={() => setParam("tab", "APPROVED")}
                  style={{
                    borderColor: "color-mix(in srgb, var(--moss) 40%, transparent)",
                    color: "var(--moss)",
                    fontSize: "0.82rem",
                    padding: "0.35rem 0.75rem",
                  }}
                >
                  {t("attendanceApprovals.viewApprovedRecords", { count: kpis.approved })}
                </Button>
              </div>
            ) : (
              <EmptyState
                title={
                  approvalTab === "PENDING"
                    ? t("attendanceApprovals.noPendingApprovals")
                    : t("attendanceApprovals.noRecordsFound")
                }
                description={
                  approvalTab === "PENDING"
                    ? date
                      ? t("attendanceApprovals.allSignedOff", { date })
                      : t("attendanceApprovals.nothingAwaiting")
                    : t("attendanceApprovals.tryAnotherFilter")
                }
              />
            )}
          </div>
        ) : isMobile ? (
          /* Mobile Card View with Rich Information */
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "0.65rem",
              padding: "0.65rem",
            }}
          >
            {records.map((record) => {
              const isPending = !record.approvedAt;
              const isGeofenceExceeded =
                record.locationSource === "GEOFENCE_EXCEEDED";
              const isIpFallback = record.locationSource === "IP_FALLBACK";

              return (
                <div
                  key={record.id}
                  style={{
                    background: isPending ? "var(--clay-soft)" : "var(--surface)",
                    borderRadius: "var(--radius)",
                    border: `1px solid ${
                      isGeofenceExceeded && isPending
                        ? "var(--rust)"
                        : isIpFallback && isPending
                          ? "color-mix(in srgb, var(--clay) 55%, transparent)"
                          : isPending
                            ? "var(--clay)"
                            : "var(--line)"
                    }`,
                    padding: "0.75rem",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.5rem",
                    boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
                  }}
                >
                  {/* Card Header */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      {isPending && (
                        <input
                          type="checkbox"
                          checked={selectedIds.has(record.id)}
                          onChange={() => toggleSelect(record.id)}
                          style={{ width: 16, height: 16 }}
                        />
                      )}
                      <AttendanceAvatar
                        photoUrl={record.person.photoUrl}
                        name={record.person.name}
                        type={record.person.type}
                        size={36}
                      />
                      <div>
                        <div style={{ fontWeight: 600, fontSize: "0.9rem" }}>
                          {record.person.name}
                        </div>
                        <div style={{ fontSize: "0.75rem", color: "var(--ink-soft)" }}>
                          {record.person.type === "EMPLOYEE" ? t("attendanceApprovals.empAbbr") : t("attendanceApprovals.wkrAbbr")} ·{" "}
                          <span className="numeric">{record.person.code}</span>
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 3 }}>
                      <StatusTag status={record.status} />
                      <span style={{ fontSize: "0.72rem", color: "var(--ink-soft)" }}>
                        {statusLabel(record.shift)}
                      </span>
                    </div>
                  </div>

                  {/* Primary Review Reason Banner */}
                  <div>
                    {isGeofenceExceeded ? (
                      <div
                        style={{
                          background: "var(--rust-soft)",
                          border: "1px solid color-mix(in srgb, var(--rust) 35%, transparent)",
                          borderRadius: 6,
                          padding: "6px 8px",
                          fontSize: "0.76rem",
                          color: "var(--rust)",
                        }}
                      >
                        <div style={{ fontWeight: 700, marginBottom: 2 }}>
                          {t("attendanceApprovals.outsideFarmArea")}
                        </div>
                        <div style={{ fontSize: "0.72rem" }}>
                          {record.notes || t("attendanceApprovals.outsideFarmGeofence")}
                        </div>
                      </div>
                    ) : isIpFallback ? (
                      <div
                        style={{
                          background: "var(--clay-soft)",
                          border: "1px solid color-mix(in srgb, var(--clay) 35%, transparent)",
                          borderRadius: 6,
                          padding: "6px 8px",
                          fontSize: "0.76rem",
                          color: "var(--clay)",
                        }}
                      >
                        <div style={{ fontWeight: 700, marginBottom: 2 }}>
                          {t("attendanceApprovals.locationNotFoundGpsUnavail")}
                        </div>
                        <div style={{ fontSize: "0.72rem" }}>
                          {t("attendanceApprovals.ipLine", { ip: record.ipAddress || t("attendance.roster.unknown"), acc: record.accuracy ? Math.round(record.accuracy) + "m" : t("attendanceApprovals.approx") })}
                        </div>
                      </div>
                    ) : record.verificationMode === "FACE_AI" ? (
                      <div
                        style={{
                          background: "#e8f0fe",
                          border: "1px solid #c2d7ff",
                          borderRadius: 6,
                          padding: "6px 8px",
                          fontSize: "0.76rem",
                          color: "#1f4d8f",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <div>
                          <strong>{t("attendanceApprovals.checkedByFace")}</strong>
                          <div style={{ fontSize: "0.72rem" }}>
                            {t("attendanceApprovals.confidence", { value: record.confidenceScore ? Math.round(record.confidenceScore) + "%" : t("attendanceApprovals.verified") })}
                          </div>
                        </div>
                        {record.snapshotUrl && (
                          <button
                            type="button"
                            className="button button--ghost"
                            style={{ padding: "2px 6px", fontSize: "0.72rem" }}
                            onClick={() =>
                              setSnapshotPreview({
                                url: record.snapshotUrl!,
                                name: record.person.name,
                                score: record.confidenceScore,
                              })
                            }
                          >
                            {t("attendanceApprovals.photo")}
                          </button>
                        )}
                      </div>
                    ) : (
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        {renderReasonBadge(record)}
                      </div>
                    )}
                  </div>

                  {/* Station & Coordinates Context */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "0.75rem",
                      color: "var(--ink-soft)",
                    }}
                  >
                    <span>
                      {t("attendanceApprovals.stationLine", { farm: record.farm.name, shed: record.shed?.number ? t("attendance.shedNumber", { number: record.shed.number }) : t("attendanceApprovals.generalStation") })}
                    </span>
                    {record.latitude != null && record.longitude != null && (
                      <a
                        href={`https://www.google.com/maps?q=${record.latitude},${record.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: "var(--focus)", fontWeight: 600, textDecoration: "none" }}
                      >
                        {t("attendanceApprovals.viewMap")}
                      </a>
                    )}
                  </div>

                  {/* Submission Audit Meta */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: "0.72rem",
                      borderTop: "1px dashed var(--line)",
                      paddingTop: "0.4rem",
                    }}
                  >
                    <span style={{ color: "var(--muted)" }}>
                      {record.createdAt
                        ? t("attendanceApprovals.recordedAt", { time: new Date(record.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) })
                        : "—"}
                      {record.recordedBy?.name ? t("attendanceApprovals.byName", { name: record.recordedBy.name }) : ""}
                    </span>

                    <div style={{ display: "flex", gap: "0.4rem" }}>
                      <button
                        type="button"
                        className="button button--ghost"
                        style={{ padding: "2px 8px", fontSize: "0.72rem" }}
                        onClick={() => setInspectingRecord(record)}
                      >
                        {t("attendanceApprovals.details")}
                      </button>
                      {isPending ? (
                        <Button
                          type="button"
                          variant="primary"
                          disabled={approvingId === record.id || bulkApproving}
                          onClick={() => handleApproveSingle(record.id)}
                          style={{ padding: "3px 10px", fontSize: "0.72rem" }}
                        >
                          {approvingId === record.id ? "…" : t("attendanceApprovals.approve")}
                        </Button>
                      ) : (
                        <span style={{ color: "var(--moss)", fontWeight: 600, fontSize: "0.72rem" }}>
                          {t("attendanceApprovals.approvedCheck")}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Desktop Modern Information Table */
          <div className="table-scroll">
            <table className="table">
              <thead>
                <tr>
                  {approvalTab !== "APPROVED" && (
                    <th scope="col" style={{ width: 36 }}>
                      <input
                        type="checkbox"
                        checked={allPendingSelected}
                        onChange={toggleSelectAll}
                        title={t("attendanceApprovals.selectAllPendingTitle")}
                      />
                    </th>
                  )}
                  <th scope="col">{t("attendance.roster.colPersonRole")}</th>
                  <th scope="col">{t("attendanceApprovals.colReviewTrigger")}</th>
                  <th scope="col">{t("attendanceApprovals.colLocationNotes")}</th>
                  <th scope="col">{t("attendanceApprovals.colFarmStation")}</th>
                  <th scope="col">{t("attendanceApprovals.colShiftStatus")}</th>
                  <th scope="col">{t("attendanceApprovals.colRecordedAtBy")}</th>
                  <th scope="col" style={{ textAlign: "right" }}>
                    {t("attendanceApprovals.action")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => {
                  const isPending = !record.approvedAt;
                  const isGeofenceExceeded =
                    record.locationSource === "GEOFENCE_EXCEEDED";

                  return (
                    <tr
                      key={record.id}
                      style={{
                        background: isPending
                          ? isGeofenceExceeded
                            ? "var(--rust-soft)"
                            : "var(--clay-soft)"
                          : undefined,
                      }}
                    >
                      {/* Checkbox */}
                      {approvalTab !== "APPROVED" && (
                        <td>
                          {isPending ? (
                            <input
                              type="checkbox"
                              checked={selectedIds.has(record.id)}
                              onChange={() => toggleSelect(record.id)}
                            />
                          ) : (
                            <span style={{ color: "var(--moss)", fontWeight: 700 }}>
                              ✓
                            </span>
                          )}
                        </td>
                      )}

                      {/* Person */}
                      <td data-label={t("attendanceApprovals.dataPerson")}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "0.6rem",
                          }}
                        >
                          <AttendanceAvatar
                            photoUrl={record.person.photoUrl}
                            name={record.person.name}
                            type={record.person.type}
                            size={34}
                            onPreview={
                              record.person.photoUrl
                                ? () =>
                                    setSnapshotPreview({
                                      url: record.person.photoUrl!,
                                      name: record.person.name,
                                      title: t("attendance.roster.profilePhotoTitle", { personType: record.person.type === "EMPLOYEE" ? t("attendanceApprovals.employeeWord") : t("attendanceApprovals.workerWord") }),
                                    })
                                : undefined
                            }
                          />
                          <div>
                            <div style={{ fontWeight: 600 }}>
                              {record.person.name}
                            </div>
                            <span
                              className="table__sub numeric"
                              style={{ fontSize: 11 }}
                            >
                              {record.person.type === "EMPLOYEE"
                                ? t("attendance.roster.employeeIcon")
                                : t("attendance.roster.workerIcon")}{" "}
                              · {record.person.code}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Review Reason Badge & Biometrics */}
                      <td data-label={t("attendanceApprovals.dataReviewTrigger")}>
                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 4,
                            alignItems: "flex-start",
                          }}
                        >
                          {renderReasonBadge(record)}
                          {record.verificationMode === "FACE_AI" &&
                            record.snapshotUrl && (
                              <button
                                type="button"
                                className="button button--ghost"
                                style={{
                                  padding: "1px 5px",
                                  fontSize: "0.7rem",
                                  minHeight: "20px",
                                }}
                                onClick={() =>
                                  setSnapshotPreview({
                                    url: record.snapshotUrl!,
                                    name: record.person.name,
                                    score: record.confidenceScore,
                                  })
                                }
                              >
                                {t("attendanceApprovals.viewFacePhoto")}
                              </button>
                            )}
                        </div>
                      </td>

                      {/* Location & Operator Notes */}
                      <td data-label={t("attendanceApprovals.colLocationNotes")} style={{ maxWidth: 260 }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                          {record.notes ? (
                            <div
                              style={{
                                fontSize: "0.78rem",
                                color: isGeofenceExceeded
                                  ? "var(--rust)"
                                  : "var(--ink)",
                                fontWeight: isGeofenceExceeded ? 600 : 500,
                                background: isGeofenceExceeded
                                  ? "var(--rust-soft)"
                                  : "var(--surface-sunk)",
                                padding: "3px 6px",
                                borderRadius: 4,
                                border: `1px solid ${
                                  isGeofenceExceeded ? "var(--rust)" : "var(--line)"
                                }`,
                              }}
                            >
                              {record.notes}
                            </div>
                          ) : null}

                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 6,
                              fontSize: "0.75rem",
                            }}
                          >
                            {record.latitude != null &&
                            record.longitude != null ? (
                              <a
                                href={`https://www.google.com/maps?q=${record.latitude},${record.longitude}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                  color: "var(--focus)",
                                  textDecoration: "none",
                                  fontWeight: 600,
                                }}
                                title={t("attendanceApprovals.openCoordTitle")}
                              >
                                <MapPin size={14} style={{ verticalAlign: "middle", marginRight: 4 }} /> {record.latitude.toFixed(4)},{" "}
                                {record.longitude.toFixed(4)} ↗
                              </a>
                            ) : (
                              <span className="muted">{t("attendanceApprovals.noGpsCoordinates")}</span>
                            )}
                            {record.accuracy && (
                              <span style={{ color: "var(--muted)", fontSize: "0.7rem" }}>
                                {t("attendanceApprovals.coords", { value: Math.round(record.accuracy) })}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Farm & Station */}
                      <td data-label={t("attendanceApprovals.colFarmStation")}>
                        <div style={{ fontSize: "0.82rem", fontWeight: 500 }}>
                          {record.farm.name}
                        </div>
                        <div style={{ fontSize: "0.75rem", color: "var(--muted)" }}>
                          {record.shed?.number
                            ? t("attendance.shedNumber", { number: record.shed.number })
                            : t("attendance.generalStaff")}
                        </div>
                      </td>

                      {/* Shift & Status */}
                      <td data-label={t("attendanceApprovals.colShiftStatus")}>
                        <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                          <StatusTag status={record.status} />
                          <span style={{ fontSize: "0.75rem", color: "var(--ink-soft)" }}>
                            {statusLabel(record.shift)}
                          </span>
                        </div>
                      </td>

                      {/* Submitter & Time */}
                      <td data-label={t("attendanceApprovals.dataRecordedTime")}>
                        <div style={{ fontSize: "0.8rem", fontWeight: 500 }}>
                          {record.createdAt
                            ? new Date(record.createdAt).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "—"}
                        </div>
                        <div style={{ fontSize: "0.72rem", color: "var(--muted)" }}>
                          {record.recordedBy?.name
                            ? t("attendanceApprovals.byName", { name: record.recordedBy.name })
                            : t("attendanceApprovals.system")}
                        </div>
                      </td>

                      {/* Action */}
                      <td data-label={t("attendanceApprovals.action")} style={{ textAlign: "right" }}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "flex-end",
                            gap: "0.4rem",
                          }}
                        >
                          <button
                            type="button"
                            className="button button--ghost"
                            style={{
                              padding: "3px 8px",
                              fontSize: "0.74rem",
                              minHeight: 24,
                            }}
                            onClick={() => setInspectingRecord(record)}
                            title={t("attendanceApprovals.inspectTitle")}
                          >
                            {t("attendanceApprovals.inspect")}
                          </button>

                          {isPending ? (
                            <Button
                              type="button"
                              variant="primary"
                              disabled={
                                approvingId === record.id || bulkApproving
                              }
                              onClick={() => handleApproveSingle(record.id)}
                              style={{
                                padding: "3px 10px",
                                fontSize: "0.74rem",
                                minHeight: 24,
                              }}
                            >
                              {approvingId === record.id
                                ? t("attendance.roster.approving")
                                : t("attendanceApprovals.approve")}
                            </Button>
                          ) : (
                            <div style={{ textAlign: "right" }}>
                              <span
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 3,
                                  color: "var(--moss)",
                                  fontSize: "0.72rem",
                                  fontWeight: 600,
                                }}
                              >
                                {t("attendanceApprovals.approvedCheck")}
                              </span>
                              {record.approvedBy && (
                                <div
                                  style={{
                                    fontSize: "0.68rem",
                                    color: "var(--muted)",
                                  }}
                                >
                                  {t("attendanceApprovals.byName", { name: record.approvedBy.name })}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {/* Snapshot Preview Modal */}
      <SnapshotPreviewModal
        preview={snapshotPreview}
        onClose={() => setSnapshotPreview(null)}
      />

      {/* Deep Inspection & Review Modal */}
      {inspectingRecord && (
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
          onClick={() => setInspectingRecord(null)}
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
                  {t("attendanceApprovals.idLine", { id: inspectingRecord.id, date: formatDate(inspectingRecord.date) })}
                </span>
              </div>
              <button
                type="button"
                className="button button--ghost"
                onClick={() => setInspectingRecord(null)}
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
                photoUrl={inspectingRecord.person.photoUrl}
                name={inspectingRecord.person.name}
                type={inspectingRecord.person.type}
                size={44}
              />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: "0.95rem" }}>
                  {inspectingRecord.person.name}
                </div>
                <div style={{ fontSize: "0.8rem", color: "var(--ink-soft)" }}>
                  {inspectingRecord.person.type === "EMPLOYEE" ? t("attendance.roster.employeeIcon") : t("attendance.roster.workerIcon")} ·{" "}
                  <span className="numeric">{inspectingRecord.person.code}</span>
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: 2 }}>
                  {t("attendanceApprovals.farmLine", { name: inspectingRecord.farm.name, code: inspectingRecord.farm.code, shed: inspectingRecord.shed?.number ? t("attendance.shedNumber", { number: inspectingRecord.shed.number }) : t("attendance.generalStaff") })}
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <StatusTag status={inspectingRecord.status} />
                <div style={{ fontSize: "0.75rem", color: "var(--ink-soft)", marginTop: 4 }}>
                  {statusLabel(inspectingRecord.shift)}
                </div>
              </div>
            </div>

            {/* Audit Trigger Explanation Banner */}
            <div style={{ marginBottom: "1rem" }}>
              {inspectingRecord.locationSource === "GEOFENCE_EXCEEDED" ? (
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
                  {inspectingRecord.notes && (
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
                      {inspectingRecord.notes}
                    </div>
                  )}
                </div>
              ) : inspectingRecord.locationSource === "IP_FALLBACK" ? (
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
                    <strong>{t("attendanceApprovals.ipAddressColon")}</strong> {inspectingRecord.ipAddress || t("attendance.roster.unknown")} ·{" "}
                    <strong>{t("attendanceApprovals.accuracyColon")}</strong> ±{inspectingRecord.accuracy ? Math.round(inspectingRecord.accuracy) + "m" : t("attendanceApprovals.approx")}
                  </div>
                </div>
              ) : inspectingRecord.verificationMode === "FACE_AI" ? (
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
                      {inspectingRecord.confidenceScore ? Math.round(inspectingRecord.confidenceScore) + "%" : t("attendanceApprovals.verified")}
                    </strong>
                    {inspectingRecord.livenessScore != null && (
                      <span>{t("attendanceApprovals.liveness", { value: (inspectingRecord.livenessScore * 100).toFixed(0) })}</span>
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
            {inspectingRecord.snapshotUrl && (
              <div style={{ textAlign: "center", marginBottom: "1rem" }}>
                <span style={{ fontSize: "0.75rem", color: "var(--muted)", display: "block", marginBottom: 4 }}>
                  {t("attendanceApprovals.cameraSnapshot")}
                </span>
                <img
                  src={inspectingRecord.snapshotUrl}
                  alt={t("attendanceApprovals.snapshotAlt", { name: inspectingRecord.person.name })}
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
                {inspectingRecord.latitude != null && inspectingRecord.longitude != null ? (
                  <span className="numeric font-medium">
                    {inspectingRecord.latitude.toFixed(6)}, {inspectingRecord.longitude.toFixed(6)}
                  </span>
                ) : (
                  <span className="muted">{t("common.notRecorded")}</span>
                )}
              </div>
              {inspectingRecord.latitude != null && inspectingRecord.longitude != null && (
                <div style={{ textAlign: "right" }}>
                  <a
                    href={`https://www.google.com/maps?q=${inspectingRecord.latitude},${inspectingRecord.longitude}`}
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
                <span>{inspectingRecord.recordedBy?.name || t("attendanceApprovals.system")}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span className="muted">{t("attendanceApprovals.submissionTime")}</span>
                <span>
                  {inspectingRecord.createdAt
                    ? new Date(inspectingRecord.createdAt).toLocaleString()
                    : "—"}
                </span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span className="muted">{t("attendanceApprovals.approvalStatus")}</span>
                <span>
                  {inspectingRecord.approvedAt ? (
                    <strong style={{ color: "var(--moss)" }}>
                      {t("attendanceApprovals.approvedOn", { date: new Date(inspectingRecord.approvedAt).toLocaleDateString(), name: inspectingRecord.approvedBy?.name || t("attendanceApprovals.manager") })}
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
                to={`/attendance/${inspectingRecord.id}`}
                className="button button--ghost"
                style={{ fontSize: "0.82rem" }}
              >
                {t("attendanceApprovals.fullRecordPage")}
              </Link>

              <div style={{ display: "flex", gap: "0.5rem" }}>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setInspectingRecord(null)}
                >
                  {t("common.close")}
                </Button>
                {!inspectingRecord.approvedAt && (
                  <Button
                    type="button"
                    variant="primary"
                    disabled={approvingId === inspectingRecord.id}
                    onClick={() => handleApproveSingle(inspectingRecord.id)}
                  >
                    {approvingId === inspectingRecord.id ? t("attendance.roster.approving") : t("attendanceApprovals.approveRecord")}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>

    {confirmingBulk ? (
      <ConfirmDialog
        title={t("attendance.confirm.approveAllTitle")}
        description={t("attendance.confirm.approveAllBody", {
          count:
            confirmingBulk === "selected"
              ? selectedIds.size
              : pendingRecords.length,
          date: date || t("common.allDates"),
        })}
        confirmLabel={t("attendance.confirm.approve")}
        busy={bulkApproving}
        onConfirm={() => {
          void approveBulk(confirmingBulk);
        }}
        onClose={() => setConfirmingBulk(null)}
      />
    ) : null}
    </>
  );
}
