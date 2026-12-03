import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { fetchAttendance } from "../../api/attendance.api.js";
import type { Attendance } from "../../api/types.js";
import { useAuth } from "../../auth/use-auth.js";
import { SpeakButton } from "../../components/SpeakButton.js";
import { useResource } from "../../hooks/useResource.js";
import { formatDate, formatNumber, todayInputValue } from "../../lib/display.js";
import { Panel } from "../../components/ui.js";
import "./TodayOverview.css";

/**
 * "Today at a glance" — the operational strip a manager needs first thing:
 * how many people were marked, how they split across statuses, and how many
 * records are still awaiting approval. Every count is a live read of today's
 * attendance, permission-gated by the caller.
 */
export function TodayOverview(): React.ReactElement {
  const { t } = useTranslation();
  const { can } = useAuth();
  const date = todayInputValue();
  const canApprove = can("attendance:approve");

  const resource = useResource(
    "dashboard-today-attendance",
    (signal) => fetchAttendance({ date, limit: 1000 }, signal),
  );

  const records: Attendance[] = resource.data?.attendance ?? [];

  const totals = useMemo(() => {
    let present = 0;
    let absent = 0;
    let halfDay = 0;
    let leave = 0;
    let pending = 0;
    let pendingLocation = 0;

    for (const r of records) {
      if (r.status === "PRESENT") present += 1;
      else if (r.status === "ABSENT") absent += 1;
      else if (r.status === "HALF_DAY") halfDay += 1;
      else if (r.status === "LEAVE") leave += 1;

      if (!r.approvedAt) {
        pending += 1;
        if (r.locationSource === "IP_FALLBACK") pendingLocation += 1;
      }
    }

    return { present, absent, halfDay, leave, pending, pendingLocation, recorded: records.length };
  }, [records]);

  return (
    <Panel
      eyebrow={t("dashboard.today.eyebrow")}
      title={t("dashboard.today.title", { date: formatDate(date) })}
      actions={
        <div className="today-overview__links">
          <Link className="button button--secondary" to="/attendance">
            {t("dashboard.today.viewList")}
          </Link>
          {canApprove ? (
            <Link
              className="button button--secondary"
              to="/attendance/approvals"
              style={{
                borderColor: "color-mix(in srgb, var(--clay) 45%, var(--line))",
                color: "var(--clay)",
              }}
            >
              {t("dashboard.today.viewApprovals")}
            </Link>
          ) : null}
        </div>
      }
    >
      {resource.loading ? (
        <div className="panel__pad">
          <div className="skeleton" style={{ height: "48px", maxWidth: "420px" }} />
        </div>
      ) : resource.error ? (
        <div className="panel__pad muted">{t("dashboard.today.unavailable")} <SpeakButton labelKey="dashboard.today.unavailable" /></div>
      ) : (
        <>
          <div className="today-overview__grid">
            <Stat label={t("dashboard.today.present")} labelKey="dashboard.today.present" value={totals.present} tone="moss" />
            <Stat label={t("dashboard.today.absent")} labelKey="dashboard.today.absent" value={totals.absent} tone="rust" />
            <Stat label={t("dashboard.today.halfDay")} labelKey="dashboard.today.halfDay" value={totals.halfDay} tone="clay" />
            <Stat label={t("dashboard.today.leave")} labelKey="dashboard.today.leave" value={totals.leave} tone="ink" />
            <Stat label={t("dashboard.today.recorded")} labelKey="dashboard.today.recorded" value={totals.recorded} tone="ink" />
            {canApprove ? (
              <Stat
                label={t("dashboard.today.pendingApprovals")}
                labelKey="dashboard.today.pendingApprovals"
                value={totals.pending}
                tone={totals.pending > 0 ? "clay" : "moss"}
                {...(totals.pendingLocation > 0
                  ? {
                      hint: t("dashboard.today.pendingLocation", {
                        count: totals.pendingLocation,
                      }),
                    }
                  : {})}
              />
            ) : null}
          </div>
          {totals.recorded === 0 ? (
            <div className="today-overview__empty">
              <p className="muted">{t("dashboard.today.noneYet")} <SpeakButton labelKey="dashboard.today.noneYet" /></p>
              <Link className="button button--primary" to="/attendance/face">
                {t("dashboard.today.recordFirst")}
              </Link>
            </div>
          ) : null}
        </>
      )}
    </Panel>
  );
}

function Stat({
  label,
  labelKey,
  value,
  tone,
  hint,
}: {
  label: string;
  labelKey?: string;
  value: number;
  tone: "moss" | "rust" | "clay" | "ink";
  hint?: string;
}): React.ReactElement {
  return (
    <div className={`today-overview__stat today-overview__stat--${tone}`}>
      <p className="today-overview__stat-value numeric">{formatNumber(value)}</p>
      <p className="today-overview__stat-label">
        {label}
        {labelKey ? <SpeakButton labelKey={labelKey} /> : null}
      </p>
      {hint ? <p className="today-overview__stat-hint">{hint}</p> : null}
    </div>
  );
}
