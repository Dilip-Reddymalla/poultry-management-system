import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { ApiError } from "../../api/client.js";
import {
  deleteEmployee,
  fetchDesignations,
  fetchEmployee,
  setEmployeeActive,
} from "../../api/resources.js";
import type { Designation, Employee } from "../../api/types.js";
import { useAuth } from "../../auth/use-auth.js";
import { ConfirmDialog, StatusTransitionVisual } from "../../components/Dialog.js";
import {
  Button,
  CardSkeleton,
  DetailList,
  ErrorState,
  Panel,
  StatusTag,
} from "../../components/ui.js";
import { useToast } from "../../components/use-toast.js";
import { friendlyErrorMessage } from "../../lib/friendly-error.js";
import { usePhotoViewer } from "../../components/PhotoViewer.js";
import { useResource } from "../../hooks/useResource.js";
import { PageHeader } from "../../layout/PageHeader.js";
import { formatDate } from "../../lib/display.js";
import { EmployeeFormDialog } from "./EmployeeFormDialog.js";
import { ProvisionUserDialog } from "./ProvisionUserDialog.js";
import { ChangeRoleDialog } from "./ChangeRoleDialog.js";
import { SpeakButton } from "../../components/SpeakButton.js";
import { getActorRank, ROLE_HIERARCHY } from "./roles-hierarchy.js";

export function EmployeeDetailPage(): React.ReactElement {
  const { t } = useTranslation();
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { can, user } = useAuth();
  const { notify } = useToast();
  const { open } = usePhotoViewer();

  const employee = useResource<Employee>(`employee:${id}`, () =>
    fetchEmployee(id),
  );

  const designations = useResource<Designation[]>("designations", () =>
    fetchDesignations(),
  );

  const [editing, setEditing] = useState(false);
  const [provisioning, setProvisioning] = useState(false);
  const [changingRole, setChangingRole] = useState(false);
  const [confirmingStatus, setConfirmingStatus] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const record = employee.data;
  const active = record?.status === "ACTIVE";

  const canDelete = (() => {
    if (!can("employee:delete")) return false;
    if (!record) return false;
    if (user?.employeeId === record.id) return false;
    if (user?.isSystemAdmin) return true;
    const userRank = getActorRank(user);
    const targetRank = ROLE_HIERARCHY[record.designation.name] ?? 0;
    return userRank >= targetRank;
  })();

  const canToggle = active
    ? can("employee:deactivate")
    : can("employee:reactivate");

  async function handleDelete(): Promise<void> {
    if (!record) {
      return;
    }

    setDeleteBusy(true);

    try {
      await deleteEmployee(record.id);
      notify("success", t("common.deleted", { name: record.name }));
      navigate("/employees");
    } catch (caught) {
      notify(
        "error",
        caught instanceof ApiError ? friendlyErrorMessage(caught, t) : t("employees.failedToDelete"),
      );
      setDeleteBusy(false);
      setConfirmingDelete(false);
    }
  }

  async function handleToggleStatus(): Promise<void> {
    if (!record) {
      return;
    }

    setStatusBusy(true);

    try {
      const updated = await setEmployeeActive(record.id, !active);

      employee.replace(updated);
      notify(
        "success",
        active
          ? t("employees.detail.deactivatedSuccess", { name: updated.name })
          : t("employees.detail.reactivatedSuccess", { name: updated.name }),
      );
      setConfirmingStatus(false);
    } catch (caught) {
      notify(
        "error",
        caught instanceof ApiError ? friendlyErrorMessage(caught, t) : t("error.somethingWentWrong"),
      );
    } finally {
      setStatusBusy(false);
    }
  }

  if (employee.loading) {
    return (
      <div className="stack">
        <PageHeader
          title={
            <>
              {t("employees.detail.title")} <SpeakButton labelKey="employees.detail.title" />
            </>
          }
          back={{ to: "/employees", label: t("employees.detail.allEmployees") }}
        />
        <Panel>
          <CardSkeleton />
        </Panel>
      </div>
    );
  }

  if (employee.error || !record) {
    return (
      <div className="stack">
        <PageHeader
          title={
            <>
              {t("employees.detail.title")} <SpeakButton labelKey="employees.detail.title" />
            </>
          }
          back={{ to: "/employees", label: t("employees.detail.allEmployees") }}
        />
        <Panel>
          <ErrorState
            error={employee.error ?? new ApiError(404, "Employee not found.")}
            onRetry={employee.reload}
          />
        </Panel>
      </div>
    );
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow={record.designation.name}
        title={record.name}
        back={{ to: "/employees", label: t("employees.detail.allEmployees") }}
        actions={
          <>
            {can("attendance:view") ? (
              <Link
                className="button button--secondary"
                to={`/attendance?employeeId=${record.id}`}
              >
                {t("common.attendance")}
              </Link>
            ) : null}
            {can("employee:update") ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setEditing(true);
                }}
              >
                {t("common.edit")}
              </Button>
            ) : null}
            {canToggle ? (
              <Button
                variant={active ? "secondary" : "primary"}
                onClick={() => {
                  setConfirmingStatus(true);
                }}
              >
                {active ? t("common.deactivate") : t("common.reactivate")}
              </Button>
            ) : null}
            {canDelete ? (
              <Button
                variant="danger"
                onClick={() => {
                  setConfirmingDelete(true);
                }}
              >
                {t("common.delete")}
              </Button>
            ) : null}
          </>
        }
      />

      {record.promotedFromWorker ? (
        <div
          style={{
            padding: "8px 14px",
            borderRadius: "8px",
            backgroundColor: "rgba(139, 92, 246, 0.08)",
            border: "1px solid rgba(139, 92, 246, 0.3)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "8px",
          }}
        >
            <span
              style={{ fontWeight: 600, color: "#6d28d9", fontSize: "0.9rem" }}
            >
              ⭐ {t("employees.detail.promotedFrom", "From")}: {record.promotedFromWorker.workerId}{" "}
              <SpeakButton labelKey="employees.detail.promotedFrom" />
            </span>
          <Link
            to={`/workers/${record.promotedFromWorker.id}`}
            className="button button--secondary"
            style={{ fontSize: "0.85rem", padding: "4px 10px" }}
          >
            {t("employees.detail.viewWorkerRecord", "Worker Record →")}
          </Link>
        </div>
      ) : null}

      <div className="split">
        <Panel title="Record">
          {record.photoUrl ? (
            <div style={{ marginBottom: 16, textAlign: "center" }}>
              <img
                src={record.photoUrl}
                alt={record.name}
                title={`Click to view ${record.name}'s photo`}
                onClick={(e) => {
                  e.stopPropagation();
                  open({ src: record.photoUrl!, name: record.name });
                }}
                style={{
                  width: 100,
                  height: 100,
                  borderRadius: "50%",
                  objectFit: "cover",
                  border: "3px solid var(--primary, #6366f1)",
                  cursor: "pointer",
                }}
              />
            </div>
          ) : null}
          <DetailList
            items={[
              {
                label: <>{t("employees.employeeID")} <SpeakButton labelKey="employees.employeeID" /></>,
                value: <span className="numeric">{record.employeeId}</span>,
              },
              {
                label: <>{t("employees.designation")} <SpeakButton labelKey="employees.designation" /></>,
                value: record.designation.name,
              },
              {
                label: <>{t("common.farm")} <SpeakButton labelKey="common.farm" /></>,
                value: `${record.farm.code} — ${record.farm.name}`,
              },
              {
                label: <>{t("common.phone")} <SpeakButton labelKey="common.phone" /></>,
                value: record.phone ? (
                  <span className="numeric">{record.phone}</span>
                ) : (
                  <span className="muted">{t("common.notRecorded")}</span>
                ),
              },
              {
                label: <>{t("employees.joined")} <SpeakButton labelKey="employees.joined" /></>,
                value: (
                  <span className="numeric">
                    {formatDate(record.joiningDate)}
                  </span>
                ),
              },
              ...(record.promotedFromWorker
                ? [
                    {
                      label: (
                        <>
                          {t("employees.detail.careerOrigin", "Origin")}{" "}
                          <SpeakButton labelKey="employees.detail.promotedFrom" />
                        </>
                      ),
                      value: (
                        <Link to={`/workers/${record.promotedFromWorker.id}`}>
                          {t("employees.detail.promotedFrom", "Promoted from")} {record.promotedFromWorker.workerId}
                        </Link>
                      ),
                    },
                  ]
                : []),
              {
                label: <>{t("common.status")} <SpeakButton labelKey="common.status" /></>,
                value: <StatusTag status={record.status} />,
              },
            ]}
          />
        </Panel>

        <Panel
          title="App access"
          actions={
            !record.hasUser && can("user:create") ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setProvisioning(true);
                }}
              >
                {t("employeeDetail.createLogin")}
              </Button>
            ) : record.hasUser && can("user:update-role") ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setChangingRole(true);
                }}
              >
                {t("employeeDetail.changeRole")}
              </Button>
            ) : null
          }
        >
          {record.hasUser ? (
            <div className="stack" style={{ gap: "0.5rem" }}>
              <p className="panel__text">
                {t("employeeDetail.hasLoginDesc")}
              </p>
              <div style={{ display: "flex", gap: "1.5rem", flexWrap: "wrap", fontSize: "0.9rem", marginTop: "0.25rem" }}>
                {record.user?.email ? (
                  <div>
                    <span style={{ color: "var(--color-muted, #64748b)" }}>{t("employeeDetail.email")}</span>
                    <strong className="numeric">{record.user.email}</strong>
                  </div>
                ) : null}
                <div>
                  <span style={{ color: "var(--color-muted, #64748b)" }}>{t("employeeDetail.assignedRole")}</span>
                  <strong style={{ color: "var(--color-primary-700, #1d4ed8)" }}>
                    {record.user?.roles?.[0]?.name ?? "Configured"}
                  </strong>
                </div>
              </div>
            </div>
          ) : (
            <p className="panel__text">
              {t("employeeDetail.noLoginYet")}
            </p>
          )}
        </Panel>
      </div>

      {editing ? (
        <EmployeeFormDialog
          employee={record}
          designations={designations.data ?? []}
          designationsError={designations.error}
          onClose={() => {
            setEditing(false);
          }}
          onSaved={(updated) => {
            employee.replace(updated);
            setEditing(false);
            notify("success", t("employees.detail.updatedSuccess"));
          }}
        />
      ) : null}

      {provisioning ? (
        <ProvisionUserDialog
          employee={record}
          onClose={() => {
            setProvisioning(false);
          }}
          onProvisioned={() => {
            setProvisioning(false);
            notify("success", t("employees.detail.loginCreated"));
            employee.reload();
          }}
        />
      ) : null}

      {changingRole ? (
        <ChangeRoleDialog
          employee={record}
          onClose={() => {
            setChangingRole(false);
          }}
          onSaved={(updated) => {
            employee.replace(updated);
            setChangingRole(false);
            notify("success", t("employees.detail.loginRoleUpdated"));
          }}
        />
      ) : null}

      {confirmingStatus ? (
        <ConfirmDialog
          title={active ? "Deactivate employee?" : "Reactivate employee?"}
          description={
            active
              ? `${record.name} stays on the register but is marked inactive and cannot sign in.`
              : `${record.name} goes back to active and can be assigned work again.`
          }
          confirmLabel={active ? t("common.deactivate") : t("common.reactivate")}
          confirmVariant={active ? "danger" : "primary"}
          busy={statusBusy}
          onConfirm={() => {
            void handleToggleStatus();
          }}
          onClose={() => {
            setConfirmingStatus(false);
          }}
        >
          <StatusTransitionVisual
            photoUrl={record.photoUrl ?? null}
            name={record.name}
            type="EMPLOYEE"
            deactivating={active}
          />
        </ConfirmDialog>
      ) : null}

      {confirmingDelete && record ? (
        <ConfirmDialog
          title={t("employees.deleteTitle", { name: record.name })}
          description={t("employees.deleteDescription")}
          confirmLabel={t("employees.deleteConfirmLabel")}
          confirmVariant="danger"
          busy={deleteBusy}
          onConfirm={() => {
            void handleDelete();
          }}
          onClose={() => {
            if (!deleteBusy) {
              setConfirmingDelete(false);
            }
          }}
        />
      ) : null}
    </div>
  );
}
