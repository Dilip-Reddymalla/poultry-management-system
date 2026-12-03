import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";

import {
  fetchAttendance,
  fetchFarms,
  fetchSheds,
  type AttendanceListResponse,
} from "../../api/resources.js";
import type {
  AttendanceStatus,
  Farm,
  Shed,
  Shift,
} from "../../api/types.js";
import { ATTENDANCE_STATUSES, SHIFTS } from "../../api/types.js";
import { useAuth } from "../../auth/use-auth.js";
import { CameraIcon, MoreIcon } from "../../components/icons.js";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import {
  Button,
  EmptyState,
  ErrorState,
  Pagination,
  Panel,
  StatusTag,
  TableSkeleton,
} from "../../components/ui.js";
import "./Attendance.css";
import { useToast } from "../../components/use-toast.js";
import { useResource } from "../../hooks/useResource.js";
import { PageHeader } from "../../layout/PageHeader.js";
import { SpeakButton } from "../../components/SpeakButton.js";
import { formatDate, statusLabel, todayInputValue } from "../../lib/display.js";
import { useAutoSelectFarm } from "../../lib/farm-selection.js";
import {
  getLastSelectedShedFarmId,
  getLastSelectedShedId,
} from "../../lib/shed-selection.js";
import { SHIFT_ICONS } from "../../lib/shift-timing.js";
import { AttendanceEntryDialog } from "./AttendanceEntryDialog.js";
import { BulkAttendanceDialog } from "./BulkAttendanceDialog.js";
import { ExportAttendanceDialog } from "./ExportAttendanceDialog.js";
import { MarkUnmarkedAbsentDialog } from "./MarkUnmarkedAbsentDialog.js";
import { useTranslation } from "react-i18next";
import { AttendanceAvatar } from "./AttendanceDashboardPage.js";

const PAGE_SIZE = 50;

const WEEKDAY_SHORT = ["S", "M", "T", "W", "T", "F", "S"];

function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function startOfWeek(d: Date): Date {
  const c = new Date(d);
  c.setDate(c.getDate() - ((c.getDay() + 6) % 7));
  return c;
}

export function AttendancePage({
  employeeId: propEmployeeId,
  workerId: propWorkerId,
}: {
  employeeId?: string;
  workerId?: string;
} = {}): React.ReactElement {
  const { t } = useTranslation();
  const { can, user } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  // If executive visits the global attendance roster (not a worker/employee subtab), redirect to Attendance Report
  const isTargetedPersonView = Boolean(propEmployeeId || propWorkerId);
  const isExecutive = Boolean(user?.isSystemAdmin || user?.scope.level === "COMPANY" || user?.role === "Company Admin");

  const [params, setParams] = useSearchParams();

  const updateFilters = useCallback(
    (updates: Record<string, string | number | undefined>) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(updates)) {
            if (value !== undefined && value !== null && value !== "") {
              next.set(key, String(value));
            } else {
              next.delete(key);
            }
          }
          next.delete("page");
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  const employeeId = propEmployeeId ?? params.get("employeeId") ?? "";
  const workerId = propWorkerId ?? params.get("workerId") ?? "";
  // A person link opens a history view: their records across every date, rather
  // than one day's roster.
  const personMode = employeeId !== "" || workerId !== "";

  const showFarm =
    user?.scope.level === "COMPANY" || user?.scope.level === "GLOBAL";

  // URL-synced filter state
  const date = params.get("date") || todayInputValue();
  const farmId = params.get("farmId") || "";
  const shift = (params.get("shift") || "") as Shift | "";
  const status = (params.get("status") || "") as AttendanceStatus | "";
  const search = params.get("q") || "";
  const page = Number(params.get("page")) || 1;

  // Shed filter. If the user hasn't explicitly chosen one, fall back to the
  // shed they last used while marking attendance (if it still belongs to this
  // farm) so the roster opens on their usual shed.
  const explicitShedId = params.get("shedId") || "";
  const sheds = useResource<Shed[]>(
    `attendance-sheds:${farmId}`,
    (signal) => fetchSheds(farmId ? { farmId } : {}, signal),
    { enabled: !personMode },
  );
  const shedOptions = sheds.data ?? [];
  const storedShed = getLastSelectedShedId();
  const storedShedFarm = getLastSelectedShedFarmId();
  // The effective farm for the stored-shed match: explicit URL farm, or the
  // user's implicit farm when farm-scoped (no farm picker shown).
  const effectiveFarmId = farmId || user?.scope?.farmId || "";
  const storedShedValid =
    storedShed !== "" &&
    storedShedFarm === effectiveFarmId &&
    shedOptions.some((s) => s.id === storedShed);
  const shedId = explicitShedId || (storedShedValid ? storedShed : "");
  const usingStoredShed = shedId !== "" && explicitShedId === "";
  const setPage = useCallback(
    (v: number) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (v > 1) {
            next.set("page", String(v));
          } else {
            next.delete("page");
          }
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  // Transient UI state
  const [creating, setCreating] = useState(false);
  const [bulkCreating, setBulkCreating] = useState(false);
  const [markingUnmarkedAbsent, setMarkingUnmarkedAbsent] = useState(false);
  const [exporting, setExporting] = useState(false);

  // "More" actions menu: the one obvious action (Record) sits front and centre;
  // the rest live behind this trigger so the screen offers a single clear call
  // to action instead of a row of competing buttons.
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!moreOpen) return;

    // Move focus into the menu when it opens.
    const firstItem = moreRef.current?.querySelector<HTMLElement>(
      '[role="menuitem"]',
    );
    firstItem?.focus();

    function handlePointerDown(event: MouseEvent | TouchEvent) {
      const target = event.target as Node;
      if (moreRef.current && !moreRef.current.contains(target)) {
        setMoreOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMoreOpen(false);
        return;
      }
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;

      const items = Array.from(
        moreRef.current?.querySelectorAll<HTMLElement>(
          '[role="menuitem"]',
        ) ?? [],
      );
      if (items.length === 0) return;
      event.preventDefault();
      const currentIndex = items.indexOf(document.activeElement as HTMLElement);
      const nextIndex =
        event.key === "ArrowDown"
          ? (currentIndex + 1) % items.length
          : (currentIndex - 1 + items.length) % items.length;
      items[nextIndex]?.focus();
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [moreOpen]);

  // Opening a different person's history resets paging. Adjusting state during
  // render (the sanctioned pattern) rather than in an effect avoids a wasted
  // first fetch on the stale page.
  const personKey = `${employeeId}:${workerId}`;
  const [prevPersonKey, setPrevPersonKey] = useState(personKey);

  if (personKey !== prevPersonKey) {
    setPrevPersonKey(personKey);
    setPage(1);
  }

  const farms = useResource<Farm[]>("farms:picker", () => fetchFarms(), {
    enabled: showFarm && !personMode,
  });

  const onSelectFarm = useCallback(
    (id: string) => {
      updateFilters({ farmId: id });
    },
    [updateFilters],
  );

  const { handleFarmChange } = useAutoSelectFarm(
    farmId,
    onSelectFarm,
    farms.data,
  );

  const isSupervisor = user?.role === "SUPERVISOR";

  const query = personMode
    ? {
        page,
        limit: PAGE_SIZE,
        ...(employeeId ? { employeeId } : {}),
        ...(workerId ? { workerId } : {}),
        ...(status !== "" ? { status } : {}),
        ...(shift !== "" ? { shift } : {}),
      }
    : { 
        page, 
        limit: PAGE_SIZE, 
        date, 
        farmId, 
        ...(shedId !== "" ? { shedId } : {}),
        ...(status !== "" ? { status } : {}), 
        ...(shift !== "" ? { shift } : {}),
        ...(search !== "" ? { search } : {}),
        ...(isSupervisor ? { recordedById: user.id } : {})
      };

  const key = JSON.stringify(query);

  const attendance = useResource<AttendanceListResponse>(
    `attendance:${key}`,
    (signal) => fetchAttendance(query, signal),
  );

  const rawRows = attendance.data?.attendance ?? [];

  // Auto-detect the attendance the current user recorded and surface it first.
  const rows = useMemo(() => {
    if (!user?.id) return rawRows;
    return [...rawRows].sort((a, b) => {
      const aMine = a.recordedById === user.id;
      const bMine = b.recordedById === user.id;
      if (aMine && !bMine) return -1;
      if (!aMine && bMine) return 1;
      return 0;
    });
  }, [rawRows, user?.id]);

  function handleSaved(): void {
    setCreating(false);
    notify("success", t("attendance.recorded"));
    attendance.reload();
  }

  if (isExecutive && !isTargetedPersonView) {
    return <Navigate to="/attendance/reports" replace />;
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow={t("attendance.pageEyebrow")}
        title={
          <span className="page-header__title-inline">
            {t("attendance.pageTitle")} <SpeakButton labelKey="attendance.pageTitle" />
          </span>
        }
        actions={
          can("attendance:create") || can("report:export") ? (
            <div className="attendance-actions">
              {/* The one obvious thing to do here: face attendance — the main method. */}
              {can("attendance:create") ? (
                <Button
                  variant="primary"
                  className="attendance-actions__primary"
                  onClick={() => {
                    navigate("/attendance/face");
                  }}
                >
                  <CameraIcon className="button__icon" />
                  <span className="button__label">{t("attendance.faceAttendance")}</span>
                </Button>
              ) : null}

              {/* Everything else is secondary and lives behind "More". */}
              {can("attendance:create") || can("report:export") ? (
                <div className="attendance-actions__more" ref={moreRef}>
                  <Button
                    variant="secondary"
                    aria-haspopup="menu"
                    aria-expanded={moreOpen}
                    onClick={() => {
                      setMoreOpen((open) => !open);
                    }}
                  >
                    <MoreIcon className="button__icon" />
                    <span className="button__label">{t("common.more")}</span>
                  </Button>

                  {moreOpen ? (
                    <div className="attendance-actions__menu" role="menu">
                      {can("attendance:create") ? (
                        <>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setMoreOpen(false);
                              setCreating(true);
                            }}
                          >
                            {t("attendance.recordAttendance")}
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setMoreOpen(false);
                              setBulkCreating(true);
                            }}
                          >
                            {t("attendance.bulkMark")}
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            className="attendance-actions__danger"
                            onClick={() => {
                              setMoreOpen(false);
                              setMarkingUnmarkedAbsent(true);
                            }}
                          >
                            <AlertTriangle size={15} style={{ verticalAlign: "middle", marginRight: 4 }} /> {t("attendance.markUnmarkedAbsent")}
                          </button>
                        </>
                      ) : null}
                      {can("report:export") ? (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMoreOpen(false);
                            setExporting(true);
                          }}
                        >
                          {t("common.exportExcel")}
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : undefined
        }
      />

      {personMode ? (
        <div className="notice">
          <span>{t("attendance.personHistory")} <SpeakButton labelKey="attendance.personHistory" /></span>
          <Link className="notice__link" to="/attendance">
            {t("attendance.backToRoster")}
          </Link>
        </div>
      ) : null}

      <Panel bleed>
        <div className="filters">
          {!personMode ? (
            <div className="date-strip" role="group" aria-label={t("attendance.date")}>
              <button
                type="button"
                className="button button--secondary button--sm"
                aria-label="Previous week"
                title="Previous week"
                onClick={() => {
                  const base = date ? new Date(`${date}T00:00:00`) : new Date();
                  base.setDate(base.getDate() - 7);
                  const val = toISODate(base);
                  updateFilters({ date: val === todayInputValue() ? "" : val });
                }}
              >
                ◀
              </button>
              {Array.from({ length: 7 }, (_, i) => {
                const base = date ? new Date(`${date}T00:00:00`) : new Date();
                const day = new Date(startOfWeek(base));
                day.setDate(day.getDate() + i);
                const iso = toISODate(day);
                const active = date === iso || (date === "" && iso === todayInputValue());
                return (
                  <button
                    key={iso}
                    type="button"
                    className={`date-strip__day ${active ? "date-strip__day--active" : ""}`}
                    aria-pressed={active}
                    aria-label={iso}
                    title={iso}
                    onClick={() => updateFilters({ date: iso === todayInputValue() ? "" : iso })}
                  >
                    <span className="date-strip__weekday">{WEEKDAY_SHORT[day.getDay()]}</span>
                    <span className="date-strip__num">{day.getDate()}</span>
                  </button>
                );
              })}
              <button
                type="button"
                className="button button--secondary button--sm"
                aria-label="Next week"
                title="Next week"
                disabled={date !== "" && date >= todayInputValue()}
                onClick={() => {
                  const base = date ? new Date(`${date}T00:00:00`) : new Date();
                  base.setDate(base.getDate() + 7);
                  const val = toISODate(base);
                  updateFilters({ date: val === todayInputValue() ? "" : val });
                }}
              >
                ▶
              </button>
            </div>
          ) : null}

          {showFarm && !personMode ? (
              <label className="filters__field">
                <span className="visually-hidden">{t("common.farm")}</span>
                <select
                  className="input select"
                  value={farmId}
                  onChange={(event) => {
                    handleFarmChange(event.target.value);
                  }}
                >
                  <option value="">{t("common.allFarms")}</option>
                  {(farms.data ?? []).map((farm) => (
                    <option key={farm.id} value={farm.id}>
                      {farm.code} — {farm.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            {!personMode && shedOptions.length > 0 ? (
              <label className="filters__field" title="Filter by shed">
                <span className="visually-hidden">{t("attendancePage.shed")}</span>
                <select
                  className="input select"
                  value={shedId}
                  onChange={(event) => {
                    updateFilters({ shedId: event.target.value });
                  }}
                >
                  <option value="">{t("attendancePage.allSheds")}</option>
                  {shedOptions
                    .filter((s) => s.status !== "INACTIVE")
                    .map((shed) => (
                      <option key={shed.id} value={shed.id}>
                        {shed.number.toLowerCase().includes("ac room")
                          ? t("attendance.acRoom")
                          : shed.number.toLowerCase().startsWith("shed")
                          ? shed.number.replace("-", " ")
                          : t("attendance.shedNumber", { number: shed.number })}
                      </option>
                    ))}
                </select>
                {usingStoredShed ? (
                  <span className="tag" style={{ marginLeft: "0.4rem", background: "var(--moss-soft)", color: "var(--moss)", fontSize: "0.72rem", whiteSpace: "nowrap" }}>
                    {t("attendancePage.fromYourMarking")}
                  </span>
                ) : null}
              </label>
            ) : null}

            <div className="segmented" role="group" aria-label={t("attendance.shift.label")}>
              <button
                type="button"
                className={shift === "" ? "segmented__item segmented__item--active" : "segmented__item"}
                aria-pressed={shift === ""}
                title={t("attendance.allShifts")}
                onClick={() => updateFilters({ shift: "" })}
              >
                {t("common.all", { defaultValue: "All" })}
              </button>
              {SHIFTS.map((value) => (
                <button
                  key={value}
                  type="button"
                  className={shift === value ? "segmented__item segmented__item--active" : "segmented__item"}
                  aria-pressed={shift === value}
                  aria-label={statusLabel(value)}
                  title={statusLabel(value)}
                  onClick={() => updateFilters({ shift: value })}
                >
                  {SHIFT_ICONS[value]}
                </button>
              ))}
            </div>

            <div className="segmented" role="group" aria-label={t("common.status")}>
              <button
                type="button"
                className={status === "" ? "segmented__item segmented__item--active" : "segmented__item"}
                aria-pressed={status === ""}
                title={t("common.allStatuses")}
                onClick={() => updateFilters({ status: "" })}
              >
                {t("common.all", { defaultValue: "All" })}
              </button>
              {ATTENDANCE_STATUSES.map((value) => {
                const statusDot: Record<AttendanceStatus, React.ReactNode> = {
                  PRESENT: <span style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: "#22c55e" }} />,
                  ABSENT: <span style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: "#ef4444" }} />,
                  HALF_DAY: <span style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: "#f59e0b" }} />,
                  LEAVE: <span style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: "#cbd5e1" }} />,
                };
                return (
                  <button
                    key={value}
                    type="button"
                    className={status === value ? "segmented__item segmented__item--active" : "segmented__item"}
                    aria-pressed={status === value}
                    aria-label={statusLabel(value)}
                    title={statusLabel(value)}
                    onClick={() => updateFilters({ status: value })}
                  >
                    {statusDot[value]}
                  </button>
                );
              })}
            </div>
            <label className="filters__field">
              <span className="visually-hidden">{t("common.search")}</span>
              <input
                type="text"
                className="input"
                placeholder={`${t("common.search")}...`}
                value={search}
                onChange={(event) => {
                  updateFilters({ q: event.target.value });
                }}
              />
            </label>
          </div>

        {attendance.loading ? (
          <div className="panel__pad">
            <TableSkeleton columns={5} />
          </div>
        ) : attendance.error ? (
          <div className="panel__pad">
            <ErrorState error={attendance.error} onRetry={attendance.reload} />
          </div>
        ) : rows.length === 0 ? (
          <div className="panel__pad">
            <EmptyState
              title={
                personMode
                  ? t("attendance.noRecordsYet.title")
                  : status
                    ? t("attendance.noOneWithStatus.title")
                    : t("attendance.nothingForDay.title")
              }
              description={
                personMode
                  ? t("attendance.noRecordsYet.description")
                  : status
                    ? t("attendance.noOneWithStatus.description")
                    : t("attendance.nothingForDay.description")
              }
              {...(can("attendance:create") && !personMode
                ? {
                    action: (
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setCreating(true);
                        }}
                      >
                        {t("attendance.recordAttendance")}
                      </Button>
                    ),
                  }
                : {})}
            />
          </div>
        ) : (
          <>
            {/* Mobile photo roster: face circles with colour-coded status rings */}
            <div className="photo-roster">
              {rows.map((record) => {
                const ringTone =
                  record.status === "PRESENT"
                    ? "running"
                    : record.status === "ABSENT"
                      ? "attention"
                      : record.status === "HALF_DAY"
                        ? "busy"
                        : "idle";
                return (
                  <Link
                    key={record.id}
                    to={`/attendance/${record.id}`}
                    className="photo-roster__item"
                  >
                    <span className={`photo-roster__ring photo-roster__ring--${ringTone}`}>
                      <AttendanceAvatar
                        photoUrl={record.person.photoUrl}
                        name={record.person.name}
                        type={record.person.type}
                        size={46}
                      />
                    </span>
                    <div className="photo-roster__info">
                      <div className="photo-roster__name">
                        {record.person.name}
                        {user?.id && record.recordedById === user.id ? (
                          <span className="tag" style={{ marginLeft: "0.35rem", background: "var(--moss-soft)", color: "var(--moss)", fontSize: "0.65rem", padding: "0 4px" }}>
                            {t("attendancePage.my")}
                          </span>
                        ) : null}
                      </div>
                      <div className="photo-roster__meta">
                        <span>{SHIFT_ICONS[record.shift]}</span>
                        {record.shed?.number ? (
                          <span>· {t("attendance.shedNumber", { number: record.shed.number })}</span>
                        ) : null}
                        {record.approvedAt ? <span>· <CheckCircle2 size={14} style={{ verticalAlign: "middle" }} /></span> : null}
                      </div>
                    </div>
                    <StatusTag status={record.status} />
                  </Link>
                );
              })}
            </div>

            <div className="table-scroll attendance-roster-table">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">{t("attendance.date")} <SpeakButton labelKey="attendance.date" /></th>
                    <th scope="col">{t("attendance.person")} <SpeakButton labelKey="attendance.person" /></th>
                    {showFarm ? <th scope="col">{t("common.farm")} <SpeakButton labelKey="common.farm" /></th> : null}
                    <th scope="col">{t("attendance.shed")} <SpeakButton labelKey="attendance.shed" /></th>
                    <th scope="col">{t("attendance.shift.label")} <SpeakButton labelKey="attendance.shift.label" /></th>
                    <th scope="col">{t("common.status")} <SpeakButton labelKey="common.status" /></th>
                    <th scope="col">{t("attendance.approval")} <SpeakButton labelKey="attendance.approval" /></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((record) => (
                    <tr key={record.id}>
                      {/* data-label feeds the row-as-card layout on phones. */}
                      <td className="numeric" data-label={t("attendance.date")}>
                        <Link
                          className="table__link"
                          to={`/attendance/${record.id}`}
                        >
                          {formatDate(record.date)}
                        </Link>
                      </td>
                      <td data-label={t("attendance.person")}>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                          <AttendanceAvatar
                            photoUrl={record.person.photoUrl}
                            name={record.person.name}
                            type={record.person.type}
                            size={32}
                          />
                          <div>
                            <div>
                              {record.person.name}
                              {user?.id && record.recordedById === user.id ? (
                                <span className="tag" style={{ marginLeft: "0.35rem", background: "var(--moss-soft)", color: "var(--moss)", fontSize: "0.62rem", padding: "0 4px" }}>
                                  {t("attendancePage.my")}
                                </span>
                              ) : null}
                            </div>
                            <span className="table__sub numeric">
                              {record.person.type === "EMPLOYEE"
                                ? <>{t("attendance.employee")} <SpeakButton labelKey="attendance.employee" /></>
                                : <>{t("attendance.worker")} <SpeakButton labelKey="attendance.worker" /></>}{" "}
                              · {record.person.code}
                            </span>
                          </div>
                        </div>
                      </td>
                      {showFarm ? (
                        <td data-label={t("common.farm")}>
                          <span className="table__sub">{record.farm.code}</span>
                          {record.farm.name}
                        </td>
                      ) : null}
                      <td data-label={t("attendance.shed")}>
                        {record.shed?.number ? t("attendance.shedNumber", { number: record.shed.number }) : <span className="muted">—</span>}
                      </td>
                      <td data-label={t("attendance.shift.label")}>
                        {statusLabel(record.shift)}
                      </td>
                      <td data-label={t("common.status")}>
                        <StatusTag status={record.status} />
                      </td>
                      <td data-label={t("attendance.approval")}>
                        {record.approvedAt ? (
                          <>{t("common.approved")} <SpeakButton labelKey="common.approved" /></>
                        ) : (
                          <span className="muted">{t("common.pending")} <SpeakButton labelKey="common.pending" /></span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {attendance.data ? (
              <Pagination
                pagination={attendance.data.pagination}
                onPageChange={setPage}
              />
            ) : null}
          </>
        )}
      </Panel>

      {creating ? (
        <AttendanceEntryDialog
          defaultDate={personMode ? todayInputValue() : date}
          defaultFarmId={farmId || null}
          onClose={() => {
            setCreating(false);
          }}
          onSaved={handleSaved}
        />
      ) : null}

      {bulkCreating ? (
        <BulkAttendanceDialog
          defaultDate={personMode ? todayInputValue() : date}
          defaultFarmId={farmId || null}
          onClose={() => {
            setBulkCreating(false);
          }}
          onSaved={handleSaved}
        />
      ) : null}

      {markingUnmarkedAbsent ? (
        <MarkUnmarkedAbsentDialog
          defaultDate={personMode ? todayInputValue() : date}
          defaultFarmId={farmId || null}
          defaultShift={shift || "MORNING_SHIFT"}
          onClose={() => {
            setMarkingUnmarkedAbsent(false);
          }}
          onSaved={() => {
            setMarkingUnmarkedAbsent(false);
            attendance.reload();
          }}
        />
      ) : null}

      {exporting ? (
        <ExportAttendanceDialog
          onClose={() => {
            setExporting(false);
          }}
        />
      ) : null}
    </div>
  );
}
