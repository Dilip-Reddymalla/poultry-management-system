import { useState } from "react";
import { useTranslation } from "react-i18next";

import { ApiError } from "../../api/client.js";
import { createShed, fetchFarms, updateShed } from "../../api/resources.js";
import type { Farm, Shed } from "../../api/types.js";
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
import {
  getLastSelectedFarmId,
  setLastSelectedFarmId,
} from "../../lib/farm-selection.js";

interface ShedFormDialogProps {
  /** Null means create. */
  shed: Shed | null;
  /** Preselected farm when creating from a farm-filtered list. */
  defaultFarmId?: string | undefined;
  onClose: () => void;
  onSaved: (shed: Shed, mode: "created" | "updated") => void;
}

/** Mounted only while open, so the form starts clean every time. */
export function ShedFormDialog({
  shed,
  defaultFarmId,
  onClose,
  onSaved,
}: ShedFormDialogProps): React.ReactElement {
  const { t } = useTranslation();
  const editing = shed !== null;

  // A shed cannot move between farms, so the farm is only asked for on create.
  const farms = useResource<Farm[]>(
    "farms:ACTIVE",
    (signal) => fetchFarms("ACTIVE", signal),
    { enabled: !editing },
  );

  const [farmId, setFarmId] = useState(
    shed?.farm.id ?? defaultFarmId ?? getLastSelectedFarmId() ?? "",
  );
  const [number, setNumber] = useState(shed?.number ?? "");
  const [capacity, setCapacity] = useState(shed ? String(shed.capacity) : "");
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const saved = editing
        ? await updateShed(shed.id, { number, capacity: Number(capacity) })
        : await createShed({ farmId, number, capacity: Number(capacity) });

      if (!editing && farmId) {
        setLastSelectedFarmId(farmId);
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
      title={editing ? t("sheds.form.editTitle") : t("sheds.form.addTitle")}
      description={
        <span className="dialog__description-inline">
          {editing ? t("sheds.form.editDescription") : t("sheds.form.addDescription")}{" "}
          <SpeakButton
            labelKey={editing ? "sheds.form.editDescription" : "sheds.form.addDescription"}
          />
        </span>
      }
      onClose={onClose}
    >
      <form className="dialog__form" onSubmit={handleSubmit} noValidate>
        <FormAlert error={error} />
        {farms.error ? <FormAlert error={farms.error} /> : null}

        {editing ? null : farms.loading ? (
          <p className="field__hint">
            <Spinner label={t("sheds.form.loadingFarms")} /> {t("sheds.form.loadingFarms")}
          </p>
        ) : (
          <SelectField
            id="shed-farm"
            label={t("common.farm")}
            required
            value={farmId}
            errors={error?.fieldErrors.farmId}
            onChange={(event) => {
              setFarmId(event.target.value);
            }}
          >
            <option value="">{t("sheds.form.selectFarm")}</option>
            {(farms.data ?? []).map((farm) => (
              <option key={farm.id} value={farm.id}>
                {farm.code} — {farm.name}
              </option>
            ))}
          </SelectField>
        )}

        <TextField
          id="shed-number"
          label={t("sheds.detail.shedNumber")}
          required
          value={number}
          hint={t("sheds.form.numberHint")}
          errors={error?.fieldErrors.number}
          onChange={(event) => {
            setNumber(event.target.value);
          }}
        />

        <TextField
          id="shed-capacity"
          label={t("sheds.detail.birdCapacity")}
          type="number"
          inputMode="numeric"
          min={0}
          step={1}
          required
          className="numeric"
          value={capacity}
          errors={error?.fieldErrors.capacity}
          onChange={(event) => {
            setCapacity(event.target.value);
          }}
        />

        <div className="dialog__footer">
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" variant="primary" busy={busy}>
            {editing ? t("sheds.form.saveChanges") : t("sheds.form.addTitle")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
