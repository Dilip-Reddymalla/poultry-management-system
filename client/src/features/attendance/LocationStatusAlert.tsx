import type React from "react";
import { Button, Spinner } from "../../components/ui.js";
import { useTranslation } from "react-i18next";
import { Globe, MapPin, Wifi } from "lucide-react";
import type { LocationSource } from "../../hooks/useGeolocation.js";
import { SpeakButton } from "../../components/SpeakButton.js";

interface LocationStatusAlertProps {
  latitude: number | null;
  longitude: number | null;
  accuracy?: number | null;
  locationSource?: LocationSource | string;
  ipAddress?: string | null;
  ipFallbackActive?: boolean;
  canUseFallback?: boolean;
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
  onUseFallback?: () => void;
  /**
   * Compact, plain-language mode used in the single/bulk entry modals so field
   * staff see a simple "location ready / getting location / could not get
   * location" status instead of raw coordinates, accuracy and IP-fallback
   * jargon. The GPS requirement and approval flags are unchanged.
   */
  simple?: boolean;
}

/**
 * Geolocation status indicator. In full mode it surfaces the technical detail
 * (coordinates, accuracy, IP fallback source). In `simple` mode it shows a
 * one-line plain-language status that still enforces the same location rules.
 */
export function LocationStatusAlert({
  latitude,
  longitude,
  accuracy,
  locationSource = "GPS_EXACT",
  ipAddress,
  ipFallbackActive,
  canUseFallback,
  loading,
  error,
  onRetry,
  onUseFallback,
  simple = false,
}: LocationStatusAlertProps): React.ReactElement | null {
  const { t } = useTranslation();
  const hasValidLocation = Boolean(
    latitude !== null && longitude !== null && (latitude !== 0 || longitude !== 0),
  );

  // ── Simple mode: one-line plain language ─────────────────────────────
  if (simple) {
    if (loading) {
      return (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "10px 12px",
            background: "#f0f9ff",
            border: "1px solid #bae6fd",
            borderRadius: 8,
            fontSize: 13,
            color: "#0369a1",
            marginBottom: 12,
          }}
        >
          <Spinner label={t("attendance.location.simpleAcquiring")} />
          <span>{t("attendance.location.simpleAcquiring")} <SpeakButton labelKey="attendance.location.simpleAcquiring" /></span>
        </div>
      );
    }

    // IP fallback active (will be flagged for approval)
    if (hasValidLocation && (locationSource === "IP_FALLBACK" || ipFallbackActive)) {
      return (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 8,
            padding: "8px 12px",
            background: "#fffbeb",
            border: "1px solid #fde68a",
            borderRadius: 8,
            fontSize: 13,
            color: "#92400e",
            marginBottom: 12,
          }}
        >
          <span>
            <Globe size={14} style={{ verticalAlign: "middle", marginRight: 4 }} />{" "}
            <strong>{t("attendance.location.simpleFallback")}</strong>{" "}
            {t("attendance.location.simpleFallbackNote")} <SpeakButton labelKey="attendance.location.simpleFallbackNote" />
          </span>
          <SpeakButton labelKey="attendance.location.simpleFallback" />
          {onRetry && (
            <Button
              type="button"
              variant="ghost"
              style={{ padding: "4px 10px", fontSize: 12, background: "#fff", border: "1px solid #f59e0b", color: "#b45309", fontWeight: 600 }}
              onClick={onRetry}
            >
              {t("attendance.location.simpleRetry")}
            </Button>
          )}
        </div>
      );
    }

    // GPS failed — show plain error + retry + optional approximate-location button
    if (!hasValidLocation && (error || canUseFallback)) {
      return (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 8,
            padding: "10px 12px",
            background: "#fef2f2",
            border: "1px solid #fecaca",
            borderRadius: 8,
            fontSize: 13,
            color: "#991b1b",
            marginBottom: 12,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
            <strong>{t("attendance.location.simpleError")}</strong> <SpeakButton labelKey="attendance.location.simpleError" />
            {onRetry && (
              <Button type="button" variant="ghost" style={{ padding: "4px 10px", fontSize: 12, background: "#fff", border: "1px solid #fca5a5", color: "#991b1b", fontWeight: 600 }} onClick={onRetry}>
                {t("attendance.location.simpleRetry")}
              </Button>
            )}
          </div>
          {canUseFallback && onUseFallback && (
            <Button
              type="button"
              variant="ghost"
              style={{ alignSelf: "flex-start", padding: "6px 14px", fontSize: 12, fontWeight: 700, background: "#d97706", color: "#fff", border: "none", borderRadius: 6 }}
              onClick={onUseFallback}
            >
              {t("attendance.location.simpleUseNetwork")}
            </Button>
          )}
        </div>
      );
    }

    // GPS success — plain positive confirmation
    if (hasValidLocation && latitude !== null && longitude !== null) {
      return (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "8px 12px",
            background: "#f0fdf4",
            border: "1px solid #bbf7d0",
            borderRadius: 8,
            fontSize: 13,
            color: "#166534",
            marginBottom: 12,
          }}
        >
          <span>
            <MapPin size={14} style={{ verticalAlign: "middle", marginRight: 4 }} />{" "}
            <strong>{t("attendance.location.simpleOk")}</strong>
          </span>
          <SpeakButton labelKey="attendance.location.simpleOk" />
          {onRetry && (
            <button type="button" style={{ background: "transparent", border: "none", color: "#15803d", fontSize: 12, cursor: "pointer", textDecoration: "underline" }} onClick={onRetry}>
              {t("attendance.location.refresh")}
            </button>
          )}
        </div>
      );
    }

    return null;
  }

  // ── Full mode: original detailed status ───────────────────────────────
  if (loading) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "8px 12px",
          background: "#f0f9ff",
          border: "1px solid #bae6fd",
          borderRadius: 8,
          fontSize: 13,
          color: "#0369a1",
          marginBottom: 12,
        }}
      >
        <Spinner label={t("attendance.location.acquiringGps")} />
        <span>{t("attendance.location.detectingGps")} <SpeakButton labelKey="attendance.location.detectingGps" /></span>
      </div>
    );
  }

  // Priority 2 IP Fallback Active
  if (hasValidLocation && (locationSource === "IP_FALLBACK" || ipFallbackActive)) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          padding: "8px 14px",
          background: "#fffbeb",
          border: "1px solid #fde68a",
          borderRadius: 8,
          fontSize: 12,
          color: "#92400e",
          marginBottom: 12,
        }}
      >
        <div style={{ flex: 1, minWidth: 220 }}>
          <span>
            <Globe size={14} style={{ verticalAlign: "middle", marginRight: 4 }} /> <strong>{t("attendance.location.ipFallbackActive")}</strong> {t("attendance.location.inferredFromNetworkIp")} <SpeakButton labelKey="attendance.location.inferredFromNetworkIp" />{" "}
            {ipAddress ? `(${ipAddress})` : ""}
            {accuracy ? ` (±${Math.round(accuracy > 1000 ? accuracy / 1000 : accuracy)}${accuracy > 1000 ? t("attendance.roster.km") : t("attendance.roster.m")})` : ""}.
          </span>
          <span style={{ display: "block", fontSize: 11, color: "#b45309", marginTop: 2 }}>
            {t("attendance.location.willSubmitApproval")} <SpeakButton labelKey="attendance.location.willSubmitApproval" />
          </span>
          <SpeakButton labelKey="attendance.location.ipFallbackActive" />
        </div>
        {onRetry && (
          <Button
            type="button"
            variant="ghost"
            style={{
              padding: "4px 10px",
              fontSize: 12,
              background: "#fff",
              border: "1px solid #f59e0b",
              color: "#b45309",
              fontWeight: 600,
            }}
            onClick={onRetry}
          >
            {t("attendance.location.retryGps")}
          </Button>
        )}
      </div>
    );
  }

  // GPS failed — show error + Retry GPS + optional "Use IP Fallback" button
  if (!hasValidLocation && (error || canUseFallback)) {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 8,
          padding: "10px 14px",
          background: "#fef2f2",
          border: "1px solid #fecaca",
          borderRadius: 8,
          fontSize: 13,
          color: "#991b1b",
          marginBottom: 12,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div style={{ flex: 1, minWidth: 200 }}>
            <strong>{t("attendance.location.gpsNotAcquired")}</strong> <SpeakButton labelKey="attendance.location.gpsNotAcquired" />
            {error && <span style={{ display: "block", fontSize: 12, marginTop: 2 }}>{error}</span>}
          </div>
          {onRetry && (
            <Button
              type="button"
              variant="ghost"
              style={{
                padding: "4px 10px",
                fontSize: 12,
                background: "#fff",
                border: "1px solid #fca5a5",
                color: "#991b1b",
                fontWeight: 600,
              }}
              onClick={onRetry}
            >
              {t("attendance.location.retryGps")}
            </Button>
          )}
        </div>
        {canUseFallback && onUseFallback && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "8px 12px",
              background: "#fffbeb",
              border: "1px solid #fde68a",
              borderRadius: 6,
            }}
          >
            <div style={{ flex: 1, fontSize: 12, color: "#92400e" }}>
              <strong>{t("attendance.location.cantGetGps")}</strong> <SpeakButton labelKey="attendance.location.cantGetGps" /> {t("attendance.location.useIpInstead")} <SpeakButton labelKey="attendance.location.useIpInstead" />
            </div>
            <Button
              type="button"
              variant="ghost"
              style={{
                padding: "6px 14px",
                fontSize: 12,
                fontWeight: 700,
                background: "#d97706",
                color: "#fff",
                border: "none",
                borderRadius: 6,
                whiteSpace: "nowrap",
              }}
              onClick={onUseFallback}
            >
              {t("attendance.location.useIpFallback")}
            </Button>
          </div>
        )}
      </div>
    );
  }

  // Priority 1 GPS Success (Exact or Network or Cache)
  if (hasValidLocation && latitude !== null && longitude !== null) {
    const isExact = locationSource === "GPS_EXACT";
    const label = isExact
      ? t("attendance.location.gpsVerified")
      : locationSource === "CACHED_GPS"
        ? t("attendance.location.cachedGps")
        : t("attendance.location.networkFix");

    return (
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "6px 12px",
          background: isExact ? "#f0fdf4" : "#fefce8",
          border: isExact ? "1px solid #bbf7d0" : "1px solid #fef08a",
          borderRadius: 8,
          fontSize: 12,
          color: isExact ? "#166534" : "#854d0e",
          marginBottom: 12,
        }}
      >
        <span>
          {isExact ? <MapPin size={14} style={{ verticalAlign: "middle", marginRight: 4 }} /> : <Wifi size={14} style={{ verticalAlign: "middle", marginRight: 4 }} />} <strong>{label}:</strong> {latitude.toFixed(6)}, {longitude.toFixed(6)}
          {accuracy ? ` (±${Math.round(accuracy)}m)` : ""}
        </span>
        <SpeakButton
          labelKey={
            isExact
              ? "attendance.location.gpsVerified"
              : locationSource === "CACHED_GPS"
                ? "attendance.location.cachedGps"
                : "attendance.location.networkFix"
          }
        />
        {onRetry && (
          <button
            type="button"
            style={{
              background: "transparent",
              border: "none",
              color: isExact ? "#15803d" : "#a16207",
              fontSize: 12,
              cursor: "pointer",
              textDecoration: "underline",
            }}
            onClick={onRetry}
          >
            {t("attendance.location.refresh")}
          </button>
        )}
      </div>
    );
  }

  return null;
}
