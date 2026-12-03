import { useState } from "react";
import { useTranslation } from "react-i18next";

import { ApiError } from "../../api/client.js";
import {
  createEmployee,
  fetchDesignations,
  fetchFarms,
  updateEmployee,
  type EmployeeInput,
} from "../../api/resources.js";
import type { Designation, Employee, Farm } from "../../api/types.js";
import { Dialog } from "../../components/Dialog.js";
import { CameraPhotoInput } from "../../components/CameraPhotoInput.js";
import { SpeakButton } from "../../components/SpeakButton.js";
import { PhoneField } from "../../components/PhoneField.js";
import {
  Button,
  FormAlert,
  SelectField,
  Spinner,
  TextField,
} from "../../components/ui.js";
import { useResource } from "../../hooks/useResource.js";
import { toDateInputValue } from "../../lib/display.js";
import {
  getLastSelectedFarmId,
  setLastSelectedFarmId,
} from "../../lib/farm-selection.js";

interface FormState {
  employeeId?: string;
  name: string;
  farmId: string;
  designationId: string;
  phone: string;
  photoUrl: string;
  joiningDate: string;
}

function initialState(employee: Employee | null, defaultFarmId?: string): FormState {
  return {
    employeeId: employee?.employeeId ?? "",
    name: employee?.name ?? "",
    farmId: employee?.farm.id ?? defaultFarmId ?? getLastSelectedFarmId() ?? "",
    designationId: employee?.designation.id ?? "",
    phone: employee?.phone ?? "",
    photoUrl: employee?.photoUrl ?? "",
    joiningDate: toDateInputValue(employee?.joiningDate ?? null),
  };
}

interface EmployeeFormDialogProps {
  /** Null means create. */
  employee: Employee | null;
  designations: Designation[];
  designationsError: ApiError | null;
  defaultFarmId?: string | undefined;
  onClose: () => void;
  onSaved: (employee: Employee, mode: "created" | "updated") => void;
}

/** Mounted only while open, so the form starts clean every time. */
export function EmployeeFormDialog({
  employee,
  designations,
  designationsError,
  defaultFarmId,
  onClose,
  onSaved,
}: EmployeeFormDialogProps): React.ReactElement {
  const { t } = useTranslation();
  const editing = employee !== null;

  const [form, setForm] = useState<FormState>(() =>
    initialState(employee, defaultFarmId),
  );
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);

  // A farm is permanent once set, so it is only chosen at creation. fetchFarms is
  // scope-limited on the server: a farm user gets exactly their own farm back, so
  // the list never leaks and collapses to a single locked choice for them.
  const farms = useResource<Farm[]>("farms:picker", () => fetchFarms(), {
    enabled: !editing,
  });

  const farmOptions = farms.data ?? [];
  const soleFarmId = farmOptions.length === 1 ? farmOptions[0]!.id : "";
  const effectiveFarmId = editing ? (employee?.farm?.id ?? "") : (form.farmId || soleFarmId);

  // Dynamically load active designations for the selected farm so disabled roles cannot be assigned
  const farmDesignations = useResource<Designation[]>(
    `designations:farm:${effectiveFarmId || "none"}`,
    () => (effectiveFarmId ? fetchDesignations(effectiveFarmId) : Promise.resolve([])),
    { enabled: Boolean(effectiveFarmId) },
  );

  const availableDesignations = effectiveFarmId
    ? (farmDesignations.data ?? [])
    : designations;

  function handleFarmChange(event: React.ChangeEvent<HTMLSelectElement>): void {
    const nextFarmId = event.target.value;
    if (nextFarmId) {
      setLastSelectedFarmId(nextFarmId);
    }
    setForm((current) => ({
      ...current,
      farmId: nextFarmId,
      designationId: "", // Reset designation on farm switch
    }));
  }

  function field<K extends keyof FormState>(key: K) {
    return (
      event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
    ): void => {
      setForm((current) => ({ ...current, [key]: event.target.value }));
    };
  }

  async function handleSubmit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError(null);

    // Blank optional fields are cleared on edit and omitted on create, matching
    // what the API accepts for each.
    const payload: EmployeeInput = {
      name: form.name,
      designationId: form.designationId,
      phone: form.phone || (editing ? null : undefined),
      photoUrl: form.photoUrl || (editing ? null : undefined),
      joiningDate: form.joiningDate || (editing ? null : undefined),
    };

    try {
      const saved = editing
        ? await updateEmployee(employee.id, payload, photoFile)
        : await createEmployee(
            {
              ...payload,
              employeeId: form.employeeId?.trim() || undefined,
              farmId: effectiveFarmId,
            },
            photoFile,
          );

      if (!editing && effectiveFarmId) {
        setLastSelectedFarmId(effectiveFarmId);
      }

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
      title={editing ? t("employees.form.editTitle") : t("employees.form.addTitle")}
      description={
        <span className="dialog__description-inline">
          {editing ? t("employees.form.editDescription") : t("employees.form.addDescription")}{" "}
          <SpeakButton
            labelKey={editing ? "employees.form.editDescription" : "employees.form.addDescription"}
          />
        </span>
      }
      onClose={onClose}
    >
      <form className="dialog__form" onSubmit={handleSubmit} noValidate>
        <FormAlert error={error} />
        {designationsError ? <FormAlert error={designationsError} /> : null}
        {farms.error ? <FormAlert error={farms.error} /> : null}

        {editing ? null : (
          <TextField
            id="employeeId"
            label={<>{t("employees.employeeID")} <SpeakButton labelKey="employees.employeeID" /></>}
            value={form.employeeId}
            hint={<>{t("employees.form.employeeIdHint")} <SpeakButton labelKey="employees.form.employeeIdHint" /></>}
            errors={error?.fieldErrors.employeeId}
            onChange={field("employeeId")}
          />
        )}

        {editing ? null : farms.loading ? (
          <p className="field__hint">
            <Spinner label={t("employees.form.loadingFarms")} /> {t("employees.form.loadingFarms")} <SpeakButton labelKey="employees.form.loadingFarms" />
          </p>
        ) : (
          <SelectField
            id="farmId"
            label={<>{t("common.farm")} <SpeakButton labelKey="common.farm" /></>}
            required
            disabled={soleFarmId !== ""}
            value={effectiveFarmId}
            hint={
              soleFarmId
                ? <>{t("employees.form.soleFarmHint")} <SpeakButton labelKey="employees.form.soleFarmHint" /></>
                : <>{t("employees.form.farmHint")} <SpeakButton labelKey="employees.form.farmHint" /></>
            }
            errors={error?.fieldErrors.farmId}
            onChange={handleFarmChange}
          >
            <option value="">{t("employees.form.selectFarm")}</option>
            {farmOptions.map((farm) => (
              <option key={farm.id} value={farm.id}>
                {farm.code} — {farm.name}
              </option>
            ))}
          </SelectField>
        )}

        <TextField
          id="name"
          label={<>{t("employees.form.fullName")} <SpeakButton labelKey="employees.form.fullName" /></>}
          required
          value={form.name}
          errors={error?.fieldErrors.name}
          onChange={field("name")}
        />

        <SelectField
          id="designationId"
          label={<>{t("employees.designation")} <SpeakButton labelKey="employees.designation" /></>}
          required
          disabled={!effectiveFarmId || farmDesignations.loading}
          value={form.designationId}
          hint={
            !effectiveFarmId
              ? <>{t("employees.form.designationFarmFirst")} <SpeakButton labelKey="employees.form.designationFarmFirst" /></>
              : farmDesignations.loading
                ? <>{t("employees.form.designationLoading")} <SpeakButton labelKey="employees.form.designationLoading" /></>
                : <>{t("employees.form.designationHint")} <SpeakButton labelKey="employees.form.designationHint" /></>
          }
          errors={error?.fieldErrors.designationId}
          onChange={field("designationId")}
        >
          <option value="">
            {!effectiveFarmId
              ? t("employees.form.selectFarmFirst")
              : farmDesignations.loading
                ? t("employees.form.loadingDesignations")
                : t("employees.form.selectDesignation")}
          </option>
          {availableDesignations.map((designation) => (
            <option key={designation.id} value={designation.id}>
              {designation.name}
            </option>
          ))}
        </SelectField>

        <PhoneField
          id="phone"
          label={<>{t("common.phone")} <SpeakButton labelKey="common.phone" /></>}
          value={form.phone}
          hint={<>{t("employees.form.phoneHint")} <SpeakButton labelKey="employees.form.phoneHint" /></>}
          errors={error?.fieldErrors.phone}
          onChange={(val) => setForm((curr) => ({ ...curr, phone: val }))}
        />

        <TextField
          id="joiningDate"
          label={<>{t("employees.joiningDate")} <SpeakButton labelKey="employees.joiningDate" /></>}
          type="date"
          value={form.joiningDate}
          errors={error?.fieldErrors.joiningDate}
          onChange={field("joiningDate")}
        />

        <CameraPhotoInput
          label={<>{t("employees.form.photoLabel")} <SpeakButton labelKey="employees.form.photoLabel" /></>}
          currentPhotoUrl={form.photoUrl || null}
          onChange={(file) => setPhotoFile(file)}
        />

        <div className="dialog__footer">
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" variant="primary" busy={busy}>
            {editing ? t("employees.form.saveChanges") : t("employees.form.addTitle")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
