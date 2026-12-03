import { useState } from "react";

import { ApiError } from "../../api/client.js";
import {
  correctAttendance,
  type AttendanceCorrection,
} from "../../api/resources.js";
import type { Attendance, AttendanceStatus } from "../../api/types.js";
import { Dialog } from "../../components/Dialog.js";
import { Button, FormAlert } from "../../components/ui.js";
import { useTranslation } from "react-i18next";
import { StatusChoice } from "./StatusChoice.js";
import { SpeakButton } from "../../components/SpeakButton.js";

interface AttendanceCorrectionDialogProps {
  record: Attendance;
  onClose: () => void;
  onSaved: (record: Attendance) => void;
}

/**
 * Corrects the mutable fields of an existing record. Person, farm and date are
 * fixed at creation, so they are shown read-only. Saving reopens the record: any
 * prior approval is cleared and a manager must approve the corrected values.
 */
export function AttendanceCorrectionDialog({
  record,
  onClose,
  onSaved,
}: AttendanceCorrectionDialogProps): React.ReactElement {
  const { t } = useTranslation();
  const [status, setStatus] = useState<AttendanceStatus>(record.status);
  const [notes, setNotes] = useState(record.notes ?? "");
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError(null);

    const payload: AttendanceCorrection = {
      status,
      notes: notes.trim() === "" ? null : notes.trim(),
    };

    try {
      const saved = await correctAttendance(record.id, payload);

      onSaved(saved);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught
          : new ApiError(0, t("attendance.correction.somethingWrong")),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      title={t("attendance.correction.title")}
      description={t("attendance.correction.description", { name: record.person.name, date: record.date })}
      onClose={onClose}
    >
      <form className="dialog__form" onSubmit={handleSubmit} noValidate>
        <FormAlert error={error} />

        <StatusChoice
          value={status}
          onChange={setStatus}
          errors={error?.fieldErrors?.status}
        />

        <div className="field">
          <label className="field__label" htmlFor="correct-notes">
            {t("attendance.correction.notes")} <SpeakButton labelKey="attendance.correction.notes" />
          </label>
          <input
            id="correct-notes"
            className="input"
            value={notes}
            onChange={(event) => {
              setNotes(event.target.value);
            }}
          />
          {error?.fieldErrors?.notes ? (
            <p className="field__error" id="correct-notes-error">
              {error.fieldErrors.notes[0]}
            </p>
          ) : (
            <p className="field__hint">
              {t("attendance.correction.leaveBlank")}{" "}
              <SpeakButton labelKey="attendance.correction.leaveBlank" />
            </p>
          )}
        </div>

        <div className="dialog__footer">
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" variant="primary" busy={busy}>
            {t("attendance.correction.saveCorrection")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
