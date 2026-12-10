import { useState, useMemo, useCallback } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "../../auth/use-auth.js";
import { ApiError } from "../../api/client.js";
import { friendlyErrorMessage } from "../../lib/friendly-error.js";
import {
  fetchAttendance,
  fetchSheds,
  fetchEmployees,
  fetchWorkers,
  fetchFarms,
  approveAttendance,
  bulkApproveAttendance,
  type AttendanceListResponse,
  type EmployeeListResponse,
  type WorkerListResponse,
} from "../../api/resources.js";
import type { Shift, Shed, Attendance, Farm } from "../../api/types.js";
import { SHIFTS } from "../../api/types.js";
import { PageHeader } from "../../layout/PageHeader.js";
import { SpeakButton } from "../../components/SpeakButton.js";
import { useResource } from "../../hooks/useResource.js";
import { useToast } from "../../components/use-toast.js";
import { statusLabel, todayInputValue } from "../../lib/display.js";
import { Button } from "../../components/ui.js";
import { getCurrentShift } from "../../lib/shift-timing.js";
import { useIsMobile } from "../../hooks/useIsMobile.js";
import {
  useAutoSelectFarm,
  getLastSelectedFarmId,
} from "../../lib/farm-selection.js";
import "./Attendance.css";

// Extracted Subcomponents & Types
import { AttendanceAvatar } from "./AttendanceAvatar.js";
import { SnapshotPreviewModal } from "./SnapshotPreviewModal.js";
import { ConfirmDialog } from "../../components/Dialog.js";
import { AttendanceCommandBar } from "./AttendanceCommandBar.js";
import { AttendanceKpiGrid } from "./AttendanceKpiGrid.js";
import { ShiftPerformanceTable } from "./ShiftPerformanceTable.js";
import { ShedWorkforceCards } from "./ShedWorkforceCards.js";
import { ShiftShedMatrixTable } from "./ShiftShedMatrixTable.js";
import { AttendanceRosterTable } from "./AttendanceRosterTable.js";
import {
  type ShiftSummaryData,
  type ShedSummaryItem,
  type ShiftShedCell,
  type ShiftShedRow,
  type AttendanceMetrics,
  type SnapshotPreviewData,
} from "./attendance-dashboard-types.js";

// Dialogs
import { AttendanceEntryDialog } from "./AttendanceEntryDialog.js";
import { BulkAttendanceDialog } from "./BulkAttendanceDialog.js";
import { ExportAttendanceDialog } from "./ExportAttendanceDialog.js";
import { MarkUnmarkedAbsentDialog } from "./MarkUnmarkedAbsentDialog.js";

// Re-export AttendanceAvatar and types for backward-compatibility with other files
export { AttendanceAvatar };
export type { ShiftSummaryData, ShedSummaryItem, ShiftShedCell, ShiftShedRow };

export function AttendanceDashboardPage(): React.ReactElement {
  const { user, can } = useAuth();
  const { notify } = useToast();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [params, setParams] = useSearchParams();

  // If user is Company Admin or System Admin and has NOT selected a specific farm to inspect,
  // redirect to recently selected farm or the consolidated Attendance Report.
  const isExecutive = Boolean(user?.isSystemAdmin || user?.scope.level === "COMPANY" || user?.role === "Company Admin");
  const targetedFarmId = params.get("farmId");
  if (isExecutive && !targetedFarmId) {
    const lastFarmId = getLastSelectedFarmId();
    if (lastFarmId) {
      return <Navigate to={`/attendance/dashboard?farmId=${encodeURIComponent(lastFarmId)}`} replace />;
    }
    return <Navigate to="/attendance/reports" replace />;
  }

  const setParam = useCallback((key: string, value: string) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) {
        next.set(key, value);
      } else {
        next.delete(key);
      }
      return next;
    }, { replace: true });
  }, [setParams]);

  const date = params.get("date") || todayInputValue();
  const setDate = useCallback((v: string) => setParam("date", v === todayInputValue() ? "" : v), [setParam]);

  const selectedFarmId = params.get("farmId") || "";

  const selectedShedId = params.get("shedId") || "";
  const setSelectedShedId = useCallback((v: string) => setParam("shedId", v), [setParam]);

  const dashboardShift = (params.get("shift") || "") as Shift | "";
  const setDashboardShift = useCallback((v: Shift | "") => setParam("shift", v), [setParam]);

  type TabKey =
    | "ALL"
    | "PRESENT"
    | "ABSENT"
    | "HALF_DAY"
    | "LEAVE"
    | "FACE_AI"
    | "PENDING"
    | "IP_FALLBACK"
    | "GEOFENCE_EXCEEDED";
  const activeTab = (params.get("tab") || "ALL") as TabKey;
  const setActiveTab = useCallback((v: TabKey) => setParam("tab", v === "ALL" ? "" : v), [setParam]);

  const searchQuery = params.get("q") || "";
  const setSearchQuery = useCallback((v: string) => setParam("q", v), [setParam]);

  // Non-URL local state (transient UI concerns)
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [bulkApproving, setBulkApproving] = useState(false);
  const [confirmingBulk, setConfirmingBulk] = useState<
    "all" | "ipFallback" | null
  >(null);
  const [snapshotPreview, setSnapshotPreview] = useState<SnapshotPreviewData | null>(null);

  // Dialog Visibility Triggers
  const [showEntryDialog, setShowEntryDialog] = useState(false);
  const [showBulkDialog, setShowBulkDialog] = useState(false);
  const [showUnmarkedAbsentDialog, setShowUnmarkedAbsentDialog] = useState(false);
  const [showExportDialog, setShowExportDialog] = useState(false);

  const showFarmFilter =
    user?.scope?.level === "GLOBAL" ||
    user?.scope?.level === "COMPANY" ||
    Boolean(user?.isSystemAdmin) ||
    can("farm:view");
  // Supervisor tier = operational staff who record attendance but cannot approve
  // or manage. Decided by permission (the contract), not by role name.
  // Accountant (report:export) is grouped with management, not supervisors.
  const isSupervisor = !can("attendance:approve") && !can("report:export");

  // Fetch Farms
  const farms = useResource<Farm[]>(
    "farms:dashboard-picker",
    () => fetchFarms(),
    { enabled: showFarmFilter }
  );
  const farmList = farms.data ?? [];

  const onSelectFarm = useCallback((id: string) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (id) {
        next.set("farmId", id);
      } else {
        next.delete("farmId");
      }
      next.delete("shedId");
      return next;
    }, { replace: true });
  }, [setParams]);

  const { handleFarmChange } = useAutoSelectFarm(
    selectedFarmId,
    onSelectFarm,
    farmList,
  );

  // Fetch Sheds
  const sheds = useResource<Shed[]>(
    `sheds:dashboard-picker:${selectedFarmId}`,
    (signal) => fetchSheds(selectedFarmId ? { farmId: selectedFarmId } : {}, signal)
  );
  const shedList = sheds.data ?? [];

  // Fetch Total Active Workforce
  const employees = useResource<EmployeeListResponse>(
    `employees:dashboard-count:${selectedFarmId}`,
    (signal) => fetchEmployees({ status: "ACTIVE", limit: 100, ...(selectedFarmId ? { farmId: selectedFarmId } : {}) }, signal)
  );
  const workers = useResource<WorkerListResponse>(
    `workers:dashboard-count:${selectedFarmId}`,
    (signal) => fetchWorkers({ status: "ACTIVE", limit: 100, ...(selectedFarmId ? { farmId: selectedFarmId } : {}) }, signal)
  );

  const totalActiveEmployees = employees.data?.pagination?.total ?? employees.data?.employees?.length ?? 0;
  const totalActiveWorkers = workers.data?.pagination?.total ?? workers.data?.workers?.length ?? 0;
  const totalActiveWorkforce = totalActiveEmployees + totalActiveWorkers;

  // Attendance Query for selected date
  const query = {
    page: 1,
    limit: 1000,
    date,
    ...(selectedFarmId ? { farmId: selectedFarmId } : {}),
    ...(isSupervisor && user?.id ? { recordedById: user.id } : {}),
  };

  const attendanceResource = useResource<AttendanceListResponse>(
    `attendance-dashboard:${JSON.stringify(query)}`,
    (signal) => fetchAttendance(query, signal)
  );

  const records: Attendance[] = attendanceResource.data?.attendance ?? [];

  // Surface the attendance the current user recorded first, in every view
  // (All-shifts, shift-wise, and per-status tabs). When several people mark at
  // the same time, the user's own records sort to the top; everyone else keeps
  // the server's newest-first order.
  const pinnedRecords = useMemo(() => {
    if (!user?.id) return records;
    return [...records].sort((a, b) => {
      const aMine = a.recordedById === user.id;
      const bMine = b.recordedById === user.id;
      if (aMine && !bMine) return -1;
      if (!aMine && bMine) return 1;
      return 0;
    });
  }, [records, user?.id]);

  // Date Navigation Helpers
  const shiftDate = useCallback((offsetDays: number) => {
    const current = new Date(date);
    if (isNaN(current.getTime())) return;
    current.setDate(current.getDate() + offsetDays);
    const yyyy = current.getFullYear();
    const mm = String(current.getMonth() + 1).padStart(2, "0");
    const dd = String(current.getDate()).padStart(2, "0");
    setDate(`${yyyy}-${mm}-${dd}`);
  }, [date, setDate]);

  // Records Scoped to Selected Shift
  const scopedRecords = useMemo(() => {
    if (!dashboardShift) return pinnedRecords;
    return pinnedRecords.filter((r) => r.shift === dashboardShift);
  }, [pinnedRecords, dashboardShift]);

  // Overall KPI Metrics: when viewing All Shifts, take the max of Morning and Afternoon
  // so metrics represent peak shift deployment rather than double-counting staff across both shifts.
  const metrics = useMemo<AttendanceMetrics>(() => {
    const calculateStats = (recs: Attendance[], denominator: number) => {
      let presentEmployees = 0;
      let presentWorkers = 0;
      let halfDayCount = 0;
      let absentCount = 0;
      let leaveCount = 0;
      let faceAiCount = 0;
      let faceAiConfidenceSum = 0;

      for (const r of recs) {
        if (r.status === "PRESENT") {
          if (r.person.type === "EMPLOYEE") presentEmployees++;
          else presentWorkers++;
        } else if (r.status === "HALF_DAY") {
          halfDayCount++;
        } else if (r.status === "ABSENT") {
          absentCount++;
        } else if (r.status === "LEAVE") {
          leaveCount++;
        }

        if (r.verificationMode === "FACE_AI") {
          faceAiCount++;
          if (r.confidenceScore != null) {
            faceAiConfidenceSum += r.confidenceScore;
          }
        }
      }

      const totalPresent = presentEmployees + presentWorkers;
      const totalPresentAndHalf = totalPresent + halfDayCount;
      const attendanceRate = Math.min(100, Math.round((totalPresentAndHalf / denominator) * 100));
      const avgConfidence = faceAiCount > 0 ? Math.round(faceAiConfidenceSum / faceAiCount) : null;

      return {
        presentEmployees,
        presentWorkers,
        totalPresent,
        halfDayCount,
        absentCount,
        leaveCount,
        faceAiCount,
        avgConfidence,
        attendanceRate,
        totalMarked: recs.length,
      };
    };

    // Actionable review & audit counts across all records (always global)
    let pendingApprovalCount = 0;
    let ipFallbackCount = 0;
    let pendingIpFallbackCount = 0;

    for (const r of records) {
      if (r.locationSource === "IP_FALLBACK") {
        ipFallbackCount++;
        if (!r.approvedAt) {
          pendingIpFallbackCount++;
        }
      }

      if (!r.approvedAt) {
        pendingApprovalCount++;
      }
    }

    if (dashboardShift) {
      const stats = calculateStats(scopedRecords, scopedRecords.length || 1);
      return {
        ...stats,
        pendingApprovalCount,
        ipFallbackCount,
        pendingIpFallbackCount,
      };
    }

    // Default "All Shifts" view: take the max across all operational shifts
    // so metrics represent peak shift deployment rather than double-counting staff across shifts.
    const denominator = totalActiveWorkforce > 0 ? totalActiveWorkforce : (records.length || 1);

    const activeShiftStats = SHIFTS.map((s) => {
      const shiftRecs = records.filter((r) => r.shift === s);
      return {
        shift: s,
        recs: shiftRecs,
        stats: calculateStats(shiftRecs, denominator),
      };
    }).filter((item) => item.recs.length > 0);

    if (activeShiftStats.length === 0) {
      const emptyStats = calculateStats([], denominator);
      return {
        ...emptyStats,
        pendingApprovalCount,
        ipFallbackCount,
        pendingIpFallbackCount,
      };
    }

    let peakPresentShift = activeShiftStats[0]!;
    let maxFaceAiShift = activeShiftStats[0]!;

    for (const item of activeShiftStats) {
      const itemDuty = item.stats.totalPresent + item.stats.halfDayCount;
      const peakDuty = peakPresentShift.stats.totalPresent + peakPresentShift.stats.halfDayCount;
      if (itemDuty > peakDuty) {
        peakPresentShift = item;
      }
      if (item.stats.faceAiCount > maxFaceAiShift.stats.faceAiCount) {
        maxFaceAiShift = item;
      }
    }

    // Maximum absent count across all shifts of the day
    const peakAbsentCount = Math.max(...activeShiftStats.map((item) => item.stats.absentCount));

    // Maximum half day and leave counts across shifts
    const peakHalfDayCount = Math.max(...activeShiftStats.map((item) => item.stats.halfDayCount));
    const peakLeaveCount = Math.max(...activeShiftStats.map((item) => item.stats.leaveCount));

    const totalPresent = peakPresentShift.stats.totalPresent;
    const totalPresentAndHalf = totalPresent + peakHalfDayCount;
    const attendanceRate = Math.min(100, Math.round((totalPresentAndHalf / denominator) * 100));

    return {
      presentEmployees: peakPresentShift.stats.presentEmployees,
      presentWorkers: peakPresentShift.stats.presentWorkers,
      totalPresent,
      halfDayCount: peakHalfDayCount,
      absentCount: peakAbsentCount,
      leaveCount: peakLeaveCount,
      faceAiCount: maxFaceAiShift.stats.faceAiCount,
      avgConfidence: maxFaceAiShift.stats.avgConfidence,
      attendanceRate,
      totalMarked: peakPresentShift.recs.length,
      pendingApprovalCount,
      ipFallbackCount,
      pendingIpFallbackCount,
    };
  }, [scopedRecords, dashboardShift, totalActiveWorkforce, records]);

  // Shift Breakdown Data (All shifts)
  const shiftSummaries = useMemo<ShiftSummaryData[]>(() => {
    const map = new Map<Shift, ShiftSummaryData>();
    for (const s of SHIFTS) {
      map.set(s, {
        shift: s,
        label: statusLabel(s),
        total: 0,
        present: 0,
        halfDay: 0,
        absent: 0,
        leave: 0,
      });
    }

    for (const r of records) {
      const summary = map.get(r.shift);
      if (summary) {
        summary.total++;
        if (r.status === "PRESENT") summary.present++;
        else if (r.status === "HALF_DAY") summary.halfDay++;
        else if (r.status === "ABSENT") summary.absent++;
        else if (r.status === "LEAVE") summary.leave++;
      }
    }

    return Array.from(map.values());
  }, [records]);

  // Shift x Shed 2D Cross-Tab Matrix
  const shiftShedMatrix = useMemo<ShiftShedRow[]>(() => {
    const map = new Map<string, ShiftShedRow>();

    const makeEmptyCell = (): ShiftShedCell => ({
      present: 0,
      halfDay: 0,
      absent: 0,
      leave: 0,
      total: 0,
    });

    for (const s of shedList) {
      const isAcRoom = s.number.toLowerCase().includes("ac room");
      map.set(s.id, {
        shedId: s.id,
        shedNumber: s.number,
        capacity: isAcRoom ? undefined : (s.capacity && s.capacity > 0 ? s.capacity : undefined),
        byShift: {
          MORNING_SHIFT: makeEmptyCell(),
          AFTERNOON_SHIFT: makeEmptyCell(),
          NIGHT_SHIFT: makeEmptyCell(),
          OVERTIME: makeEmptyCell(),
        },
        total: makeEmptyCell(),
      });
    }

    map.set("unassigned", {
      shedId: "unassigned",
      shedNumber: "General / Staff",
      capacity: undefined,
      byShift: {
        MORNING_SHIFT: makeEmptyCell(),
        AFTERNOON_SHIFT: makeEmptyCell(),
        NIGHT_SHIFT: makeEmptyCell(),
        OVERTIME: makeEmptyCell(),
      },
      total: makeEmptyCell(),
    });

    for (const r of records) {
      const shedKey = r.shed?.id || "unassigned";
      let row = map.get(shedKey);
      if (!row) {
        row = {
          shedId: shedKey,
          shedNumber: r.shed?.number ?? "Other",
          capacity: r.shed?.capacity,
          byShift: {
            MORNING_SHIFT: makeEmptyCell(),
            AFTERNOON_SHIFT: makeEmptyCell(),
            NIGHT_SHIFT: makeEmptyCell(),
            OVERTIME: makeEmptyCell(),
          },
          total: makeEmptyCell(),
        };
        map.set(shedKey, row);
      }

      const cell = row.byShift[r.shift] || makeEmptyCell();
      row.byShift[r.shift] = cell;

      cell.total++;
      row.total.total++;

      if (r.status === "PRESENT") {
        cell.present++;
        row.total.present++;
      } else if (r.status === "HALF_DAY") {
        cell.halfDay++;
        row.total.halfDay++;
      } else if (r.status === "ABSENT") {
        cell.absent++;
        row.total.absent++;
      } else if (r.status === "LEAVE") {
        cell.leave++;
        row.total.leave++;
      }
    }

    return Array.from(map.values()).filter(
      (s) => s.total.total > 0 || shedList.some((sh) => sh.id === s.shedId)
    );
  }, [records, shedList]);

  // Shed Breakdown (scoped to active shift if filtered)
  const shedSummaries = useMemo<ShedSummaryItem[]>(() => {
    const map = new Map<string, ShedSummaryItem>();

    for (const s of shedList) {
      const isAcRoom = s.number.toLowerCase().includes("ac room");
      map.set(s.id, {
        shedId: s.id,
        shedNumber: s.number,
        capacity: isAcRoom ? undefined : (s.capacity && s.capacity > 0 ? s.capacity : undefined),
        present: 0,
        absent: 0,
        halfDay: 0,
        leave: 0,
        total: 0,
      });
    }

    map.set("unassigned", {
      shedId: "unassigned",
      shedNumber: "General / Staff",
      capacity: undefined,
      present: 0,
      absent: 0,
      halfDay: 0,
      leave: 0,
      total: 0,
    });

    for (const r of records) {
      if (dashboardShift && r.shift !== dashboardShift) continue;

      const shedKey = r.shed?.id || "unassigned";
      let item = map.get(shedKey);
      if (!item) {
        item = {
          shedId: shedKey,
          shedNumber: r.shed?.number ?? "Other",
          capacity: r.shed?.capacity,
          present: 0,
          absent: 0,
          halfDay: 0,
          leave: 0,
          total: 0,
        };
        map.set(shedKey, item);
      }
      item.total++;
      if (r.status === "PRESENT") item.present++;
      else if (r.status === "HALF_DAY") item.halfDay++;
      else if (r.status === "ABSENT") item.absent++;
      else if (r.status === "LEAVE") item.leave++;
    }

    return Array.from(map.values()).filter((s) => s.total > 0 || shedList.some((sh) => sh.id === s.shedId));
  }, [records, shedList, dashboardShift]);

  // Filtered Records for Roster Table
  const filteredRecords = useMemo(() => {
    return pinnedRecords.filter((r) => {
      // Shed Filter
      if (selectedShedId === "unassigned") {
        if (r.shedId) return false;
      } else if (selectedShedId && r.shedId !== selectedShedId) {
        return false;
      }

      // Shift Filter
      if (dashboardShift && r.shift !== dashboardShift) {
        return false;
      }

      // Tab Status Filter:
      // Absent records are hidden in 'All' or other sections, and ONLY displayed when explicitly filtering by 'ABSENT'.
      if (activeTab !== "ABSENT" && r.status === "ABSENT") return false;
      if (activeTab === "PRESENT" && r.status !== "PRESENT") return false;
      if (activeTab === "ABSENT" && r.status !== "ABSENT") return false;
      if (activeTab === "HALF_DAY" && r.status !== "HALF_DAY") return false;
      if (activeTab === "LEAVE" && r.status !== "LEAVE") return false;
      if (activeTab === "FACE_AI" && r.verificationMode !== "FACE_AI") return false;
      if (activeTab === "PENDING" && r.approvedAt != null) return false;
      if (activeTab === "IP_FALLBACK" && r.locationSource !== "IP_FALLBACK") return false;
      if (activeTab === "GEOFENCE_EXCEEDED" && r.locationSource !== "GEOFENCE_EXCEEDED") return false;

      // Text Search
      if (searchQuery.trim() !== "") {
        const q = searchQuery.toLowerCase();
        const matchName = r.person.name.toLowerCase().includes(q);
        const matchCode = r.person.code.toLowerCase().includes(q);
        const matchNotes = r.notes?.toLowerCase().includes(q) ?? false;
        const matchShed = r.shed?.number?.toLowerCase().includes(q) ?? false;
        if (!matchName && !matchCode && !matchNotes && !matchShed) return false;
      }

      return true;
    });
  }, [records, selectedShedId, dashboardShift, activeTab, searchQuery]);

  // Approval Handlers
  const handleApproveSingle = async (recordId: string) => {
    try {
      setApprovingId(recordId);
      await approveAttendance(recordId);
      notify("success", t("attendance.toast.approved"));
      attendanceResource.reload();
    } catch (err: unknown) {
      notify(
        "error",
        err instanceof ApiError ? friendlyErrorMessage(err, t) : t("attendance.toast.approveFailed"),
      );
    } finally {
      setApprovingId(null);
    }
  };

  const handleApproveAllPending = async () => {
    const pending = records.filter((r) => !r.approvedAt);
    if (pending.length === 0) return;
    setConfirmingBulk("all");
  };

  const approveBulk = async (mode: "all" | "ipFallback") => {
    if (mode === "all") {
      const pending = records.filter((r) => !r.approvedAt);
      if (pending.length === 0) return;
      setConfirmingBulk(null);
      setBulkApproving(true);
      try {
        const res = await bulkApproveAttendance(pending.map((r) => r.id));
        notify("success", t("attendance.toast.approveAllSuccess", { count: res.approvedCount }));
        attendanceResource.reload();
      } catch (err: unknown) {
        notify(
          "error",
          err instanceof ApiError ? friendlyErrorMessage(err, t) : t("attendance.toast.approveAllFailed"),
        );
      } finally {
        setBulkApproving(false);
      }
      return;
    }

    const ipPending = records.filter((r) => r.locationSource === "IP_FALLBACK" && !r.approvedAt);
    if (ipPending.length === 0) return;
    setConfirmingBulk(null);
    setBulkApproving(true);
    try {
      const res = await bulkApproveAttendance(ipPending.map((r) => r.id));
      notify("success", t("attendance.toast.approveIpSuccess", { count: res.approvedCount }));
      attendanceResource.reload();
    } catch (err: unknown) {
      notify(
        "error",
        err instanceof ApiError ? friendlyErrorMessage(err, t) : t("attendance.toast.approveIpFailed"),
      );
    } finally {
      setBulkApproving(false);
    }
  };

  const resetAllFilters = useCallback(() => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("tab");
      next.delete("shedId");
      next.delete("shift");
      next.delete("q");
      return next;
    }, { replace: true });
  }, [setParams]);

  const isMobile = useIsMobile();

  return (
    <div className="stack" style={{ gap: isMobile ? "0.85rem" : "1.75rem" }}>
      {/* Header & Primary Controls */}
      {isMobile ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div>
              <h1 style={{ fontSize: "1.2rem", fontWeight: 700, margin: 0, color: "var(--ink)" }}>
                {t("attendanceDashboard.commandTitle")}{" "}
                <SpeakButton labelKey="attendance.liveTitle" />
              </h1>
              <p className="muted" style={{ fontSize: "0.75rem", margin: 0 }}>{t("attendanceDashboard.commandSubtitle")}</p>
            </div>
          </div>
          {/* Quick Actions Horizontal Strip */}
          <div
            style={{
              display: "flex",
              gap: "0.35rem",
              overflowX: "auto",
              scrollbarWidth: "none",
              WebkitOverflowScrolling: "touch",
              paddingBottom: "2px",
            }}
          >
            <button
              type="button"
              className="button button--primary"
              onClick={() => navigate("/attendance/face")}
              style={{
                padding: "0.25rem 0.55rem",
                fontSize: "0.75rem",
                minHeight: "28px",
                flex: "0 0 auto",
                backgroundColor: "var(--moss)",
                borderColor: "var(--moss)",
                color: "#ffffff",
                whiteSpace: "nowrap",
              }}
            >
              {t("attendanceDashboard.faceCheck")}
            </button>
            {can("attendance:create") && (
              <>
                <button
                  type="button"
                  className="button button--secondary"
                  onClick={() => setShowBulkDialog(true)}
                  style={{ padding: "0.25rem 0.55rem", fontSize: "0.75rem", minHeight: "28px", flex: "0 0 auto", whiteSpace: "nowrap" }}
                >
                  {t("attendanceDashboard.bulk")}
                </button>
                <button
                  type="button"
                  className="button button--secondary"
                  onClick={() => setShowUnmarkedAbsentDialog(true)}
                  style={{ padding: "0.25rem 0.55rem", fontSize: "0.75rem", minHeight: "28px", flex: "0 0 auto", color: "var(--rust, #b91c1c)", whiteSpace: "nowrap" }}
                >
                  {t("attendanceDashboard.markAbsent")}
                </button>
                <button
                  type="button"
                  className="button button--secondary"
                  onClick={() => setShowEntryDialog(true)}
                  style={{ padding: "0.25rem 0.55rem", fontSize: "0.75rem", minHeight: "28px", flex: "0 0 auto", whiteSpace: "nowrap" }}
                >
                  {t("attendanceDashboard.single")}
                </button>
              </>
            )}
            {can("report:export") && (
              <button
                type="button"
                className="button button--secondary"
                onClick={() => setShowExportDialog(true)}
                style={{ padding: "0.25rem 0.55rem", fontSize: "0.75rem", minHeight: "28px", flex: "0 0 auto", whiteSpace: "nowrap" }}
              >
                {t("attendanceDashboard.export")}
              </button>
            )}
            <Link
              to="/attendance"
              className="button button--ghost"
              style={{ padding: "0.25rem 0.55rem", fontSize: "0.75rem", minHeight: "28px", flex: "0 0 auto", whiteSpace: "nowrap" }}
            >
              {t("attendanceDashboard.fullLog")}
            </Link>
            {can("attendance:approve") && (
              <Link
                to="/attendance/approvals"
                className="button button--ghost"
                style={{ padding: "0.25rem 0.55rem", fontSize: "0.75rem", minHeight: "28px", flex: "0 0 auto", whiteSpace: "nowrap", color: "#d97706", fontWeight: 600 }}
              >
                {t("attendanceDashboard.approvals")}
              </Link>
            )}
          </div>
        </div>
      ) : (
        <PageHeader
          eyebrow="Operations"
          title={
            <span className="page-header__title-inline">
              {t("attendance.liveTitle")} <SpeakButton labelKey="attendance.liveTitle" />
            </span>
          }
          actions={
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
              <Button
                variant="primary"
                onClick={() => navigate("/attendance/face")}
                style={{ backgroundColor: "var(--moss)", borderColor: "var(--moss)", color: "#ffffff" }}
              >
                {t("attendanceDashboard.faceCheckScanner")}
              </Button>
              {can("attendance:create") && (
                <>
                  <Button variant="secondary" onClick={() => setShowBulkDialog(true)}>
                    {t("attendanceDashboard.bulkMark")}
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => setShowUnmarkedAbsentDialog(true)}
                    style={{ color: "var(--rust, #b91c1c)" }}
                    title="Mark all unmarked personnel as absent for this shift"
                  >
                    {t("attendanceDashboard.markUnmarkedAbsent")}
                  </Button>
                  <Button variant="secondary" onClick={() => setShowEntryDialog(true)}>
                    {t("attendanceDashboard.markSingle")}
                  </Button>
                </>
              )}
              {can("report:export") && (
                <Button variant="secondary" onClick={() => setShowExportDialog(true)}>
                  {t("attendanceDashboard.exportExcel")}
                </Button>
              )}
              <Link to="/attendance" className="button button--ghost" title="Detailed Roster Search">
                {t("attendanceDashboard.fullLog")}
              </Link>
              {can("attendance:approve") && (
                <Link to="/attendance/approvals" className="button button--ghost" style={{ color: "#d97706", fontWeight: 600 }} title="Review pending approvals">
                  {t("attendanceDashboard.approvals")}
                </Link>
              )}
            </div>
          }
        />
      )}

      {/* Date Navigation, Shift Control & Command Bar */}
      <AttendanceCommandBar
        date={date}
        onDateChange={setDate}
        onShiftDate={shiftDate}
        dashboardShift={dashboardShift}
        onShiftChange={setDashboardShift}
        totalRecordsCount={records.length}
        shiftSummaries={shiftSummaries}
        showFarmFilter={showFarmFilter}
        farmList={farmList}
        selectedFarmId={selectedFarmId}
        onFarmChange={(id) => handleFarmChange(id)}
        onRefresh={() => attendanceResource.reload()}
        isMobile={isMobile}
      />

      {/* KPI Overview Cards Grid */}
      <AttendanceKpiGrid
        metrics={metrics}
        dashboardShift={dashboardShift}
        scopedRecordsCount={scopedRecords.length}
        totalActiveWorkforce={totalActiveWorkforce}
        canApprove={can("attendance:approve")}
        bulkApproving={bulkApproving}
        onApproveAllPending={handleApproveAllPending}
        onApproveIpFallbackPending={() => setConfirmingBulk("ipFallback")}
        onResetShift={() => setDashboardShift("")}
        isMobile={isMobile}
        simplified={isSupervisor}
      />

      {/* Shift Overview Table & Station Breakdown */}
      <div style={{ display: isMobile ? "flex" : "grid", flexDirection: isMobile ? "column" : undefined, gridTemplateColumns: isMobile ? undefined : "repeat(auto-fit, minmax(360px, 1fr))", gap: isMobile ? "0.75rem" : "1.5rem" }}>
        {!isSupervisor && (
          <ShiftPerformanceTable
            shiftSummaries={shiftSummaries}
            dashboardShift={dashboardShift}
            onShiftSelect={setDashboardShift}
            isMobile={isMobile}
          />
        )}

        <ShedWorkforceCards
          shedSummaries={shedSummaries}
          selectedShedId={selectedShedId}
          onShedSelect={setSelectedShedId}
          dashboardShift={dashboardShift}
          isMobile={isMobile}
        />
      </div>

      {/* 2D Cross-Tab Matrix: Shift × Shed Stats Matrix Table (executive/management only) */}
      {!isSupervisor && (
        <ShiftShedMatrixTable
          shiftShedMatrix={shiftShedMatrix}
          shiftSummaries={shiftSummaries}
          selectedShedId={selectedShedId}
          dashboardShift={dashboardShift}
          onSelectCell={(shedId, shift) => {
            setSelectedShedId(shedId);
            setDashboardShift(shift);
          }}
          onSelectShed={(shedId) => setSelectedShedId(selectedShedId === shedId ? "" : shedId)}
          onSelectShift={(shift) => setDashboardShift(dashboardShift === shift ? "" : shift)}
          onResetFilters={() => {
            setSelectedShedId("");
            setDashboardShift("");
          }}
          metrics={metrics}
          isMobile={isMobile}
        />
      )}

      {/* Smart Roster Table & Inspection Area */}
      <AttendanceRosterTable
        records={filteredRecords}
        allRecords={records}
        shedList={shedList}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectedShedId={selectedShedId}
        onShedChange={setSelectedShedId}
        dashboardShift={dashboardShift}
        onShiftChange={setDashboardShift}
        onResetAllFilters={resetAllFilters}
        loading={attendanceResource.loading}
        date={date}
        canApprove={can("attendance:approve")}
        approvingId={approvingId}
        onApproveSingle={handleApproveSingle}
        onSnapshotPreview={setSnapshotPreview}
        isMobile={isMobile}
      />

      {/* Snapshot Preview Modal */}
      <SnapshotPreviewModal
        preview={snapshotPreview}
        onClose={() => setSnapshotPreview(null)}
      />

      {/* Entry Dialogs */}
      {showEntryDialog && (
        <AttendanceEntryDialog
          defaultDate={date}
          defaultFarmId={selectedFarmId || null}
          onClose={() => setShowEntryDialog(false)}
          onSaved={() => {
            setShowEntryDialog(false);
            notify("success", t("attendance.toast.recorded"));
            attendanceResource.reload();
          }}
        />
      )}

      {showBulkDialog && (
        <BulkAttendanceDialog
          defaultDate={date}
          defaultFarmId={selectedFarmId || null}
          onClose={() => setShowBulkDialog(false)}
          onSaved={() => {
            setShowBulkDialog(false);
            notify("success", t("attendance.toast.bulkRecorded"));
            attendanceResource.reload();
          }}
        />
      )}

      {showUnmarkedAbsentDialog && (
        <MarkUnmarkedAbsentDialog
          defaultDate={date}
          defaultFarmId={selectedFarmId || null}
          defaultShift={dashboardShift || getCurrentShift()}
          onClose={() => setShowUnmarkedAbsentDialog(false)}
          onSaved={() => {
            setShowUnmarkedAbsentDialog(false);
            attendanceResource.reload();
          }}
        />
      )}

      {showExportDialog && (
        <ExportAttendanceDialog
          onClose={() => setShowExportDialog(false)}
        />
      )}

      {confirmingBulk ? (
        <ConfirmDialog
          title={
            confirmingBulk === "all"
              ? t("attendance.confirm.approveAllTitle")
              : t("attendance.confirm.approveIpTitle")
          }
          description={
            confirmingBulk === "all"
              ? t("attendance.confirm.approveAllBody", {
                  count: records.filter((r) => !r.approvedAt).length,
                  date: date || t("common.allDates"),
                })
              : t("attendance.confirm.approveIpBody", {
                  count:
                    records.filter(
                      (r) =>
                        r.locationSource === "IP_FALLBACK" && !r.approvedAt,
                    ).length,
                })
          }
          confirmLabel={t("attendance.confirm.approve")}
          busy={bulkApproving}
          onConfirm={() => {
            void approveBulk(confirmingBulk);
          }}
          onClose={() => setConfirmingBulk(null)}
        />
      ) : null}
    </div>
  );
}
