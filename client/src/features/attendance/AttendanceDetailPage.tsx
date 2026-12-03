import { useState } from "react";
import { useParams } from "react-router-dom";
import { Camera, Globe } from "lucide-react";

import { ApiError } from "../../api/client.js";
import { approveAttendance, fetchAttendanceRecord } from "../../api/resources.js";
import type { Attendance } from "../../api/types.js";
import { useAuth } from "../../auth/use-auth.js";
import { ConfirmDialog } from "../../components/Dialog.js";
import {
  Button,
  CardSkeleton,
  ErrorState,
  Panel,
  StatusTag,
} from "../../components/ui.js";
import { useToast } from "../../components/use-toast.js";
import { friendlyErrorMessage } from "../../lib/friendly-error.js";
import { useResource } from "../../hooks/useResource.js";
import { useTranslation } from "react-i18next";
import { PageHeader } from "../../layout/PageHeader.js";
import { formatDate, statusLabel } from "../../lib/display.js";
import { AttendanceCorrectionDialog } from "./AttendanceCorrectionDialog.js";
import { AttendanceAvatar } from "./AttendanceDashboardPage.js";
import { SpeakButton } from "../../components/SpeakButton.js";

export function AttendanceDetailPage(): React.ReactElement {
  const { id = "" } = useParams();
  const { can } = useAuth();
  const { notify } = useToast();
  const { t } = useTranslation();

  const attendance = useResource<Attendance>(`attendance:${id}`, () =>
    fetchAttendanceRecord(id),
  );

  const [correcting, setCorrecting] = useState(false);
  const [confirmingApprove, setConfirmingApprove] = useState(false);
  const [approveBusy, setApproveBusy] = useState(false);

  const record = attendance.data;

  async function handleApprove(): Promise<void> {
    if (!record) {
      return;
    }

    setApproveBusy(true);

    try {
      const updated = await approveAttendance(record.id);

      attendance.replace(updated);
      notify("success", t("attendance.detail.approvedToast"));
      setConfirmingApprove(false);
    } catch (caught) {
      notify(
        "error",
        caught instanceof ApiError ? friendlyErrorMessage(caught, t) : t("attendance.detail.somethingWrong"),
      );
    } finally {
      setApproveBusy(false);
    }
  }

  if (attendance.loading) {
    return (
      <div className="stack">
        <PageHeader
          title={t("attendance.pageTitle")}
          back={{ to: "/attendance", label: t("attendance.detail.allAttendance") }}
        />
        <Panel>
          <CardSkeleton />
        </Panel>
      </div>
    );
  }

  if (attendance.error || !record) {
    return (
      <div className="stack">
        <PageHeader
          title={t("attendance.pageTitle")}
          back={{ to: "/attendance", label: t("attendance.detail.allAttendance") }}
        />
        <Panel>
          <ErrorState
            error={attendance.error ?? new ApiError(404, t("attendance.detail.recordNotFound"))}
            onRetry={attendance.reload}
          />
        </Panel>
      </div>
    );
  }

  const approved = record.approvedAt !== null;
  // Approval is a review of what is on file, so it only makes sense once and
  // only when the record is not already approved.
  const canApprove = can("attendance:approve") && !approved;

  return (
    <div className="stack">
      <PageHeader
        eyebrow={record.person.type === "EMPLOYEE" ? t("attendance.employee") : t("attendance.worker")}
        title={record.person.name}
        description={`${formatDate(record.date)} · ${record.farm.code} — ${record.farm.name}`}
        back={{ to: "/attendance", label: t("attendance.detail.allAttendance") }}
        actions={
          <>
            {can("attendance:update") ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setCorrecting(true);
                }}
              >
                {t("attendance.detail.correct")}
              </Button>
            ) : null}
            {canApprove ? (
              <Button
                variant="primary"
                onClick={() => {
                  setConfirmingApprove(true);
                }}
              >
                {t("attendance.detail.approve")}
              </Button>
            ) : null}
          </>
        }
      />

      <div className="split">
        <section className="panel">
          <header className="panel__head">
            <div>
              <h2 className="panel__title">
                {t("attendance.detail.panelRecord")}
                <SpeakButton labelKey="attendance.detail.panelRecord" />
              </h2>
            </div>
          </header>
          <div className="panel__body">
            <dl className="detail-list">
              <div className="detail-list__row">
                <dt className="detail-list__label">
                  {t("attendance.person")}
                  <SpeakButton labelKey="attendance.person" />
                </dt>
                <dd className="detail-list__value">
                  <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                    <AttendanceAvatar
                      photoUrl={record.person.photoUrl}
                      name={record.person.name}
                      type={record.person.type}
                      size={42}
                    />
                    <div>
                      <div style={{ fontWeight: 600 }}>{record.person.name}</div>
                      <span className="table__sub numeric">{record.person.code}</span>
                    </div>
                  </div>
                </dd>
              </div>
              <div className="detail-list__row">
                <dt className="detail-list__label">
                  {t("attendance.detail.type")}
                  <SpeakButton labelKey="attendance.detail.type" />
                </dt>
                <dd className="detail-list__value">
                  {record.person.type === "EMPLOYEE" ? t("attendance.employee") : t("attendance.worker")}
                </dd>
              </div>
              <div className="detail-list__row">
                <dt className="detail-list__label">
                  {t("common.farm")}
                  <SpeakButton labelKey="common.farm" />
                </dt>
                <dd className="detail-list__value">
                  {`${record.farm.code} — ${record.farm.name}`}
                </dd>
              </div>
              <div className="detail-list__row">
                <dt className="detail-list__label">
                  {t("attendance.detail.shedLocation")}
                  <SpeakButton labelKey="attendance.detail.shedLocation" />
                </dt>
                <dd className="detail-list__value">
                  {record.shed?.number ? (
                    <span className="numeric">
                      {record.shed.number.toLowerCase().includes("ac room")
                        ? t("attendance.acRoom")
                        : record.shed.number.toLowerCase().startsWith("shed")
                        ? record.shed.number.replace("-", " ")
                        : t("attendance.shedNumber", { number: record.shed.number })}
                    </span>
                  ) : (
                    <span className="muted">{t("attendance.generalStaff")}</span>
                  )}
                </dd>
              </div>
              <div className="detail-list__row">
                <dt className="detail-list__label">
                  {t("attendance.date")}
                  <SpeakButton labelKey="attendance.date" />
                </dt>
                <dd className="detail-list__value">
                  <span className="numeric">{formatDate(record.date)}</span>
                </dd>
              </div>
              <div className="detail-list__row">
                <dt className="detail-list__label">
                  {t("common.status")}
                  <SpeakButton labelKey="common.status" />
                </dt>
                <dd className="detail-list__value">
                  <StatusTag status={record.status} />
                </dd>
              </div>
              <div className="detail-list__row">
                <dt className="detail-list__label">
                  {t("attendance.shift.label")}
                  <SpeakButton labelKey="attendance.shift.label" />
                </dt>
                <dd className="detail-list__value">
                  <span className="numeric">{statusLabel(record.shift)}</span>
                </dd>
              </div>
              <div className="detail-list__row">
                <dt className="detail-list__label">
                  {t("attendance.detail.location")}
                  <SpeakButton labelKey="attendance.detail.location" />
                </dt>
                <dd className="detail-list__value">
                  {record.latitude != null && record.longitude != null ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: "0.3rem" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                        <span className="numeric">
                          {record.latitude.toFixed(6)}, {record.longitude.toFixed(6)}
                        </span>
                        <a
                          href={`https://www.google.com/maps?q=${record.latitude},${record.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ fontSize: "0.8rem", color: "var(--ink-soft)" }}
                        >
                          {t("attendance.detail.viewMap")}
                        </a>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                        <span
                          className="tag"
                          style={{
                            background: record.locationSource === "IP_FALLBACK" ? "#fffbeb" : "#f0fdf4",
                            color: record.locationSource === "IP_FALLBACK" ? "#92400e" : "#166534",
                            borderColor: record.locationSource === "IP_FALLBACK" ? "#fde68a" : "#bbf7d0",
                            fontWeight: 600,
                            fontSize: "0.75rem",
                          }}
                        >
                          {record.locationSource === "IP_FALLBACK"
                            ? <><Globe size={13} style={{ verticalAlign: "middle", marginRight: 4 }} />{t("attendance.detail.ipFallback")} {record.ipAddress ? `(${record.ipAddress})` : ""} <SpeakButton labelKey="attendance.detail.ipFallback" /></>
                            : <>{t("attendance.detail.gpsVerified")} <SpeakButton labelKey="attendance.detail.gpsVerified" /></>}
                        </span>
                        {record.accuracy && (
                          <span className="table__sub" style={{ fontSize: "0.75rem" }}>
                            {t("attendance.detail.accuracy", {
                              value: Math.round(record.accuracy > 1000 ? record.accuracy / 1000 : record.accuracy),
                              unit: record.accuracy > 1000 ? t("attendance.roster.km") : t("attendance.roster.m"),
                            })}
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <span className="muted">{t("common.notRecorded")} <SpeakButton labelKey="common.notRecorded" /></span>
                  )}
                </dd>
              </div>
              {record.verificationMode ? (
                <div className="detail-list__row">
                  <dt className="detail-list__label">
                    {t("attendance.detail.verification")}
                    <SpeakButton labelKey="attendance.detail.verification" />
                  </dt>
                  <dd className="detail-list__value">
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" as const }}>
                      <span
                        className="tag"
                        style={{
                          background: record.verificationMode === "FACE_AI" ? "#e8f0fe" : "var(--surface-sunk)",
                          color: record.verificationMode === "FACE_AI" ? "#1f4d8f" : "inherit",
                          fontWeight: 600,
                        }}
                      >
                        {record.verificationMode === "FACE_AI"
                          ? <><Camera size={13} style={{ verticalAlign: "middle", marginRight: 4 }} />{t("attendance.detail.faceAi")} {record.confidenceScore ? `(${Math.round(record.confidenceScore)}%)` : ""} <SpeakButton labelKey="attendance.detail.faceAi" /></>
                          : record.verificationMode}
                      </span>
                      {record.snapshotUrl && (
                        <a
                          href={record.snapshotUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="button button--ghost"
                          style={{ padding: "2px 8px", fontSize: "0.75rem", minHeight: "22px" }}
                        >
                          {t("attendance.detail.viewSnapshot")}
                        </a>
                      )}
                    </div>
                  </dd>
                </div>
              ) : null}
              <div className="detail-list__row">
                <dt className="detail-list__label">
                  {t("attendance.detail.notes")}
                  <SpeakButton labelKey="attendance.detail.notes" />
                </dt>
                <dd className="detail-list__value">
                  {record.notes ? (
                    record.notes
                  ) : (
                    <span className="muted">{t("attendance.detail.none")}</span>
                  )}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="panel">
          <header className="panel__head">
            <div>
              <h2 className="panel__title">
                {t("attendance.detail.panelReview")}
                <SpeakButton labelKey="attendance.detail.panelReview" />
              </h2>
            </div>
          </header>
          <div className="panel__body">
            <dl className="detail-list">
              <div className="detail-list__row">
                <dt className="detail-list__label">
                  {t("attendance.detail.recordedBy")}
                  <SpeakButton labelKey="attendance.detail.recordedBy" />
                </dt>
                <dd className="detail-list__value">
                  {record.recordedBy ? (
                    record.recordedBy.name
                  ) : (
                    <span className="muted">{t("attendance.detail.systemAdmin")}</span>
                  )}
                </dd>
              </div>
              <div className="detail-list__row">
                <dt className="detail-list__label">
                  {t("attendance.approval")}
                  <SpeakButton labelKey="attendance.approval" />
                </dt>
                <dd className="detail-list__value">
                  {approved ? (
                    <>
                      {t("attendance.detail.approved")}{" "}
                      <SpeakButton labelKey="attendance.detail.approved" />
                    </>
                  ) : (
                    <span className="muted">{t("common.pending")}</span>
                  )}
                </dd>
              </div>
              <div className="detail-list__row">
                <dt className="detail-list__label">
                  {t("attendance.detail.approvedBy")}
                  <SpeakButton labelKey="attendance.detail.approvedBy" />
                </dt>
                <dd className="detail-list__value">
                  {record.approvedBy ? (
                    record.approvedBy.name
                  ) : (
                    <span className="muted">—</span>
                  )}
                </dd>
              </div>
              <div className="detail-list__row">
                <dt className="detail-list__label">
                  {t("attendance.detail.approvedAt")}
                  <SpeakButton labelKey="attendance.detail.approvedAt" />
                </dt>
                <dd className="detail-list__value">
                  {record.approvedAt ? (
                    <span className="numeric">{formatDate(record.approvedAt)}</span>
                  ) : (
                    <span className="muted">—</span>
                  )}
                </dd>
              </div>
            </dl>
            <p className="panel__text" style={{ marginTop: "var(--space-4)" }}>
              {approved ? (
                <>{t("attendance.detail.approvedInfo")} <SpeakButton labelKey="attendance.detail.approvedInfo" /></>
              ) : (
                <>{t("attendance.detail.pendingInfo")} <SpeakButton labelKey="attendance.detail.pendingInfo" /></>
              )}
            </p>
          </div>
        </section>
      </div>

      {correcting ? (
        <AttendanceCorrectionDialog
          record={record}
          onClose={() => {
            setCorrecting(false);
          }}
          onSaved={(updated) => {
            attendance.replace(updated);
            setCorrecting(false);
            notify("success", t("attendance.detail.correctedToast"));
          }}
        />
      ) : null}

      {confirmingApprove ? (
        <ConfirmDialog
          title={t("attendance.detail.confirmApproveTitle")}
          description={t("attendance.detail.confirmApproveDesc", { name: record.person.name, date: formatDate(record.date) })}
          confirmLabel={t("attendance.detail.approve")}
          confirmVariant="primary"
          busy={approveBusy}
          onConfirm={() => {
            void handleApprove();
          }}
          onClose={() => {
            setConfirmingApprove(false);
          }}
        />
      ) : null}
    </div>
  );
}
