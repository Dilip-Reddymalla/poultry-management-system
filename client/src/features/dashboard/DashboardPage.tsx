import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { fetchEmployees, fetchFarms, fetchSheds } from "../../api/resources.js";
import type { Shed } from "../../api/types.js";
import { useAuth } from "../../auth/use-auth.js";
import { CameraIcon, HelpIcon } from "../../components/icons.js";
import { ShedLegend, ShedStrip } from "../../components/ShedStrip.js";
import { TourOverlay } from "../../components/TourOverlay.js";
import {
  Button,
  CardSkeleton,
  EmptyState,
  ErrorState,
  Panel,
} from "../../components/ui.js";
import { useResource } from "../../hooks/useResource.js";
import { PageHeader } from "../../layout/PageHeader.js";
import { formatNumber } from "../../lib/display.js";
import { AttendanceAvatar } from "../attendance/AttendanceAvatar.js";
import { FirstRunGuide } from "./FirstRunGuide.js";
import { FieldHome } from "./FieldHome.js";
import { TodayOverview } from "./TodayOverview.js";
import "./DashboardPage.css";

function Kpi({
  label,
  value,
  detail,
  icon,
  tone,
}: {
  label: string;
  value: string;
  detail?: string;
  icon?: string;
  tone?: "moss" | "clay";
}): React.ReactElement {
  return (
    <div className={tone ? `kpi kpi--${tone}` : "kpi"}>
      <div className="kpi__head">
        <p className="kpi__label eyebrow">{label}</p>
        {icon ? <span className="kpi__icon" aria-hidden="true">{icon}</span> : null}
      </div>
      <p className="kpi__value numeric">{value}</p>
      {detail ? <p className="kpi__detail">{detail}</p> : null}
    </div>
  );
}

/** Sheds grouped by the farm they belong to, in farm code order. */
function groupByFarm(sheds: Shed[]): { farm: Shed["farm"]; sheds: Shed[] }[] {
  const groups = new Map<string, { farm: Shed["farm"]; sheds: Shed[] }>();

  for (const shed of sheds) {
    const group = groups.get(shed.farm.id) ?? { farm: shed.farm, sheds: [] };

    group.sheds.push(shed);
    groups.set(shed.farm.id, group);
  }

  return [...groups.values()]
    .map((group) => ({
      farm: group.farm,
      sheds: [...group.sheds].sort((a, b) =>
        a.number.localeCompare(b.number, undefined, { numeric: true }),
      ),
    }))
    .sort((a, b) => a.farm.code.localeCompare(b.farm.code));
}

export function DashboardPage(): React.ReactElement {
  const { t } = useTranslation();
  const { user, can } = useAuth();
  const navigate = useNavigate();

  const canViewEmployees = can("employee:view");
  const canViewFarms = can("farm:view");
  const canViewSheds = can("shed:view");
  const canCreateAttendance = can("attendance:create");

  // Field staff (non-executive, farm-scope) get the simple home instead of the
  // full KPI/tour dashboard. Executives (company admins, system admin) keep the
  // complete overview.
  const isExecutive = Boolean(
    user?.isSystemAdmin ||
      user?.scope.level === "COMPANY" ||
      user?.role === "Company Admin",
  );
  const isFieldRole = !isExecutive && user?.scope.level === "FARM";

  if (isFieldRole) {
    return <FieldHome />;
  }

  // First-run interactive tour (teaches the Face-attendance flow). Seen once,
  // stays hidden.
  const [tourOpen, setTourOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem("poultryops_tour_seen") !== "1";
    } catch {
      return true;
    }
  });

  // Each read is gated on its own permission: the overview shows what this
  // user is allowed to see, and nothing else.
  const employees = useResource(
    "dashboard-employees",
    (signal) => fetchEmployees({ status: "ACTIVE", limit: 1 }, signal),
    { enabled: canViewEmployees },
  );

  const farms = useResource(
    "dashboard-farms",
    (signal) => fetchFarms("", signal),
    { enabled: canViewFarms },
  );

  const sheds = useResource("dashboard-sheds", (signal) => fetchSheds({}, signal), {
    enabled: canViewSheds,
  });

  const shedList = sheds.data ?? [];
  const activeFarms = (farms.data ?? []).filter(
    (farm) => farm.status === "ACTIVE",
  );
  const available = shedList.filter((shed) => shed.status === "AVAILABLE");
  const capacity = shedList
    .filter((s) => !s.number.toLowerCase().includes("ac room"))
    .reduce((total, shed) => total + (shed.capacity ?? 0), 0);
  const groups = groupByFarm(shedList);

  const firstName = user?.employee.name.split(" ")[0] ?? "there";

  return (
    <div className="stack">
      <PageHeader
        eyebrow={t("dashboard.eyebrow")}
        title={
          <span className="page-header__title-inline">
            <AttendanceAvatar
              photoUrl={user?.employee.photoUrl ?? null}
              name={user?.employee.name ?? ""}
              type="EMPLOYEE"
              size={52}
            />
            <span>{t("dashboard.title", { name: firstName })}</span>
          </span>
        }
        actions={
          canCreateAttendance ? (
            <button
              type="button"
              className="replay-tour"
              onClick={() => setTourOpen(true)}
            >
              <HelpIcon />
              {t("tour.replay")}
            </button>
          ) : undefined
        }
      />

      <FirstRunGuide />

      {canCreateAttendance ? (
        <section className="quick-action">
          <div className="quick-action__text">
            <p className="eyebrow">{t("dashboard.quickActionEyebrow")}</p>
            <h2 className="quick-action__title">{t("dashboard.quickActionTitle")}</h2>
          </div>
          <Button
            variant="success"
            className="quick-action__button"
            data-tour="face-action"
            onClick={() => navigate("/attendance/face")}
          >
            <CameraIcon className="button__icon" />
            <span className="button__label">📸 {t("attendance.faceAttendance")}</span>
          </Button>
        </section>
      ) : null}

      {/* Live operational strip: today's attendance + pending approvals. */}
      <TodayOverview />

      {!canViewEmployees && !canViewFarms && !canViewSheds ? (
        <Panel>
          <EmptyState
            title={t("dashboard.noAccess.title")}
            description={t("dashboard.noAccess.description")}
          />
        </Panel>
      ) : null}

      <div className="kpi-row">
        {canViewEmployees ? (
          employees.loading ? (
            <CardSkeleton />
          ) : employees.error ? (
            <ErrorState error={employees.error} onRetry={employees.reload} />
          ) : (
            <Kpi
              label={t("dashboard.kpi.activeEmployees")}
              value={formatNumber(employees.data?.pagination.total ?? 0)}
              icon="👷"
              tone="moss"
            />
          )
        ) : null}

        {canViewFarms ? (
          farms.loading ? (
            <CardSkeleton />
          ) : farms.error ? (
            <ErrorState error={farms.error} onRetry={farms.reload} />
          ) : (
            <Kpi
              label={t("dashboard.kpi.activeFarms")}
              value={formatNumber(activeFarms.length)}
              icon="🏠"
            />
          )
        ) : null}

        {canViewSheds ? (
          sheds.loading ? (
            <CardSkeleton />
          ) : sheds.error ? (
            <ErrorState error={sheds.error} onRetry={sheds.reload} />
          ) : (
            <>
              <Kpi
                label={t("dashboard.kpi.shedsAvailable")}
                value={formatNumber(available.length)}
                detail={t("dashboard.kpi.shedsAvailableDetail", { total: formatNumber(shedList.length) })}
                icon="🟢"
                tone="moss"
              />
              <Kpi
                label={t("dashboard.kpi.birdCapacity")}
                value={formatNumber(capacity)}
                icon="🐔"
                tone="clay"
              />
            </>
          )
        ) : null}
      </div>

      {canViewSheds ? (
        <Panel
          eyebrow={t("dashboard.shedBoard.eyebrow")}
          title={t("dashboard.shedBoard.title")}
          actions={<ShedLegend />}
          bleed
        >
          {sheds.loading ? (
            <div className="panel__pad">
              <CardSkeleton />
            </div>
          ) : sheds.error ? (
            <div className="panel__pad">
              <ErrorState error={sheds.error} onRetry={sheds.reload} />
            </div>
          ) : groups.length === 0 ? (
            <div className="panel__pad">
              <EmptyState
                title={t("dashboard.shedBoard.noSheds.title")}
                description={t("dashboard.shedBoard.noSheds.description")}
              />
            </div>
          ) : (
            <div className="board">
              {groups.map((group) => (
                <div className="board__row" key={group.farm.id}>
                  <div className="board__farm">
                    <Link className="board__code numeric" to="/sheds">
                      {group.farm.code}
                    </Link>
                    <span className="board__name">{group.farm.name}</span>
                  </div>
                  <ShedStrip sheds={group.sheds} />
                </div>
              ))}
            </div>
          )}
        </Panel>
      ) : null}

      {tourOpen && canCreateAttendance ? (
        <TourOverlay
          steps={[
            { titleKey: "tour.introTitle", bodyKey: "tour.introBody" },
            {
              target: "[data-tour='face-action']",
              titleKey: "tour.faceTitle",
              bodyKey: "tour.faceBody",
            },
          ]}
          onComplete={() => {
            try {
              localStorage.setItem("poultryops_tour_seen", "1");
            } catch {
              // ignore
            }
            setTourOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}
