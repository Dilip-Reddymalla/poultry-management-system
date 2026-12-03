import type React from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Camera, ClipboardList, Home } from "lucide-react";

import { useAuth } from "../../auth/use-auth.js";
import { SpeakButton } from "../../components/SpeakButton.js";

/**
 * A short, plain-language "how do I start" card on the dashboard. It lists the
 * steps the signed-in role can actually do, so a supervisor is pointed at
 * recording attendance and a manager at reviewing numbers — never at screens
 * they cannot open. Permanently visible; no dismiss state.
 */
export function FirstRunGuide(): React.ReactElement {
  const { t } = useTranslation();
  const { can } = useAuth();

  const steps: React.ReactElement[] = [];
  if (can("attendance:create")) {
    steps.push(
      <li className="guide__item" key="record">
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <Link className="button button--secondary" to="/attendance/face">
            <Camera size={16} style={{ verticalAlign: "middle", marginRight: 6 }} /> {t("guide.stepRecord")}
          </Link>
          <SpeakButton labelKey="guide.stepRecord" />
        </span>
      </li>,
    );
  }
  if (can("attendance:view")) {
    steps.push(
      <li className="guide__item" key="check">
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <Link className="button button--secondary" to="/attendance">
            <ClipboardList size={16} style={{ verticalAlign: "middle", marginRight: 6 }} /> {t("guide.stepCheck")}
          </Link>
          <SpeakButton labelKey="guide.stepCheck" />
        </span>
      </li>,
    );
  }
  if (can("shed:view")) {
    steps.push(
      <li className="guide__item" key="shed">
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <Link className="button button--secondary" to="/sheds">
            <Home size={16} style={{ verticalAlign: "middle", marginRight: 6 }} /> {t("guide.stepShed")}
          </Link>
          <SpeakButton labelKey="guide.stepShed" />
        </span>
      </li>,
    );
  }

  return (
    <section className="guide" aria-label={t("guide.title")}>
      <div className="guide__content">
        <h2 className="guide__title">
          {t("guide.title")} <SpeakButton labelKey="guide.title" />
        </h2>
        <ul className="guide__list">{steps}</ul>
      </div>
    </section>
  );
}
