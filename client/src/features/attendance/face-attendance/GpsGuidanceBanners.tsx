import type React from "react";
import { useTranslation } from "react-i18next";
import { Ban, Globe, Radio, Smartphone } from "lucide-react";
import { styles } from "./face-attendance.styles.js";
import { SpeakButton } from "../../../components/SpeakButton.js";

interface GpsGuidanceBannersProps {
  deviceLocationOff: boolean;
  locationPermissionDenied: boolean;
  gpsTimedOut: boolean;
  hasValidLocation: boolean;
  isIOS: boolean;
  isGpsLoading: boolean;
  ipFallbackActive?: boolean;
  ipAddress?: string | null;
  canUseFallback?: boolean;
  onRequestGpsLocation: () => void;
  onUseFallback?: () => void;
}

export function GpsGuidanceBanners({
  deviceLocationOff,
  locationPermissionDenied,
  gpsTimedOut,
  hasValidLocation,
  isIOS,
  isGpsLoading,
  ipFallbackActive,
  ipAddress,
  canUseFallback,
  onRequestGpsLocation,
  onUseFallback,
}: GpsGuidanceBannersProps): React.ReactElement | null {
  const { t } = useTranslation();

  if (ipFallbackActive) {
    return (
      <div
        style={{
          ...styles.card,
          background: "#fffbeb",
          border: "1px solid #fde68a",
          padding: "12px 18px",
          marginBottom: 16,
          display: "flex",
          alignItems: "center",
          gap: 12,
          justifyContent: "space-between",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ display: "inline-flex", alignItems: "center" }}><Globe size={22} aria-hidden="true" /></span>
          <div>
            <strong style={{ color: "#92400e", fontSize: 14, display: "block" }}>
              {t("attendance.face.gps.ipFallbackTitle")}
              {ipAddress ? t("attendance.face.gps.ipFallbackIpPart", { ip: ipAddress }) : ""}{" "}
              <SpeakButton labelKey="attendance.face.gps.ipFallbackTitle" />
            </strong>
            <p style={{ margin: "2px 0 0", fontSize: 12, color: "#78350f" }}>
              {t("attendance.face.gps.ipFallbackDesc")}{" "}
              <SpeakButton labelKey="attendance.face.gps.ipFallbackDesc" />
            </p>
          </div>
        </div>
        <button
          type="button"
          style={{
            padding: "6px 14px",
            fontSize: 12,
            fontWeight: 600,
            borderRadius: 6,
            border: "1px solid #d97706",
            background: "#fff",
            color: "#b45309",
            cursor: isGpsLoading ? "not-allowed" : "pointer",
          }}
          disabled={isGpsLoading}
          onClick={onRequestGpsLocation}
        >
          {isGpsLoading ? t("attendance.face.gps.detecting") : t("attendance.face.gps.retry")}
        </button>
      </div>
    );
  }

  if (hasValidLocation) return null;

  // Shared fallback button rendered inside each guidance banner
  const fallbackButton = canUseFallback && onUseFallback ? (
    <button
      type="button"
      style={{
        padding: "8px 16px",
        fontSize: 13,
        fontWeight: 600,
        borderRadius: 6,
        border: "none",
        background: "#d97706",
        color: "#fff",
        cursor: isGpsLoading ? "not-allowed" : "pointer",
      }}
      disabled={isGpsLoading}
      onClick={onUseFallback}
    >
      {t("attendance.face.gps.useIpFallback")}
    </button>
  ) : null;

  return (
    <>
      {/* 1. Phone Location / GPS Turned Off Guidance Banner */}
      {deviceLocationOff && (
        <div
          style={{
            ...styles.card,
            background: "#fffbeb",
            border: "1px solid #fde68a",
            padding: "16px 20px",
            marginBottom: 16,
            display: "flex",
            alignItems: "flex-start",
            gap: 14,
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center" }}><Smartphone size={28} aria-hidden="true" /></span>
          <div style={{ flex: 1 }}>
            <strong style={{ color: "#92400e", fontSize: 15, display: "block", marginBottom: 6 }}>
              {isIOS ? t("attendance.face.gps.iphoneLocationOff") : t("attendance.face.gps.phoneLocationOff")}{" "}
              <SpeakButton
                labelKey={
                  isIOS
                    ? "attendance.face.gps.iphoneLocationOff"
                    : "attendance.face.gps.phoneLocationOff"
                }
              />
            </strong>
            {isIOS ? (
              <div style={{ fontSize: 13, color: "#78350f", lineHeight: 1.6 }}>
                {t("attendance.face.gps.iphoneOffIntro")}
                <SpeakButton labelKey="attendance.face.gps.iphoneOffIntro" />{" "}
                <br />
                <strong>{t("attendance.face.gps.howToIphone")}</strong>{" "}
                <SpeakButton labelKey="attendance.face.gps.howToIphone" />
                <ol style={{ margin: "6px 0 8px 18px", padding: 0 }}>
                  <li>{t("attendance.face.gps.iphoneStep1")}{" "}<SpeakButton labelKey="attendance.face.gps.iphoneStep1" /></li>
                  <li>{t("attendance.face.gps.iphoneStep2")}{" "}<SpeakButton labelKey="attendance.face.gps.iphoneStep2" /></li>
                  <li>{t("attendance.face.gps.iphoneStep3")}{" "}<SpeakButton labelKey="attendance.face.gps.iphoneStep3" /></li>
                  <li>{t("attendance.face.gps.iphoneStep4")}{" "}<SpeakButton labelKey="attendance.face.gps.iphoneStep4" /></li>
                  <li>{t("attendance.face.gps.iphoneStep5")}{" "}<SpeakButton labelKey="attendance.face.gps.iphoneStep5" /></li>
                </ol>
              </div>
            ) : (
              <div style={{ fontSize: 13, color: "#78350f", lineHeight: 1.6 }}>
                {t("attendance.face.gps.androidLocationOffIntro")}
                <SpeakButton labelKey="attendance.face.gps.androidLocationOffIntro" />{" "}
                <br />
                <strong>{t("attendance.face.gps.howToAndroid")}</strong>{" "}
                <SpeakButton labelKey="attendance.face.gps.howToAndroid" />
                <ol style={{ margin: "6px 0 8px 18px", padding: 0 }}>
                  <li>{t("attendance.face.gps.androidStep1")}{" "}<SpeakButton labelKey="attendance.face.gps.androidStep1" /></li>
                  <li>{t("attendance.face.gps.androidStep2")}{" "}<SpeakButton labelKey="attendance.face.gps.androidStep2" /></li>
                  <li>{t("attendance.face.gps.androidStep3")}{" "}<SpeakButton labelKey="attendance.face.gps.androidStep3" /></li>
                </ol>
              </div>
            )}
            <div style={{ marginTop: 10, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <button
                type="button"
                style={{
                  padding: "8px 16px",
                  fontSize: 13,
                  fontWeight: 600,
                  borderRadius: 6,
                  border: "none",
                  background: "#d97706",
                  color: "#fff",
                  cursor: isGpsLoading ? "not-allowed" : "pointer",
                }}
                disabled={isGpsLoading}
                onClick={onRequestGpsLocation}
              >
                {isGpsLoading ? t("attendance.face.gps.detecting") : t("attendance.face.gps.turnOnRetry")}
              </button>
              {fallbackButton}
            </div>
          </div>
        </div>
      )}

      {/* 2. Location Permission Denied Guidance Banner */}
      {locationPermissionDenied && (
        <div
          style={{
            ...styles.card,
            background: "#fef2f2",
            border: "1px solid #fecaca",
            padding: "16px 20px",
            marginBottom: 16,
            display: "flex",
            alignItems: "flex-start",
            gap: 14,
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center" }}><Ban size={28} aria-hidden="true" /></span>
          <div style={{ flex: 1 }}>
            <strong style={{ color: "#991b1b", fontSize: 15, display: "block", marginBottom: 6 }}>
              {t("attendance.face.gps.permissionBlockedTitle")}{" "}
              <SpeakButton labelKey="attendance.face.gps.permissionBlockedTitle" />
            </strong>
            {isIOS ? (
              <div style={{ fontSize: 13, color: "#7f1d1d", lineHeight: 1.6 }}>
                {t("attendance.face.gps.permissionBlockedIosIntro")}{" "}
                <SpeakButton labelKey="attendance.face.gps.permissionBlockedIosIntro" />
                <br />
                <strong>{t("attendance.face.gps.howToUnblockIphone")}</strong>{" "}
                <SpeakButton labelKey="attendance.face.gps.howToUnblockIphone" />
                <ol style={{ margin: "6px 0 8px 18px", padding: 0 }}>
                  <li>{t("attendance.face.gps.unblockIosStep1")}{" "}<SpeakButton labelKey="attendance.face.gps.unblockIosStep1" /></li>
                  <li>{t("attendance.face.gps.unblockIosStep2")}{" "}<SpeakButton labelKey="attendance.face.gps.unblockIosStep2" /></li>
                  <li>{t("attendance.face.gps.unblockIosStep3")}{" "}<SpeakButton labelKey="attendance.face.gps.unblockIosStep3" /></li>
                  <li>{t("attendance.face.gps.unblockIosStep4")}{" "}<SpeakButton labelKey="attendance.face.gps.unblockIosStep4" /></li>
                </ol>
              </div>
            ) : (
              <div style={{ fontSize: 13, color: "#7f1d1d", lineHeight: 1.6 }}>
                {t("attendance.face.gps.permissionBlockedAndroidIntro")}{" "}
                <SpeakButton labelKey="attendance.face.gps.permissionBlockedAndroidIntro" />
                <br />
                <strong>{t("attendance.face.gps.howToUnblockAndroid")}</strong>{" "}
                <SpeakButton labelKey="attendance.face.gps.howToUnblockAndroid" />
                <ol style={{ margin: "6px 0 8px 18px", padding: 0 }}>
                  <li>{t("attendance.face.gps.unblockAndroidStep1")}{" "}<SpeakButton labelKey="attendance.face.gps.unblockAndroidStep1" /></li>
                  <li>{t("attendance.face.gps.unblockAndroidStep2")}{" "}<SpeakButton labelKey="attendance.face.gps.unblockAndroidStep2" /></li>
                  <li>{t("attendance.face.gps.unblockAndroidStep3")}{" "}<SpeakButton labelKey="attendance.face.gps.unblockAndroidStep3" /></li>
                </ol>
              </div>
            )}
            <div style={{ marginTop: 10, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <button
                type="button"
                style={{
                  padding: "8px 16px",
                  fontSize: 13,
                  fontWeight: 600,
                  borderRadius: 6,
                  border: "none",
                  background: "#dc2626",
                  color: "#fff",
                  cursor: isGpsLoading ? "not-allowed" : "pointer",
                }}
                disabled={isGpsLoading}
                onClick={onRequestGpsLocation}
              >
                {isGpsLoading ? t("attendance.face.gps.detecting") : t("attendance.face.gps.unblockRetry")}
              </button>
              {fallbackButton}
            </div>
          </div>
        </div>
      )}

      {/* 3. GPS Signal Timeout / Weak Signal Guidance Banner */}
      {gpsTimedOut && (
        <div
          style={{
            ...styles.card,
            background: "#eff6ff",
            border: "1px solid #bfdbfe",
            padding: "16px 20px",
            marginBottom: 16,
            display: "flex",
            alignItems: "flex-start",
            gap: 14,
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center" }}><Radio size={28} aria-hidden="true" /></span>
          <div style={{ flex: 1 }}>
            <strong style={{ color: "#1e40af", fontSize: 15, display: "block", marginBottom: 6 }}>
              {t("attendance.face.gps.timeoutTitle")}{" "}
              <SpeakButton labelKey="attendance.face.gps.timeoutTitle" />
            </strong>
            <div style={{ fontSize: 13, color: "#1e3a8a", lineHeight: 1.6 }}>
              {t("attendance.face.gps.timeoutIntro")}{" "}
              <SpeakButton labelKey="attendance.face.gps.timeoutIntro" />
              <br />
              <strong>{t("attendance.face.gps.timeoutTipsHeading")}</strong>{" "}
              <SpeakButton labelKey="attendance.face.gps.timeoutTipsHeading" />
              <ul style={{ margin: "6px 0 8px 18px", padding: 0 }}>
                <li>{t("attendance.face.gps.timeoutTip1")}{" "}<SpeakButton labelKey="attendance.face.gps.timeoutTip1" /></li>
                <li>{t("attendance.face.gps.timeoutTip2")}{" "}<SpeakButton labelKey="attendance.face.gps.timeoutTip2" /></li>
                <li>{t("attendance.face.gps.timeoutTip3")}{" "}<SpeakButton labelKey="attendance.face.gps.timeoutTip3" /></li>
              </ul>
            </div>
            <div style={{ marginTop: 10, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <button
                type="button"
                style={{
                  padding: "8px 16px",
                  fontSize: 13,
                  fontWeight: 600,
                  borderRadius: 6,
                  border: "none",
                  background: "#2563eb",
                  color: "#fff",
                  cursor: isGpsLoading ? "not-allowed" : "pointer",
                }}
                disabled={isGpsLoading}
                onClick={onRequestGpsLocation}
              >
                {isGpsLoading ? t("attendance.face.gps.detecting") : t("attendance.face.gps.retryAcquire")}
              </button>
              {fallbackButton}
              <span style={{ fontSize: 12, fontWeight: 700, color: "#1d4ed8" }}>
                {t("attendance.face.gps.keepScreenOpen")}{" "}
                <SpeakButton labelKey="attendance.face.gps.keepScreenOpen" />
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
