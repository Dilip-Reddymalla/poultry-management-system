import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { Farm } from "../../api/types.js";
import { Dialog } from "../../components/Dialog.js";
import { Button, TextField } from "../../components/ui.js";
import { SpeakButton } from "../../components/SpeakButton.js";
import { useResource } from "../../hooks/useResource.js";
import { fetchFarms, exportAttendanceUrl, type ExportAttendanceQuery } from "../../api/resources.js";
import { todayInputValue } from "../../lib/display.js";
import {
  getLastSelectedFarmId,
} from "../../lib/farm-selection.js";


export function ExportAttendanceDialog({
  onClose,
}: {
  onClose: () => void;
}): React.ReactElement {
  const { t } = useTranslation();
  const [scope, setScope] = useState<"employees" | "workers" | "all">("all");
  const [dateMode, setDateMode] = useState<"day" | "range">("day");
  const [date, setDate] = useState(todayInputValue());
  const [from, setFrom] = useState(todayInputValue());
  const [to, setTo] = useState(todayInputValue());
  const [farmId, setFarmId] = useState(() => getLastSelectedFarmId() || "");

  const farms = useResource<Farm[]>("farms:picker", () => fetchFarms());

  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    const query: ExportAttendanceQuery = {
      scope,
      ...(farmId !== "" ? { farmId } : {}),
      ...(dateMode === "day" ? { date } : { from, to }),
    };

    setDownloading(true);
    setError(null);
    try {
      // Fetch with credentials so the session cookie is sent (works on the
      // cross-origin API path), then hand the bytes to the browser as a
      // download. This also surfaces failures instead of silently navigating.
      const res = await fetch(exportAttendanceUrl(query), {
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error(`Export failed (HTTP ${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `attendance_export_${Date.now()}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onClose();
    } catch {
      setError(t("attendance.export.failed"));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog
      title={t("attendance.export.title")}
      description={
        <span className="dialog__description-inline">
          {t("attendance.export.description")} <SpeakButton labelKey="attendance.export.description" />
        </span>
      }
      onClose={onClose}
    >
      <form className="dialog__form" onSubmit={handleSubmit} noValidate>
        <div className="field-row">
          <span className="label">
            {t("attendance.export.scope")} <SpeakButton labelKey="attendance.export.scope" />
          </span>
          <select className="input select" value={scope} onChange={(e) => setScope(e.target.value as any)}>
            <option value="all">{t("attendance.export.allPeople")}</option>
            <option value="employees">{t("attendance.export.employeesOnly")}</option>
            <option value="workers">{t("attendance.export.workersOnly")}</option>
          </select>
        </div>

        <div className="field-row">
          <span className="label">
            {t("attendance.export.dateFilter")}{" "}
            <SpeakButton labelKey="attendance.export.dateFilter" />
          </span>
          <select className="input select" value={dateMode} onChange={(e) => setDateMode(e.target.value as any)}>
            <option value="day">{t("attendance.export.specificDay")}</option>
            <option value="range">{t("attendance.export.dateRange")}</option>
          </select>
        </div>

        {dateMode === "day" ? (
          <TextField
            id="export-date"
            label={t("attendance.export.date")}
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        ) : (
          <div className="field-row">
            <TextField
              id="export-from"
              label={t("attendance.export.from")}
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
            <TextField
              id="export-to"
              label={t("attendance.export.to")}
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </div>
        )}

        <div className="field-row">
          <span className="label">
            {t("attendance.export.farmOptional")}{" "}
            <SpeakButton labelKey="attendance.export.farmOptional" />
          </span>
          <select className="input select" value={farmId} onChange={(e) => setFarmId(e.target.value)}>
            <option value="">{t("attendance.export.allFarms")}</option>
            {(farms.data ?? []).map((farm) => (
              <option key={farm.id} value={farm.id}>
                {farm.code} — {farm.name}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <p
            style={{ color: "#dc2626", fontSize: 13, margin: "0 0 8px" }}
            role="alert"
          >
            {error}
          </p>
        )}

        <div className="dialog__footer">
          <Button type="button" variant="ghost" onClick={onClose} disabled={downloading}>
            {t("attendance.export.cancel")}
          </Button>
          <Button type="submit" variant="primary" busy={downloading}>
            {downloading ? t("attendance.export.exporting") : t("attendance.export.exportExcel")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
