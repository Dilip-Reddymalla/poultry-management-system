import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useInstallPrompt } from "./useInstallPrompt.js";
import { Button } from "../components/ui.js";
import {
  InstallIcon,
  CheckIcon,
  EggIcon,
} from "../components/icons.js";
import { Bell, Lightbulb, Smartphone, Wifi, Zap } from "lucide-react";
import "./InstallPage.css";

export function InstallPage(): React.ReactElement {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { canInstall, isInstalled, platform, install } = useInstallPrompt();
  const [installing, setInstalling] = useState(false);
  const [justInstalled, setJustInstalled] = useState(false);
  const [promptUnavailableMessage, setPromptUnavailableMessage] = useState(false);

  async function handleDirectInstall(): Promise<void> {
    setInstalling(true);
    setPromptUnavailableMessage(false);
    try {
      if (canInstall) {
        const accepted = await install();
        if (accepted) {
          setJustInstalled(true);
        }
      } else {
        // Native trigger unavailable: alert user to use the 1-2-3 guide below
        setPromptUnavailableMessage(true);
      }
    } finally {
      setInstalling(false);
    }
  }

  const effectiveInstalled = isInstalled || justInstalled;

  return (
    <div className="install-page">
      <div className="install-card">
        {/* Header Branding */}
        <div className="install-card__brand">
          <div className="install-card__logo-wrapper">
            <EggIcon className="install-card__logo-icon" />
          </div>
          <div className="install-card__title-group">
            <h1 className="install-card__title">
              {t("common.brandPoultry")}<strong>{t("common.brandOps")}</strong>
            </h1>
            <p className="install-card__subtitle">
              {t("install.subtitle")}
            </p>
          </div>
        </div>

        {/* State 1: Already Installed */}
        {effectiveInstalled ? (
          <div className="install-status install-status--success">
            <div className="install-status__icon-circle">
              <CheckIcon className="install-status__icon" />
            </div>
            <h2 className="install-status__heading">{t("install.alreadyInstalled")}</h2>
            <p className="install-status__desc">
              {t("install.alreadyDesc")}
            </p>
            <div className="install-status__actions">
              <Button
                variant="primary"
                onClick={() => {
                  navigate("/dashboard");
                }}
              >
                {t("install.goToDashboard")}
              </Button>
            </div>
          </div>
        ) : (
          <>
            {/* Primary Action Hero - ALWAYS DISPLAYED */}
            <div className="install-hero">
              <div className="install-hero__meta">
                <span className="install-badge">{t("install.badgePwa")}</span>
                <span className="install-badge install-badge--ghost">{t("install.badgeOffline")}</span>
                <span className="install-badge install-badge--ghost">{t("install.badgeFastSecure")}</span>
              </div>

              <div className="install-cta-box">
                <p className="install-cta-box__text">
                  {t("install.ctaText")}
                </p>

                <Button
                  variant="primary"
                  className="install-button--hero"
                  busy={installing}
                  onClick={() => {
                    void handleDirectInstall();
                  }}
                >
                  <InstallIcon className="button__icon" />
                  <span>
                    {canInstall ? t("install.installNow") : t("install.installHome")}
                  </span>
                </Button>

                {promptUnavailableMessage && (
                  <div className="install-alert-banner">
                    <Lightbulb size={15} style={{ verticalAlign: "middle", marginRight: 6 }} /> {t("install.alertPrefix")} <strong>{t("install.addToHomeScreenQuote")}</strong> {t("install.alertOr")} <strong>{t("install.installAppQuote")}</strong> {t("install.alertSuffix")}
                  </div>
                )}
              </div>
            </div>

            {/* Platform Guides */}
            <div className="install-instructions">
              <h2 className="install-instructions__heading">
                {t("install.guideHeading")}
              </h2>

              {platform === "ios" && (
                <div className="instruction-card instruction-card--featured">
                  <div className="instruction-card__header">
                    <span className="instruction-card__tag">{t("install.tagIos")}</span>
                    <h3>{t("install.iosTitle")}</h3>
                  </div>
                  <ol className="instruction-steps">
                    <li className="instruction-step">
                      <div className="instruction-step__num">1</div>
                      <div className="instruction-step__content">
                        <strong>{t("install.iosStep1Open")}</strong> {t("install.iosStep1Mid")} <strong>{t("install.iosStep1Share")}</strong>
                        <span className="instruction-step__inline-icon" title="Share icon">
                          ⎋
                        </span>
                        {t("install.iosStep1End")}
                      </div>
                    </li>
                    <li className="instruction-step">
                      <div className="instruction-step__num">2</div>
                      <div className="instruction-step__content">
                        {t("install.iosStep2Pre")} <strong>{t("install.iosStep2Action")}</strong>
                        <span className="instruction-step__inline-icon" title="Plus icon">
                          ➕
                        </span>.
                      </div>
                    </li>
                    <li className="instruction-step">
                      <div className="instruction-step__num">3</div>
                      <div className="instruction-step__content">
                        {t("install.iosStep3Pre")} <strong>{t("install.iosStep3Action")}</strong> {t("install.iosStep3Post")}
                      </div>
                    </li>
                  </ol>
                </div>
              )}

              {platform === "android" && (
                <div className="instruction-card instruction-card--featured">
                  <div className="instruction-card__header">
                    <span className="instruction-card__tag">{t("install.tagAndroid")}</span>
                    <h3>{t("install.androidTitle")}</h3>
                  </div>
                  <ol className="instruction-steps">
                    <li className="instruction-step">
                      <div className="instruction-step__num">1</div>
                      <div className="instruction-step__content">
                        {t("install.androidStep1Pre")} <strong>{t("install.androidStep1Action")}</strong> {t("install.androidStep1Post")}
                      </div>
                    </li>
                    <li className="instruction-step">
                      <div className="instruction-step__num">2</div>
                      <div className="instruction-step__content">
                        {t("install.androidStep2Pre")} <strong>{t("install.androidStep2Action1")}</strong> {t("install.androidStep2Mid")} <strong>{t("install.androidStep2Action2")}</strong> {t("install.androidStep2Post")}
                      </div>
                    </li>
                    <li className="instruction-step">
                      <div className="instruction-step__num">3</div>
                      <div className="instruction-step__content">
                        {t("install.androidStep3Pre")} <strong>{t("install.androidStep3Action")}</strong>.
                      </div>
                    </li>
                  </ol>
                </div>
              )}

              {platform === "desktop" && (
                <div className="instruction-card instruction-card--featured">
                  <div className="instruction-card__header">
                    <span className="instruction-card__tag">{t("install.tagDesktop")}</span>
                    <h3>{t("install.desktopTitle")}</h3>
                  </div>
                  <ol className="instruction-steps">
                    <li className="instruction-step">
                      <div className="instruction-step__num">1</div>
                      <div className="instruction-step__content">
                        {t("install.desktopStep1")}
                      </div>
                    </li>
                    <li className="instruction-step">
                      <div className="instruction-step__num">2</div>
                      <div className="instruction-step__content">
                        {t("install.desktopStep2Pre")} <strong>{t("install.desktopStep2Action")}</strong>.
                      </div>
                    </li>
                    <li className="instruction-step">
                      <div className="instruction-step__num">3</div>
                      <div className="instruction-step__content">
                        {t("install.desktopStep3Pre")} <strong>{t("install.desktopStep3Action")}</strong> {t("install.desktopStep3Post")}
                      </div>
                    </li>
                  </ol>
                </div>
              )}

              {/* Show generic fallback if non-targeted */}
              {platform === "other" && (
                <div className="instruction-card">
                  <div className="instruction-card__header">
                    <span className="instruction-card__tag">{t("install.tagUniversal")}</span>
                    <h3>{t("install.universalTitle")}</h3>
                  </div>
                  <p className="instruction-card__note">
                    {t("install.universalNote")}
                  </p>
                </div>
              )}
            </div>

            {/* Why Install section */}
            <div className="install-benefits">
              <h2 className="install-benefits__heading">{t("install.whyTitle")}</h2>
              <div className="install-benefits__grid">
                <div className="benefit-item">
                  <span className="benefit-item__icon"><Zap size={18} aria-hidden="true" /></span>
                  <div>
                    <h4>{t("install.benefitStartupTitle")}</h4>
                    <p>{t("install.benefitStartupDesc")}</p>
                  </div>
                </div>
                <div className="benefit-item">
                  <span className="benefit-item__icon"><Wifi size={18} aria-hidden="true" /></span>
                  <div>
                    <h4>{t("install.benefitOfflineTitle")}</h4>
                    <p>{t("install.benefitOfflineDesc")}</p>
                  </div>
                </div>
                <div className="benefit-item">
                  <span className="benefit-item__icon"><Smartphone size={18} aria-hidden="true" /></span>
                  <div>
                    <h4>{t("install.benefitFullscreenTitle")}</h4>
                    <p>{t("install.benefitFullscreenDesc")}</p>
                  </div>
                </div>
                <div className="benefit-item">
                  <span className="benefit-item__icon"><Bell size={18} aria-hidden="true" /></span>
                  <div>
                    <h4>{t("install.benefitNotifyTitle")}</h4>
                    <p>{t("install.benefitNotifyDesc")}</p>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        <div className="install-footer">
          <Link to="/login" className="install-footer__link">
            {t("install.returnToLogin")}
          </Link>
          <span className="install-footer__sep">•</span>
          <Link to="/dashboard" className="install-footer__link">
            {t("install.goToApp")}
          </Link>
        </div>
      </div>
    </div>
  );
}
export default InstallPage;
