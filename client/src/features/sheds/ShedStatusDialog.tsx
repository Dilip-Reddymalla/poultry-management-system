import { useState } from "react";
import { useTranslation } from "react-i18next";

import { ApiError } from "../../api/client.js";
import { updateShedStatus } from "../../api/resources.js";
import {
  MANAGEABLE_SHED_STATUSES,
  type ManageableShedStatus,
  type Shed,
} from "../../api/types.js";
import { Dialog } from "../../components/Dialog.js";
import { Button, FormAlert, SelectField } from "../../components/ui.js";
import { SpeakButton } from "../../components/SpeakButton.js";
import { statusLabel } from "../../lib/display.js";

interface ShedStatusDialogProps {
  shed: Shed;
  onClose: () => void;
  onUpdated: (shed: Shed) => void;
}

/**
 * Occupied is set by batch placement, not by hand, so it is not offered here —
 * the API rejects it too.
 */
export function ShedStatusDialog({
  shed,
  onClose,
  onUpdated,
}: ShedStatusDialogProps): React.ReactElement {
  const { t } = useTranslation();
  const statusNotes: Record<ManageableShedStatus, string> = {
    AVAILABLE: t("sheds.status.noteAvailable"),
    OCCUPIED: t("sheds.status.noteOccupied"),
    MAINTENANCE: t("sheds.status.noteMaintenance"),
    INACTIVE: t("sheds.status.noteInactive"),
  };
  const [status, setStatus] = useState<ManageableShedStatus>(() =>
    MANAGEABLE_SHED_STATUSES.includes(shed.status as ManageableShedStatus)
      ? (shed.status as ManageableShedStatus)
      : "AVAILABLE",
  );
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const updated = await updateShedStatus(shed.id, status);

      onUpdated(updated);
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
      title={t("sheds.status.title", { number: shed.number })}
      description={
        <span className="dialog__description-inline">
          {t("sheds.status.description")} <SpeakButton labelKey="sheds.status.description" />
        </span>
      }
      onClose={onClose}
    >
      <form className="dialog__form" onSubmit={handleSubmit} noValidate>
        <FormAlert error={error} />

        <SelectField
          id="shed-status"
          label={t("common.status")}
          required
          value={status}
          hint={statusNotes[status]}
          errors={error?.fieldErrors.status}
          onChange={(event) => {
            setStatus(event.target.value as ManageableShedStatus);
          }}
        >
          {MANAGEABLE_SHED_STATUSES.map((value) => (
            <option key={value} value={value}>
              {statusLabel(value)}
            </option>
          ))}
        </SelectField>

        <div className="dialog__footer">
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" variant="primary" busy={busy}>
            {t("sheds.status.saveStatus")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
