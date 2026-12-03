import { useState } from "react";
import { useTranslation } from "react-i18next";

import { ApiError } from "../../api/client.js";
import {
  createFarm,
  fetchCompanies,
  updateFarm,
} from "../../api/resources.js";
import type { Company, Farm } from "../../api/types.js";
import { Dialog } from "../../components/Dialog.js";
import { SpeakButton } from "../../components/SpeakButton.js";
import {
  Button,
  FormAlert,
  SelectField,
  Spinner,
  TextField,
} from "../../components/ui.js";
import { useResource } from "../../hooks/useResource.js";

interface FarmFormDialogProps {
  /** Null means create. */
  farm: Farm | null;
  onClose: () => void;
  onSaved: (farm: Farm, mode: "created" | "updated") => void;
}

/** Mounted only while open, so the form starts clean every time. */
export function FarmFormDialog({
  farm,
  onClose,
  onSaved,
}: FarmFormDialogProps): React.ReactElement {
  const { t } = useTranslation();
  const editing = farm !== null;

  // The owning company is fixed at creation, so it is only asked for once.
  const companies = useResource<Company[]>("companies", () => fetchCompanies(), {
    enabled: !editing,
  });

  const [companyId, setCompanyId] = useState(farm?.company.id ?? "");
  const [code, setCode] = useState(farm?.code ?? "");
  const [name, setName] = useState(farm?.name ?? "");
  const [latitude, setLatitude] = useState<string>(
    farm?.latitude !== undefined && farm?.latitude !== null ? String(farm.latitude) : "",
  );
  const [longitude, setLongitude] = useState<string>(
    farm?.longitude !== undefined && farm?.longitude !== null ? String(farm.longitude) : "",
  );
  const [geofenceRadius, setGeofenceRadius] = useState<string>(
    farm?.geofenceRadius !== undefined && farm?.geofenceRadius !== null
      ? String(farm.geofenceRadius)
      : "1000",
  );
  const [autoAbsentEnabled, setAutoAbsentEnabled] = useState(
    farm?.autoAbsentEnabled ?? true,
  );
  const [autoAbsentGraceMinutes, setAutoAbsentGraceMinutes] = useState<string>(
    String(farm?.autoAbsentGraceMinutes ?? 5),
  );
  const [locating, setLocating] = useState(false);
  const [locatingMsg, setLocatingMsg] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);

  function handleDetectLocation(): void {
    if (!navigator.geolocation) {
      setLocatingMsg(t("farms.form.geolocationUnsupported"));
      return;
    }
    setLocating(true);
    setLocatingMsg(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        setLocating(false);
        setLocatingMsg(t("farms.form.gpsCaptured"));
      },
      (err) => {
        setLocating(false);
        setLocatingMsg(t("farms.form.fetchLocationError", { message: err.message }));
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function handleSubmit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError(null);

    const latVal = latitude.trim() ? parseFloat(latitude) : null;
    const lonVal = longitude.trim() ? parseFloat(longitude) : null;
    const geoVal = geofenceRadius.trim() ? parseFloat(geofenceRadius) : 1000;

    const graceVal = autoAbsentGraceMinutes.trim() ? parseInt(autoAbsentGraceMinutes, 10) : 5;

    const payload = {
      code,
      name,
      latitude: latVal,
      longitude: lonVal,
      geofenceRadius: geoVal,
      autoAbsentEnabled,
      autoAbsentGraceMinutes: Number.isNaN(graceVal) ? 5 : Math.max(0, Math.min(360, graceVal)),
    };

    try {
      const saved = editing
        ? await updateFarm(farm.id, payload)
        : await createFarm({ companyId, ...payload });

      onSaved(saved, editing ? "updated" : "created");
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught
          : new ApiError(0, "Something went wrong."),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      title={editing ? t("farms.form.editTitle") : t("farms.form.addTitle")}
      description={
        <span className="dialog__description-inline">
          {editing ? t("farms.form.editDescription") : t("farms.form.addDescription")}{" "}
          <SpeakButton
            labelKey={editing ? "farms.form.editDescription" : "farms.form.addDescription"}
          />
        </span>
      }
      onClose={onClose}
    >
      <form className="dialog__form" onSubmit={handleSubmit} noValidate>
        <FormAlert error={error} />
        {companies.error ? <FormAlert error={companies.error} /> : null}

        {editing ? null : companies.loading ? (
          <p className="field__hint">
            <Spinner label={t("farms.form.loadingCompanies")} /> {t("farms.form.loadingCompanies")}
          </p>
        ) : (
          <SelectField
            id="farm-company"
            label={t("farms.form.company")}
            required
            value={companyId}
            errors={error?.fieldErrors.companyId}
            onChange={(event) => {
              setCompanyId(event.target.value);
            }}
          >
            <option value="">{t("farms.form.selectCompany")}</option>
            {(companies.data ?? []).map((company) => (
              <option key={company.id} value={company.id}>
                {company.code} — {company.name}
              </option>
            ))}
          </SelectField>
        )}

        <TextField
          id="farm-code"
          label={t("farms.detail.farmCode")}
          required
          value={code}
          hint={t("farms.form.codeHint")}
          errors={error?.fieldErrors.code}
          onChange={(event) => {
            setCode(event.target.value);
          }}
        />

        <TextField
          id="farm-name"
          label={t("farms.form.farmName")}
          required
          value={name}
          errors={error?.fieldErrors.name}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />

        <div style={{ marginTop: "1rem", padding: "0.75rem", border: "1px solid var(--border-color, #e2e8f0)", borderRadius: "8px", background: "var(--card-bg, #f8fafc)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
            <span style={{ fontWeight: 600, fontSize: "0.875rem" }}>
              {t("farms.form.geofencingTitle")} <SpeakButton labelKey="farms.form.geofencingTitle" />
            </span>
            <Button
              type="button"
              variant="secondary"
              busy={locating}
              style={{ fontSize: "0.78rem", padding: "0.25rem 0.6rem" }}
              onClick={handleDetectLocation}
            >
              📍 {t("farms.form.detectLocation")}
            </Button>
          </div>
          {locatingMsg ? (
            <p style={{ fontSize: "0.75rem", color: locatingMsg.startsWith("Could") ? "var(--color-danger, #ef4444)" : "var(--color-success, #10b981)", marginBottom: "0.5rem" }}>
              {locatingMsg}
            </p>
          ) : null}

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            <TextField
              id="farm-latitude"
              label={t("farms.form.latitude")}
              type="number"
              step="any"
              value={latitude}
              placeholder={t("farms.form.latPlaceholder")}
              errors={error?.fieldErrors.latitude}
              onChange={(e) => setLatitude(e.target.value)}
            />
            <TextField
              id="farm-longitude"
              label={t("farms.form.longitude")}
              type="number"
              step="any"
              value={longitude}
              placeholder={t("farms.form.lonPlaceholder")}
              errors={error?.fieldErrors.longitude}
              onChange={(e) => setLongitude(e.target.value)}
            />
          </div>

          <div style={{ marginTop: "0.5rem" }}>
            <TextField
              id="farm-geofence"
              label={t("farms.form.geofenceRadius")}
              type="number"
              min={50}
              max={50000}
              value={geofenceRadius}
              hint={t("farms.form.geofenceHint")}
              errors={error?.fieldErrors.geofenceRadius}
              onChange={(e) => setGeofenceRadius(e.target.value)}
            />
          </div>
        </div>

        <div style={{ padding: "0.75rem 0.85rem", border: "1px solid var(--line)", borderRadius: "var(--radius)", background: "var(--surface-sunk)", marginTop: "0.25rem" }}>
          <label style={{ display: "flex", alignItems: "center", gap: "0.6rem", cursor: "pointer", fontWeight: 600, fontSize: "0.85rem" }}>
            <input
              type="checkbox"
              id="farm-auto-absent"
              checked={autoAbsentEnabled}
              onChange={(e) => setAutoAbsentEnabled(e.target.checked)}
              style={{ width: "16px", height: "16px", cursor: "pointer", accentColor: "var(--moss, #2e7d32)" }}
            />
            <span>{t("farms.form.enableAutoAbsent")}</span>
          </label>
          <p className="muted" style={{ fontSize: "0.75rem", marginTop: "0.25rem", marginLeft: "1.6rem", marginBottom: autoAbsentEnabled ? "0.75rem" : 0 }}>
            {t("farms.form.autoAbsentDescription")} <SpeakButton labelKey="farms.form.autoAbsentDescription" />
          </p>

          {autoAbsentEnabled && (
            <div style={{ marginLeft: "1.6rem", marginTop: "0.5rem" }}>
              <TextField
                id="farm-auto-absent-grace"
                label={t("farms.form.graceBuffer")}
                type="number"
                min={0}
                max={360}
                value={autoAbsentGraceMinutes}
                hint={t("farms.form.graceHint")}
                onChange={(e) => setAutoAbsentGraceMinutes(e.target.value)}
              />
            </div>
          )}
        </div>

        <div className="dialog__footer">
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" variant="primary" busy={busy}>
            {editing ? t("farms.form.saveChanges") : t("farms.form.addTitle")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
