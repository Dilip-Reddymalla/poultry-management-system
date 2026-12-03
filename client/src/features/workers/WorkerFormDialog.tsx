import { useState } from "react";
import { useTranslation } from "react-i18next";

import { ApiError } from "../../api/client.js";
import {
  createWorker,
  fetchFarms,
  updateWorker,
  type WorkerInput,
} from "../../api/resources.js";
import type { Farm, Worker } from "../../api/types.js";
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
import {
  getLastSelectedFarmId,
  setLastSelectedFarmId,
} from "../../lib/farm-selection.js";

interface FormState {
  workerId: string;
  name: string;
  farmId: string;
  phone: string;
}

function initialState(worker: Worker | null, defaultFarmId?: string): FormState {
  return {
    workerId: worker?.workerId ?? "",
    name: worker?.name ?? "",
    farmId: worker?.farmId ?? defaultFarmId ?? getLastSelectedFarmId() ?? "",
    phone: worker?.phone ?? "",
  };
}

interface WorkerFormDialogProps {
  /** Null means create. */
  worker: Worker | null;
  defaultFarmId?: string | undefined;
  onClose: () => void;
  onSaved: (worker: Worker, mode: "created" | "updated") => void;
}

/** Mounted only while open, so the form starts clean every time. */
export function WorkerFormDialog({
  worker,
  defaultFarmId,
  onClose,
  onSaved,
}: WorkerFormDialogProps): React.ReactElement {
  const { t } = useTranslation();
  const editing = worker !== null;

  const [form, setForm] = useState<FormState>(() =>
    initialState(worker, defaultFarmId),
  );
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);

  // A worker's farm is permanent, so it is only chosen at creation. fetchFarms is
  // scope-limited server-side and collapses to a single locked choice for a farm
  // user, so it never offers a farm outside their reach.
  const farms = useResource<Farm[]>("farms:picker", () => fetchFarms(), {
    enabled: !editing,
  });

  const farmOptions = farms.data ?? [];
  const soleFarmId = farmOptions.length === 1 ? farmOptions[0]!.id : "";
  // Derived, not stored: a farm user's sole farm locks in without an effect to
  // reconcile state once the list loads.
  const effectiveFarmId = form.farmId || soleFarmId;

  function field<K extends keyof FormState>(key: K) {
    return (
      event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
    ): void => {
      const val = event.target.value;
      if (key === "farmId" && val) {
        setLastSelectedFarmId(val);
      }
      setForm((current) => ({ ...current, [key]: val }));
    };
  }

  async function handleSubmit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError(null);

    // Phone is the only optional field: cleared on edit, omitted on create.
    const payload: WorkerInput = {
      name: form.name,
      phone: form.phone || (editing ? null : undefined),
    };

    try {
      const saved = editing
        ? await updateWorker(worker.id, payload, photoFile)
        : await createWorker(
            {
              ...payload,
              workerId: form.workerId.trim() || undefined,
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
      title={editing ? t("workers.form.editTitle") : t("workers.form.addTitle")}
      description={
        <span className="dialog__description-inline">
          {editing ? t("workers.form.editDescription") : t("workers.form.addDescription")}{" "}
          <SpeakButton
            labelKey={editing ? "workers.form.editDescription" : "workers.form.addDescription"}
          />
        </span>
      }
      onClose={onClose}
    >
      <form className="dialog__form" onSubmit={handleSubmit} noValidate>
        <FormAlert error={error} />
        {farms.error ? <FormAlert error={farms.error} /> : null}

        {editing ? null : (
          <TextField
            id="worker-id"
            label={<>{t("workers.workerID")} <SpeakButton labelKey="workers.workerID" /></>}
            value={form.workerId}
            hint={<>{t("workers.form.workerIdHint")} <SpeakButton labelKey="workers.form.workerIdHint" /></>}
            errors={error?.fieldErrors.workerId}
            onChange={field("workerId")}
          />
        )}

        {editing ? null : farms.loading ? (
          <p className="field__hint">
            <Spinner label={t("workers.form.loadingFarms")} /> {t("workers.form.loadingFarms")} <SpeakButton labelKey="workers.form.loadingFarms" />
          </p>
        ) : (
          <SelectField
            id="worker-farm"
            label={<>{t("common.farm")} <SpeakButton labelKey="common.farm" /></>}
            required
            disabled={soleFarmId !== ""}
            value={effectiveFarmId}
            hint={
              soleFarmId
                ? <>{t("workers.form.soleFarmHint")} <SpeakButton labelKey="workers.form.soleFarmHint" /></>
                : <>{t("workers.form.farmHint")} <SpeakButton labelKey="workers.form.farmHint" /></>
            }
            errors={error?.fieldErrors.farmId}
            onChange={field("farmId")}
          >
            <option value="">{t("workers.form.selectFarm")}</option>
            {farmOptions.map((farm) => (
              <option key={farm.id} value={farm.id}>
                {farm.code} — {farm.name}
              </option>
            ))}
          </SelectField>
        )}

        <TextField
          id="worker-name"
          label={<>{t("workers.form.fullName")} <SpeakButton labelKey="workers.form.fullName" /></>}
          required
          value={form.name}
          errors={error?.fieldErrors.name}
          onChange={field("name")}
        />

        <PhoneField
          id="worker-phone"
          label={<>{t("common.phone")} <SpeakButton labelKey="common.phone" /></>}
          value={form.phone}
          hint={<>{t("workers.form.phoneHint")} <SpeakButton labelKey="workers.form.phoneHint" /></>}
          errors={error?.fieldErrors.phone}
          onChange={(val) => setForm((curr) => ({ ...curr, phone: val }))}
        />

        <CameraPhotoInput
          label={<>{t("workers.form.photoLabel")} <SpeakButton labelKey="workers.form.photoLabel" /></>}
          currentPhotoUrl={(worker as any)?.photoUrl}
          onChange={(file) => setPhotoFile(file)}
        />

        <div className="dialog__footer">
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" variant="primary" busy={busy}>
            {editing ? t("workers.form.saveChanges") : t("workers.form.addTitle")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
