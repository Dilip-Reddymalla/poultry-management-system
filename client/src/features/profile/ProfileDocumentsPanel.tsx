import { useTranslation } from "react-i18next";
import { FileText, IdCard, User } from "lucide-react";
import { SpeakButton } from "../../components/SpeakButton.js";

interface Props {
  photoUrl?: string | null | undefined;
  employeeName: string;
}

export function ProfileDocumentsPanel({ photoUrl, employeeName }: Props): React.ReactElement {
  const { t } = useTranslation();
  return (
    <div className="ph-docs">
      <div className="ph-docs__header">
        <p className="eyebrow">{t("profile.documents.eyebrow")} <SpeakButton labelKey="profile.documents.eyebrow" /></p>
      </div>

      <div className="ph-docs__grid">
        {/* Employee photo card */}
        <div className="ph-doc-card">
          <div className="ph-doc-card__preview">
            {photoUrl ? (
              <img src={photoUrl} alt={employeeName} className="ph-doc-card__img" />
            ) : (
              <div className="ph-doc-card__placeholder">
                <span className="ph-doc-card__placeholder-icon" aria-hidden="true"><User size={26} /></span>
              </div>
            )}
          </div>
          <div className="ph-doc-card__info">
            <p className="ph-doc-card__title">{t("profile.documents.profilePhoto")} <SpeakButton labelKey="profile.documents.profilePhoto" /></p>
            <p className="ph-doc-card__sub">
              {photoUrl ? t("profile.documents.uploaded") : t("profile.documents.notUploaded")}
              {photoUrl
                ? <SpeakButton labelKey="profile.documents.uploaded" />
                : <SpeakButton labelKey="profile.documents.notUploaded" />}
            </p>
          </div>
        </div>

        {/* Backup letter placeholder */}
        <div className="ph-doc-card ph-doc-card--locked">
          <div className="ph-doc-card__preview ph-doc-card__preview--placeholder">
            <span className="ph-doc-card__placeholder-icon" aria-hidden="true"><FileText size={26} /></span>
          </div>
          <div className="ph-doc-card__info">
            <p className="ph-doc-card__title">{t("profile.documents.backupLetter")} <SpeakButton labelKey="profile.documents.backupLetter" /></p>
            <p className="ph-doc-card__sub ph-doc-card__sub--muted">{t("profile.documents.comingSoon")} <SpeakButton labelKey="profile.documents.comingSoon" /></p>
          </div>
        </div>

        {/* ID card placeholder */}
        <div className="ph-doc-card ph-doc-card--locked">
          <div className="ph-doc-card__preview ph-doc-card__preview--placeholder">
            <span className="ph-doc-card__placeholder-icon" aria-hidden="true"><IdCard size={26} /></span>
          </div>
          <div className="ph-doc-card__info">
            <p className="ph-doc-card__title">{t("profile.documents.idCard")} <SpeakButton labelKey="profile.documents.idCard" /></p>
            <p className="ph-doc-card__sub ph-doc-card__sub--muted">{t("profile.documents.comingSoon")} <SpeakButton labelKey="profile.documents.comingSoon" /></p>
          </div>
        </div>
      </div>
    </div>
  );
}
