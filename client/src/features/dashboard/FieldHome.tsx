import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { useAuth } from "../../auth/use-auth.js";
import { AttendanceAvatar } from "../attendance/AttendanceAvatar.js";
import { CameraIcon, CalendarIcon, ShedIcon } from "../../components/icons.js";
import { SpeakButton } from "../../components/SpeakButton.js";
import { TodayOverview } from "./TodayOverview.js";
import "./FieldHome.css";

/**
 * Simple home for field staff.
 *
 * A supervisor or field worker mostly wants three things: mark attendance,
 * see today's list, and see their shed. This screen shows exactly those as
 * large tappable buttons, with no KPI cards, analytics, or tour overlay.
 */
export function FieldHome(): React.ReactElement {
  const { t } = useTranslation();
  const { user } = useAuth();

  const firstName = user?.employee.name.split(" ")[0] ?? "there";

  const actions = [
    {
      to: "/attendance/face",
      icon: CameraIcon,
      title: t("fieldHome.markAttendance"),
      titleKey: "fieldHome.markAttendance",
      hint: t("fieldHome.markAttendanceHint"),
      tone: "moss" as const,
    },
    {
      to: "/attendance",
      icon: CalendarIcon,
      title: t("fieldHome.todaysList"),
      titleKey: "fieldHome.todaysList",
      hint: t("fieldHome.todaysListHint"),
      tone: "clay" as const,
    },
    {
      to: "/attendance/dashboard",
      icon: ShedIcon,
      title: t("fieldHome.myShed"),
      titleKey: "fieldHome.myShed",
      hint: t("fieldHome.myShedHint"),
      tone: "ink" as const,
    },
  ];

  return (
    <div className="field-home stack">
      <header className="field-home__head">
        <AttendanceAvatar
          photoUrl={user?.employee.photoUrl ?? null}
          name={user?.employee.name ?? ""}
          type="EMPLOYEE"
          size={56}
        />
        <div>
          <p className="eyebrow">{t("fieldHome.eyebrow")}</p>
          <h1 className="field-home__title">{t("fieldHome.title", { name: firstName })}</h1>
        </div>
      </header>

      <div className="field-home__actions">
        {actions.map(({ to, icon: Icon, title, titleKey, hint, tone }) => (
          <div
            className="field-home__action-cell"
            key={to}
            style={{ position: "relative" }}
          >
            <Link to={to} className={`field-home__action field-home__action--${tone}`}>
              <Icon className="field-home__action-icon" />
              <span className="field-home__action-text">
                <span className="field-home__action-title">{title}</span>
                <span className="field-home__action-hint">{hint}</span>
              </span>
            </Link>
            {titleKey ? (
              <span style={{ position: "absolute", top: 8, right: 8 }}>
                <SpeakButton labelKey={titleKey} />
              </span>
            ) : null}
          </div>
        ))}
      </div>

      <TodayOverview />
    </div>
  );
}
