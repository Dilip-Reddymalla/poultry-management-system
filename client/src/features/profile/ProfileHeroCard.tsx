import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Camera } from "lucide-react";
import type { SessionUser } from "../../api/types.js";
import { initials } from "../../lib/display.js";
import { usePhotoViewer } from "../../components/PhotoViewer.js";
import { SpeakButton } from "../../components/SpeakButton.js";

const SCOPE_LABEL: Record<string, string> = {
  FARM: "Farm",
  COMPANY: "Company",
  GLOBAL: "Global",
};

interface Props {
  user: SessionUser;
  onChangePassword?: () => void;
  onUpdatePhoto?: () => void;
}

export function ProfileHeroCard({
  user,
  onChangePassword,
  onUpdatePhoto,
}: Props): React.ReactElement {
  const { t } = useTranslation();
  const { employee, email, employeeId, scope, roles } = user;
  const { open } = usePhotoViewer();
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [employee.photoUrl]);

  return (
    <div className="ph-hero">
      {/* Background gradient decoration */}
      <div className="ph-hero__bg" aria-hidden="true" />

      <div className="ph-hero__inner">
        {/* Avatar */}
        <div className="ph-hero__avatar-wrap">
          {employee.photoUrl && !imgError ? (
            <img
              className="ph-hero__photo"
              src={employee.photoUrl}
              alt={employee.name}
              onError={() => setImgError(true)}
              onClick={() => open({ src: employee.photoUrl!, name: employee.name })}
              title={`Click to view ${employee.name}'s photo`}
            />
          ) : (
            <span className="ph-hero__initials" aria-hidden="true">
              {initials(employee.name)}
            </span>
          )}
          {/* Online / active indicator */}
          <span className="ph-hero__status-dot" title={t("common.active")} />
        </div>

        {/* Identity */}
        <div className="ph-hero__identity">
          <h1 className="ph-hero__name">{employee.name}</h1>
          <p className="ph-hero__designation">{employee.designation.name}</p>

          {/* Role pills */}
          {roles.length > 0 && (
            <div className="ph-hero__roles">
              {roles.map((r) => (
                <span key={r} className="ph-hero__role-pill">
                  {r.replace(/_/g, " ")}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Right side meta */}
        <div className="ph-hero__meta">
          <span className={`ph-hero__scope-badge ph-hero__scope-badge--${scope.level.toLowerCase()}`}>
            {t("profile.scopeLabel", { scope: SCOPE_LABEL[scope.level] ?? scope.level })}
          </span>


          <dl className="ph-hero__detail-list">
            <div className="ph-hero__detail">
              <dt>{t("profile.employeeID")} <SpeakButton labelKey="profile.employeeID" /></dt>
              <dd className="numeric">{employeeId ?? "—"}</dd>
            </div>
            <div className="ph-hero__detail">
              <dt>{t("profile.email")} <SpeakButton labelKey="profile.email" /></dt>
              <dd>{email}</dd>
            </div>
            {employee.phone && (
              <div className="ph-hero__detail">
                <dt>{t("profile.phone")} <SpeakButton labelKey="profile.phone" /></dt>
                <dd>{employee.phone}</dd>
              </div>
            )}
            {employee.joiningDate && (
              <div className="ph-hero__detail">
                <dt>{t("profile.joined")} <SpeakButton labelKey="profile.joined" /></dt>
                <dd>
                  {new Date(employee.joiningDate).toLocaleDateString(undefined, {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </dd>
              </div>
            )}
          </dl>

          {(onUpdatePhoto || (!user.isSystemAdmin && onChangePassword)) && (
            <div style={{ marginTop: "1rem", display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
              {onUpdatePhoto && (
                <button
                  type="button"
                  className="button button--secondary"
                  onClick={onUpdatePhoto}
                  style={{
                    fontSize: "0.85rem",
                    padding: "0.4rem 0.85rem",
                    borderRadius: "0.375rem",
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.4rem",
                  }}
                >
                  <Camera size={16} aria-hidden="true" /> {t("profile.updatePhoto", { defaultValue: "Update photo" })}
                </button>
              )}
              {!user.isSystemAdmin && onChangePassword && (
                <button
                  type="button"
                  className="button button--secondary"
                  onClick={onChangePassword}
                  style={{
                    fontSize: "0.85rem",
                    padding: "0.4rem 0.85rem",
                    borderRadius: "0.375rem",
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.4rem",
                  }}
                >
                  {t("profile.changePassword")}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
