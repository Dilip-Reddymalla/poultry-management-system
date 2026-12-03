import { useState } from "react";

import { ApiError } from "../../api/client.js";
import {
  createAttendanceWithOffline,
  fetchEmployees,
  fetchFarms,
  fetchSheds,
  fetchWorkers,
  fetchMarkedPersonIds,
  type AttendanceInput,
  type AttendanceSaveResult,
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
import { useAuth } from "../../auth/use-auth.js";
import { useTranslation } from "react-i18next";
import { getCurrentShift } from "../../lib/shift-timing.js";
import {
  getLastSelectedFarmId,
  setLastSelectedFarmId,
} from "../../lib/farm-selection.js";
import {
  setLastSelectedShedId,
  useLastShedPreference,
} from "../../lib/shed-selection.js";
import { Dialog } from "../../components/Dialog.js";
import {
  Button,
  FormAlert,
  SelectField,
  Spinner,
  TextField,
} from "../../components/ui.js";
import { useResource } from "../../hooks/useResource.js";
import { useGeolocation } from "../../hooks/useGeolocation.js";
import { StatusChoice } from "./StatusChoice.js";
import { ShiftChoice } from "./ShiftChoice.js";
import { LocationStatusAlert } from "./LocationStatusAlert.js";
import { SpeakButton } from "../../components/SpeakButton.js";

interface AttendanceEntryDialogProps {
  defaultDate: string;
  defaultFarmId?: string | null;
  onClose: () => void;
  onSaved: (record: AttendanceSaveResult) => void;
}

const PERSON_TABS: { type: PersonType; label: string }[] = [
  { type: "EMPLOYEE", label: "Employee" },
  { type: "WORKER", label: "Worker" },
];

export function AttendanceEntryDialog({
  defaultDate,
  defaultFarmId,
  onClose,
  onSaved,
}: AttendanceEntryDialogProps): React.ReactElement {
  const { user } = useAuth();
  const { t } = useTranslation();
  const pickFarm =
    user?.scope.level === "COMPANY" || user?.scope.level === "GLOBAL";

  const [date, setDate] = useState(defaultDate);
  const [shift, setShift] = useState<Shift>(() => getCurrentShift());
  const [personType, setPersonType] = useState<PersonType>("EMPLOYEE");
  const [chosenFarmId, setChosenFarmId] = useState(
    defaultFarmId || getLastSelectedFarmId() || "",
  );
  const [personId, setPersonId] = useState("");
  const [status, setStatus] = useState<AttendanceStatus>("PRESENT");
  const [notes, setNotes] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<ApiError | null>(null);
  const [missingPerson, setMissingPerson] = useState(false);
  const [busy, setBusy] = useState(false);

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

  const farms = useResource<Farm[]>("farms:picker", () => fetchFarms());
  const farmOptions = farms.data ?? [];
  const soleFarmId = farmOptions.length === 1 ? farmOptions[0]!.id : "";
  const farmId = chosenFarmId || soleFarmId;

  const sheds = useResource<Shed[]>(
    `sheds:picker:${farmId}`,
    () => fetchSheds({ farmId }),
    { enabled: farmId !== "" }
  );

  const { shedId, setShedId } = useLastShedPreference(
    farmId,
    sheds.data ?? [],
  );

  const markedIds = useResource(
    `marked-ids:${date}:${shift}:${farmId}`,
    (signal) => fetchMarkedPersonIds({ date, shift, farmId }, signal),
    { enabled: farmId !== "" && date !== "" && shift !== undefined }
  );

  const employees = useResource<EmployeeListResult>(
    `entry-employees:${farmId}:${search}`,
    (signal) =>
      fetchEmployees(
        { farmId, status: "ACTIVE", search, limit: 100, page: 1 },
        signal,
      ),
    { enabled: personType === "EMPLOYEE" && farmId !== "" },
  );

  const workers = useResource<WorkerListResult>(
    `entry-workers:${farmId}:${search}`,
    (signal) =>
      fetchWorkers({ farmId, status: "ACTIVE", search, limit: 100, page: 1 }, signal),
    { enabled: personType === "WORKER" && farmId !== "" },
  );

  const peopleLoading =
    (personType === "EMPLOYEE" ? employees.loading : workers.loading) || markedIds.loading;
  
  const peopleError =
    personType === "EMPLOYEE" ? employees.error : workers.error;
  
  const markedEmployeeSet = new Set(markedIds.data?.employeeIds ?? []);
  const markedWorkerSet = new Set(markedIds.data?.workerIds ?? []);

  const people =
    personType === "EMPLOYEE"
      ? (employees.data?.employees ?? [])
          .filter(p => !markedEmployeeSet.has(p.id))
          .map((p) => ({
            id: p.id,
            label: `${p.name} · ${p.employeeId}`,
          }))
      : (workers.data?.workers ?? [])
          .filter(p => !markedWorkerSet.has(p.id))
          .map((p) => ({
            id: p.id,
            label: `${p.name} · ${p.workerId}`,
          }));

  function switchType(next: PersonType): void {
    setPersonType(next);
    setPersonId("");
    setMissingPerson(false);
  }

  async function handleSubmit(event: React.FormEvent): Promise<void> {
    event.preventDefault();

    if (personId === "") {
      setMissingPerson(true);
      return;
    }

    if (latitude === null || longitude === null || (latitude === 0 && longitude === 0)) {
      setError(
        new ApiError(
          0,
          t("attendance.entry.locationBlocked"),
        ),
      );
      return;
    }

    setBusy(true);
    setError(null);

    const payload: AttendanceInput = {
      date,
      shift,
      status,
      latitude,
      longitude,
      locationSource,
      accuracy: accuracy ?? undefined,
      ipAddress: ipAddress ?? undefined,
      ...(shedId !== "" ? { shedId } : {}),
      ...(personType === "EMPLOYEE"
        ? { employeeId: personId }
        : { workerId: personId }),
      ...(notes.trim() !== "" && { notes: notes.trim() }),
    };

    try {
      const saved = await createAttendanceWithOffline(payload);
      if (farmId) {
        setLastSelectedFarmId(farmId);
      }
      if (farmId) {
        setLastSelectedShedId(shedId, farmId);
      }
      onSaved(saved);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught
          : new ApiError(0, t("attendance.entry.somethingWrong")),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      title={t("attendance.recordAttendance")}
      description={
        <span className="dialog__description-inline">
          {t("attendance.entry.description")} <SpeakButton labelKey="attendance.entry.description" />
        </span>
      }
      onClose={onClose}
    >
      <form className="dialog__form" onSubmit={handleSubmit} noValidate>
        <FormAlert error={error} />
        {farms.error ? <FormAlert error={farms.error} /> : null}
        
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

        <TextField
          id="attendance-date"
          label={t("attendance.date")}
          type="date"
          required
          value={date}
          errors={error?.fieldErrors?.date}
          onChange={(event) => {
            setDate(event.target.value);
            setPersonId("");
          }}
        />

        <ShiftChoice 
          value={shift} 
          onChange={(v) => { setShift(v); setPersonId(""); }} 
          errors={error?.fieldErrors?.shift} 
          compact
        />

        {pickFarm && !soleFarmId ? (
          farms.loading ? (
            <p className="field__hint">
              <Spinner label={t("attendance.entry.loadingFarms")} /> {t("attendance.entry.loadingFarms")} <SpeakButton labelKey="attendance.entry.loadingFarms" />
            </p>
          ) : (
            <SelectField
              id="attendance-farm"
              label={t("common.farm")}
              required
              value={farmId}
              hint={t("attendance.entry.pickFarmHint")}
              onChange={(event) => {
                const val = event.target.value;
                setChosenFarmId(val);
                if (val) setLastSelectedFarmId(val);
                setPersonId("");
              }}
            >
              <option value="">{t("attendance.entry.selectFarm")}</option>
              {farmOptions.map((farm) => (
                <option key={farm.id} value={farm.id}>
                  {farm.code} — {farm.name}
                </option>
              ))}
            </SelectField>
          )
        ) : null}

        <SelectField
          id="attendance-shed"
          label={t("attendance.shed")}
          value={shedId}
          hint={t("attendance.entry.shedHint")}
          disabled={farmId === "" || sheds.loading}
          onChange={(event) => setShedId(event.target.value)}
        >
          <option value="">{t("attendance.entry.noSpecificShed")}</option>
          {(sheds.data ?? [])
            .filter((s) => s.status !== "INACTIVE")
            .map((shed) => (
            <option key={shed.id} value={shed.id}>
              {shed.number.toLowerCase().includes("ac room")
                ? t("attendance.acRoom")
                : shed.number.toLowerCase().startsWith("shed")
                ? shed.number.replace("-", " ")
                : t("attendance.shedNumber", { number: shed.number })}
              {shed.status === "OCCUPIED" ? t("attendance.entry.occupied") : ""}
            </option>
          ))}
        </SelectField>

        <div className="field">
          <span className="field__label">
            {t("attendance.person")} <SpeakButton labelKey="attendance.person" />
          </span>
          <div className="segmented" role="group" aria-label={t("attendance.entry.personTypeAria")}>
            {PERSON_TABS.map((tab) => (
              <button
                key={tab.type}
                type="button"
                className={
                  personType === tab.type
                    ? "segmented__item segmented__item--active"
                    : "segmented__item"
                }
                aria-pressed={personType === tab.type}
                onClick={() => {
                  switchType(tab.type);
                }}
              >
                {tab.type === "EMPLOYEE" ? t("attendance.employee") : t("attendance.worker")}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label className="field__label" htmlFor="attendance-search">
            {t("attendance.entry.searchPerson")} <SpeakButton labelKey="attendance.entry.searchPerson" />
          </label>
          <input
            id="attendance-search"
            className="input"
            value={search}
            placeholder={t("attendance.entry.typeNameOrCode")}
            disabled={farmId === ""}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        {peopleError ? <FormAlert error={peopleError} /> : null}

        {peopleLoading ? (
          <p className="field__hint">
            <Spinner label={t("attendance.entry.loadingPeopleLabel")} /> {t("attendance.entry.loadingPeople", { type: personType === "EMPLOYEE" ? t("attendance.employee") : t("attendance.worker") })}
          </p>
        ) : (
          <SelectField
            id="attendance-person"
            label={personType === "EMPLOYEE" ? t("attendance.employee") : t("attendance.worker")}
            required
            value={personId}
            errors={
              missingPerson
                ? [t("attendance.entry.pickWho")]
                : (error?.fieldErrors?.employeeId ??
                  error?.fieldErrors?.workerId)
            }
            hint={
              farmId === ""
                ? t("attendance.entry.chooseFarmFirst")
                : people.length === 0
                  ? t("attendance.entry.noPeopleMatch")
                  : undefined
            }
            disabled={farmId === "" || people.length === 0}
            onChange={(event) => {
              setPersonId(event.target.value);
              setMissingPerson(false);
            }}
          >
            <option value="">
              {t("attendance.entry.selectPerson", { type: personType === "EMPLOYEE" ? t("attendance.employee") : t("attendance.worker") })}
            </option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.label}
              </option>
            ))}
          </SelectField>
        )}

        <StatusChoice
          value={status}
          onChange={setStatus}
          errors={error?.fieldErrors?.status}
          compact
        />

        <div className="field">
          <label className="field__label" htmlFor="attendance-notes">
            {t("attendance.entry.notes")} <SpeakButton labelKey="attendance.entry.notes" />
          </label>
          <input
            id="attendance-notes"
            className="input"
            value={notes}
            aria-invalid={error?.fieldErrors?.notes ? true : undefined}
            aria-describedby={error?.fieldErrors?.notes ? "attendance-notes-error" : undefined}
            onChange={(event) => {
              setNotes(event.target.value);
            }}
          />
          {error?.fieldErrors?.notes ? (
            <p className="field__error" id="attendance-notes-error">
              {error.fieldErrors.notes[0]}
            </p>
          ) : (
            <p className="field__hint">
              {t("attendance.entry.notesHint")} <SpeakButton labelKey="attendance.entry.notesHint" />
            </p>
          )}
        </div>

        <div className="dialog__footer">
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button
            type="submit"
            variant="primary"
            busy={busy || locationLoading}
            disabled={busy || locationLoading || latitude === null || longitude === null || (latitude === 0 && longitude === 0)}
          >
            {t("attendance.entry.saveRecord")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
