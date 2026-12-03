import { useState } from "react";
import {
  fetchEmployees,
  fetchWorkers,
  bulkCreateAttendanceWithOffline,
  fetchSheds,
  fetchFarms,
  fetchMarkedPersonIds,
  type EmployeeListResult,
  type WorkerListResult,
} from "../../api/resources.js";
import type {
  AttendanceStatus,
  Farm,
  Shed,
  Shift,
  PersonType,
} from "../../api/types.js";
import { ATTENDANCE_STATUSES } from "../../api/types.js";
import { Button, Spinner } from "../../components/ui.js";
import { Dialog } from "../../components/Dialog.js";
import { useToast } from "../../components/use-toast.js";
import { ApiError } from "../../api/client.js";
import { friendlyErrorMessage } from "../../lib/friendly-error.js";
import { useResource } from "../../hooks/useResource.js";
import { useGeolocation } from "../../hooks/useGeolocation.js";
import { statusLabel } from "../../lib/display.js";
import { getCurrentShift } from "../../lib/shift-timing.js";
import { useAuth } from "../../auth/use-auth.js";
import { useTranslation } from "react-i18next";
import {
  getLastSelectedFarmId,
} from "../../lib/farm-selection.js";
import {
  setLastSelectedShedId,
  useLastShedPreference,
} from "../../lib/shed-selection.js";

import { ShiftChoice } from "./ShiftChoice.js";
import { LocationStatusAlert } from "./LocationStatusAlert.js";
import { AttendanceAvatar } from "./AttendanceAvatar.js";
import { SpeakButton } from "../../components/SpeakButton.js";

interface BulkAttendanceDialogProps {
  defaultDate: string;
  defaultFarmId: string | null;
  onClose: () => void;
  onSaved: () => void;
}

export function BulkAttendanceDialog({
  defaultDate,
  defaultFarmId,
  onClose,
  onSaved,
}: BulkAttendanceDialogProps): React.ReactElement {
  const { user } = useAuth();
  const { notify } = useToast();
  const { t } = useTranslation();
  const showFarm = user?.scope.level === "COMPANY" || user?.scope.level === "GLOBAL";

  const [date, setDate] = useState(defaultDate);
  const [shift, setShift] = useState<Shift>(() => getCurrentShift());
  const [chosenFarmId, setChosenFarmId] = useState(
    defaultFarmId || getLastSelectedFarmId() || "",
  );
  const [status, setStatus] = useState<AttendanceStatus>("PRESENT");
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [personType, setPersonType] = useState<PersonType>("EMPLOYEE");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const {
    latitude,
    longitude,
    accuracy,
    locationSource,
    ipAddress,
    ipFallbackActive,
    canUseFallback,
    error: locationError,
    loading: locationLoading,
    retry: retryGps,
    useFallbackLocation,
  } = useGeolocation();

  const farms = useResource<Farm[]>("farms:picker", () => fetchFarms(), {
    enabled: showFarm,
  });
  const farmOptions = farms.data ?? [];
  const soleFarmId = farmOptions.length === 1 ? farmOptions[0]!.id : "";
  const farmId = chosenFarmId || defaultFarmId || soleFarmId || (user?.scope.farmId ?? "");

  const sheds = useResource<Shed[]>(
    `sheds:picker:${farmId}`,
    () => fetchSheds(farmId ? { farmId } : {})
  );

  const { shedId, setShedId } = useLastShedPreference(
    farmId,
    sheds.data ?? [],
  );

  const markedIds = useResource(
    `marked-ids:${date}:${shift}:${farmId}`,
    (signal) => fetchMarkedPersonIds(farmId ? { date, shift, farmId } : ({ date, shift } as any), signal),
    { enabled: date !== "" && shift !== undefined }
  );

  const trimmedSearch = search.trim();

  const employees = useResource<EmployeeListResult>(
    `employees:bulk:${farmId}:${trimmedSearch}:${personType}`,
    (signal) =>
      fetchEmployees(
        {
          ...(farmId ? { farmId } : {}),
          status: "ACTIVE",
          ...(trimmedSearch ? { search: trimmedSearch } : {}),
          limit: 100,
        },
        signal,
      ),
    { enabled: personType === "EMPLOYEE" }
  );

  const workers = useResource<WorkerListResult>(
    `workers:bulk:${farmId}:${trimmedSearch}:${personType}`,
    (signal) =>
      fetchWorkers(
        {
          ...(farmId ? { farmId } : {}),
          status: "ACTIVE",
          ...(trimmedSearch ? { search: trimmedSearch } : {}),
          limit: 100,
        },
        signal,
      ),
    { enabled: personType === "WORKER" }
  );


  const markedEmployeeSet = new Set(markedIds.data?.employeeIds ?? []);
  const markedWorkerSet = new Set(markedIds.data?.workerIds ?? []);

  // Isolate people strictly by the selected personType so Employees and Workers are never mixed
  const currentPeople =
    personType === "EMPLOYEE"
      ? (employees.data?.employees || [])
          .filter((e) => !markedEmployeeSet.has(e.id))
          .map((e) => ({
            type: "EMPLOYEE" as const,
            id: e.id,
            name: e.name,
            code: e.employeeId ?? "—",
            phone: e.phone,
            photoUrl: e.photoUrl,
          }))
      : (workers.data?.workers || [])
          .filter((w) => !markedWorkerSet.has(w.id))
          .map((w) => ({
            type: "WORKER" as const,
            id: w.id,
            name: w.name,
            code: w.workerId ?? "—",
            phone: w.phone,
            photoUrl: w.photoUrl,
          }));

  // Client-side search filtering for instant responsive UI
  const searchLower = trimmedSearch.toLowerCase();
  const displayedPeople = searchLower
    ? currentPeople.filter(
        (p) =>
          p.name.toLowerCase().includes(searchLower) ||
          p.code.toLowerCase().includes(searchLower) ||
          (p.phone && p.phone.toLowerCase().includes(searchLower))
      )
    : currentPeople;

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(displayedPeople.map((p) => p.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleSelect = (id: string, checked: boolean) => {
    const newSet = new Set(selectedIds);
    if (checked) newSet.add(id);
    else newSet.delete(id);
    setSelectedIds(newSet);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (selectedIds.size === 0) return;

    if (latitude === null || longitude === null || (latitude === 0 && longitude === 0)) {
      notify(
        "error",
        t("attendance.bulk.locationBlocked"),
      );
      return;
    }

    setSaving(true);
    try {
      const records = Array.from(selectedIds).map((id) => {
        const person =
          displayedPeople.find((p) => p.id === id) ||
          currentPeople.find((p) => p.id === id)!;
        return {
          date,
          shift,
          ...(shedId ? { shedId } : {}),
          status,
          latitude,
          longitude,
          locationSource,
          accuracy: accuracy ?? undefined,
          ipAddress: ipAddress ?? undefined,
          ...(person.type === "EMPLOYEE" ? { employeeId: person.id } : { workerId: person.id }),
        };
      });

      const saved = await bulkCreateAttendanceWithOffline({ records });

      if (farmId) {
        setLastSelectedShedId(shedId, farmId);
      }

      if (saved.queued) {
        notify(
          "success",
          t("attendance.bulk.savedOffline", { count: records.length }),
        );
        setSaving(false);
        onSaved();
        return;
      }

      const response = saved.response;

      const fulfilled = response.results.filter((r) => r.status === "fulfilled").length;
      const rejected = response.results.filter((r) => r.status === "rejected").length;

      if (rejected > 0) {
        if (fulfilled > 0) {
          notify(
            "error",
            t("attendance.bulk.partialFailure", { fulfilled, rejected })
          );
        } else {
          notify("error", t("attendance.bulk.saveFailed"));
        }
      } else {
        notify("success", t("attendance.bulk.successMarked", { count: fulfilled }));
      }
      onSaved();
    } catch (err: unknown) {
      const message = err instanceof ApiError ? friendlyErrorMessage(err, t) : t("attendance.bulk.saveBulkFailed");
      notify("error", message);
      setSaving(false);
    }
  };

  const isLoading =
    (personType === "EMPLOYEE" ? employees.loading : workers.loading) || markedIds.loading;

  return (
    <Dialog
      title={t("attendance.bulk.title")}
      description={
        <span className="dialog__description-inline">
          {t("attendance.bulk.description")} <SpeakButton labelKey="attendance.bulk.description" />
        </span>
      }
      onClose={onClose}
    >
      <form className="stack" onSubmit={handleSubmit}>
        <LocationStatusAlert
          latitude={latitude}
          longitude={longitude}
          accuracy={accuracy}
          locationSource={locationSource}
          ipAddress={ipAddress}
          ipFallbackActive={ipFallbackActive}
          canUseFallback={canUseFallback}
          loading={locationLoading}
          error={locationError}
          onRetry={retryGps}
          onUseFallback={useFallbackLocation}
          simple
        />

        <div className="filters">
          <div className="filters__field">
            <span className="field__label">
              {t("attendance.bulk.date")} <SpeakButton labelKey="attendance.bulk.date" />
            </span>
            <input
              type="date"
              className="input"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setSelectedIds(new Set());
              }}
              required
            />
          </div>
          {showFarm && !soleFarmId && (
            <div className="filters__field">
              <span className="field__label">
                {t("attendance.bulk.farm")} <SpeakButton labelKey="attendance.bulk.farm" />
              </span>
              <select
                className="input select"
                value={farmId}
                onChange={(e) => {
                  setChosenFarmId(e.target.value);
                  setShedId("");
                  setSelectedIds(new Set());
                }}
                required
              >
                <option value="">{t("attendance.bulk.selectFarm")}</option>
                {farms.data?.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="filters__field">
            <span className="field__label">
              {t("attendance.bulk.shedLocation")}{" "}
              <SpeakButton labelKey="attendance.bulk.shedLocation" />
            </span>
            <select className="input select" value={shedId} onChange={(e) => setShedId(e.target.value)}>
              <option value="">{t("attendance.bulk.noSpecificShed")}</option>
              {sheds.data
                ?.filter((s) => s.status !== "INACTIVE")
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.number.toLowerCase().includes("ac room")
                      ? t("attendance.acRoom")
                      : s.number.toLowerCase().startsWith("shed")
                      ? s.number.replace("-", " ")
                      : t("attendance.shedNumber", { number: s.number })}
                    {s.status === "OCCUPIED" ? t("attendance.bulk.occupied") : ""}
                  </option>
                ))}
            </select>
          </div>
        </div>

        <ShiftChoice
          value={shift}
          onChange={(v) => {
            setShift(v);
            setSelectedIds(new Set());
          }}
          compact
        />

        <div className="field">
          <span className="field__label">
            {t("attendance.bulk.personType")} <SpeakButton labelKey="attendance.bulk.personType" />
          </span>
          <div className="segmented" role="group" aria-label={t("attendance.bulk.personType")}>
            <button
              type="button"
              className={personType === "EMPLOYEE" ? "segmented__item segmented__item--active" : "segmented__item"}
              aria-pressed={personType === "EMPLOYEE"}
              onClick={() => {
                setPersonType("EMPLOYEE");
                setSelectedIds(new Set());
              }}
            >
              {t("attendance.bulk.employees")}
            </button>
            <button
              type="button"
              className={personType === "WORKER" ? "segmented__item segmented__item--active" : "segmented__item"}
              aria-pressed={personType === "WORKER"}
              onClick={() => {
                setPersonType("WORKER");
                setSelectedIds(new Set());
              }}
            >
              {t("attendance.bulk.workers")}
            </button>
          </div>
        </div>
        <div>
          <span className="field__label">{t("attendance.bulk.search")}</span>{" "}
          <SpeakButton labelKey="attendance.bulk.search" />
          <input
            type="text"
            className="input"
            placeholder={t("attendance.bulk.searchPlaceholder")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div>
          <span className="field__label">{t("attendance.bulk.statusToApply")}</span>{" "}
          <SpeakButton labelKey="attendance.bulk.statusToApply" />
          <select
            className="input select"
            value={status}
            onChange={(e) => setStatus(e.target.value as AttendanceStatus)}
          >
            {ATTENDANCE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {statusLabel(s)}
              </option>
            ))}
          </select>
        </div>

        <div
          className="panel__pad"
          style={{
            maxHeight: "300px",
            overflowY: "auto",
            border: "1px solid var(--border-subtle)",
            marginTop: "1rem",
          }}
        >
          {isLoading ? (
            <p>
              <Spinner label={t("attendance.bulk.title")} /> {t("attendance.bulk.loadingPeople", { type: personType === "EMPLOYEE" ? t("attendance.bulk.typeEmployees") : t("attendance.bulk.typeWorkers") })}
            </p>
          ) : displayedPeople.length === 0 ? (
            <p>
              {trimmedSearch
                ? t("attendance.bulk.noMatch", { type: personType === "EMPLOYEE" ? t("attendance.bulk.typeEmployees") : t("attendance.bulk.typeWorkers"), query: trimmedSearch })
                : t("attendance.bulk.noAvailable", { type: personType === "EMPLOYEE" ? t("attendance.bulk.typeEmployees") : t("attendance.bulk.typeWorkers") })}
            </p>
          ) : (
            <ul className="bulk-people" style={{ listStyle: "none", margin: 0, padding: 0 }}>
              <li
                className="bulk-people__row bulk-people__row--head"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.6rem",
                  padding: "0.35rem 0.5rem",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  color: "var(--ink-soft)",
                  textTransform: "uppercase",
                  letterSpacing: "0.04em",
                }}
              >
                <input
                  type="checkbox"
                  checked={
                    displayedPeople.length > 0 &&
                    displayedPeople.every((p) => selectedIds.has(p.id))
                  }
                  onChange={(e) => handleSelectAll(e.target.checked)}
                  aria-label={t("attendance.bulk.selectAll")}
                  style={{ margin: 0, accentColor: "var(--moss)" }}
                />
                <span>{t("attendance.bulk.selectAll")} <SpeakButton labelKey="attendance.bulk.selectAll" /></span>
              </li>
              {displayedPeople.map((person) => {
                const selected = selectedIds.has(person.id);
                return (
                  <li
                    key={person.id}
                    onClick={() => handleSelect(person.id, !selected)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.6rem",
                      padding: "0.4rem 0.5rem",
                      borderRadius: "var(--radius-sm, 6px)",
                      cursor: "pointer",
                      background: selected ? "var(--moss-soft)" : "transparent",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={(e) => {
                        e.stopPropagation();
                        handleSelect(person.id, e.target.checked);
                      }}
                      style={{ margin: 0, accentColor: "var(--moss)" }}
                    />
                    <AttendanceAvatar
                      photoUrl={person.photoUrl}
                      name={person.name}
                      type={person.type}
                      size={36}
                      noPreview
                    />
                    <span style={{ flex: 1, minWidth: 0, overflow: "hidden" }}>
                      <span style={{ display: "block", fontWeight: 600, fontSize: "0.9rem", lineHeight: 1.2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {person.name}
                      </span>
                      <span style={{ display: "block", fontSize: "0.78rem", color: "var(--ink-soft)", marginTop: 1 }}>
                        {person.code}
                        {person.phone ? ` · ${person.phone}` : ""}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="dialog__actions" style={{ marginTop: "1.5rem" }}>
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            {t("common.cancel")}
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={
              saving ||
              selectedIds.size === 0 ||
              latitude === null ||
              longitude === null ||
              (latitude === 0 && longitude === 0) ||
              locationLoading
            }
          >
            {saving ? t("attendance.bulk.saving") : t("attendance.bulk.markSelected", { count: selectedIds.size })}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
