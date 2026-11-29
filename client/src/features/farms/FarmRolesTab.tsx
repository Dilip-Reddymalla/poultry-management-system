import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "../../api/client.js";
import {
  deleteFarmCustomRole,
  fetchFarmRolesConfig,
  toggleFarmSystemRole,
} from "../../api/resources.js";
import type {
  CustomRoleConfigItem,
  FarmRolesConfigResponse,
  SystemRoleConfigItem,
} from "../../api/types.js";
import { useAuth } from "../../auth/use-auth.js";
import { ConfirmDialog } from "../../components/Dialog.js";
import {
  Button,
  CardSkeleton,
  EmptyState,
  ErrorState,
  Panel,
} from "../../components/ui.js";
import { useToast } from "../../components/use-toast.js";
import { useResource } from "../../hooks/useResource.js";
import { friendlyErrorMessage } from "../../lib/friendly-error.js";
import { CustomRoleDialog } from "./CustomRoleDialog.js";

interface FarmRolesTabProps {
  farmId: string;
}

export function FarmRolesTab({ farmId }: FarmRolesTabProps): React.ReactElement {
  const { t } = useTranslation();
  const { can } = useAuth();
  const { notify } = useToast();
  const canManage = can("farm:update");

  const configResource = useResource<FarmRolesConfigResponse>(
    `farm-roles-config:${farmId}`,
    () => fetchFarmRolesConfig(farmId),
  );

  const [togglingRoleId, setTogglingRoleId] = useState<string | null>(null);
  const [roleToEdit, setRoleToEdit] = useState<CustomRoleConfigItem | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [roleToDelete, setRoleToDelete] = useState<CustomRoleConfigItem | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const data = configResource.data;

  async function handleToggle(role: SystemRoleConfigItem): Promise<void> {
    if (!canManage || togglingRoleId) return;
    const nextState = !role.isEnabled;
    setTogglingRoleId(role.id);

    try {
      await toggleFarmSystemRole(farmId, role.id, nextState);
      notify(
        "success",
        nextState
          ? t("farms.roles.toggleEnabled", { name: role.name })
          : t("farms.roles.toggleDisabled", { name: role.name }),
      );
      configResource.reload();
    } catch (caught) {
      notify("error", caught instanceof ApiError ? friendlyErrorMessage(caught, t) : t("farms.roles.updateRoleFailed"));
    } finally {
      setTogglingRoleId(null);
    }
  }

  async function handleDeleteRole(): Promise<void> {
    if (!roleToDelete) return;
    setDeletingBusy(true);

    try {
      await deleteFarmCustomRole(farmId, roleToDelete.id);
      notify("success", t("farms.roles.deleteSuccess", { name: roleToDelete.name }));
      setRoleToDelete(null);
      configResource.reload();
    } catch (caught) {
      notify("error", caught instanceof ApiError ? friendlyErrorMessage(caught, t) : t("farms.roles.deleteFailed"));
    } finally {
      setDeletingBusy(false);
    }
  }

  if (configResource.loading) {
    return <CardSkeleton />;
  }

  if (configResource.error || !data) {
    return (
      <ErrorState
        error={configResource.error ?? new ApiError(500, t("farms.roles.loadFailed"))}
        onRetry={configResource.reload}
      />
    );
  }

  return (
    <div className="stack" style={{ gap: "1.5rem" }}>
      {/* 1. Custom Farm Roles */}
      <Panel
        title={t("farms.roles.customTitle")}
        eyebrow={t("farms.roles.locationSpecific")}
        actions={
          canManage ? (
            <Button
              variant="primary"
              onClick={() => setShowCreateDialog(true)}
            >
              + {t("farms.roles.addCustomRole")}
            </Button>
          ) : null
        }
      >
        <p style={{ color: "var(--ink-muted, #64748b)", fontSize: "0.875rem", marginBottom: "1rem" }}>
          {t("farms.roles.customDescription")}
        </p>

        {data.customRoles.length === 0 ? (
          <EmptyState
            title={t("farms.roles.noCustomTitle")}
            description={t("farms.roles.noCustomDescription")}
          />
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 280px), 1fr))", gap: "1rem" }}>
            {data.customRoles.map((role) => (
              <div
                key={role.id}
                style={{
                  border: "1px solid var(--line, #e5e7eb)",
                  borderRadius: "10px",
                  padding: "1rem",
                  backgroundColor: "var(--surface, #fff)",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
                }}
              >
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.35rem" }}>
                    <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 600 }}>{role.name}</h3>
                    <span
                      style={{
                        fontSize: "0.7rem",
                        fontWeight: 700,
                        padding: "2px 6px",
                        borderRadius: "4px",
                        backgroundColor: "rgba(46, 125, 50, 0.12)",
                        color: "var(--moss, #2e7d32)",
                      }}
                    >
                      {t("farms.roles.rank", { rank: role.rank })}
                    </span>
                  </div>
                  {role.description && (
                    <p style={{ fontSize: "0.8rem", color: "var(--ink-muted, #64748b)", margin: "0.25rem 0 0.5rem" }}>
                      {role.description}
                    </p>
                  )}
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.3rem", marginTop: "0.5rem" }}>
                    {role.permissions.map((p) => (
                      <span
                        key={p.id}
                        style={{
                          fontSize: "0.68rem",
                          backgroundColor: "var(--surface-sunken, #f3f4f6)",
                          padding: "1px 6px",
                          borderRadius: "4px",
                          color: "var(--ink-secondary, #475569)",
                        }}
                      >
                        {p.name}
                      </span>
                    ))}
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginTop: "1rem",
                    paddingTop: "0.6rem",
                    borderTop: "1px solid var(--line, #f1f5f9)",
                    fontSize: "0.78rem",
                    color: "var(--ink-muted, #64748b)",
                  }}
                >
                  <span>{t("farms.roles.userCount", { count: role.userCount })}</span>
                  {canManage && (
                    <div style={{ display: "flex", gap: "0.5rem" }}>
                      <button
                        type="button"
                        onClick={() => setRoleToEdit(role)}
                        style={{
                          background: "none",
                          border: "none",
                          color: "var(--moss, #2e7d32)",
                          cursor: "pointer",
                          fontWeight: 600,
                          fontSize: "0.78rem",
                        }}
                      >
                        {t("common.edit")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setRoleToDelete(role)}
                        style={{
                          background: "none",
                          border: "none",
                          color: "var(--crimson, #dc2626)",
                          cursor: "pointer",
                          fontWeight: 600,
                          fontSize: "0.78rem",
                        }}
                      >
                        {t("common.delete")}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      {/* 2. Inherited Company Roles (Toggleable catalogue) */}
      <Panel
        title={t("farms.roles.inheritedTitle")}
        eyebrow={t("farms.roles.inheritedEyebrow")}
      >
        <p style={{ color: "var(--ink-muted, #64748b)", fontSize: "0.875rem", marginBottom: "1rem" }}>
          {t("farms.roles.inheritedDescription")}
        </p>

        {data.systemRoles.length === 0 ? (
          <EmptyState
            title={t("farms.roles.noInheritedTitle")}
            description={t("farms.roles.noInheritedDescription")}
          />
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 280px), 1fr))", gap: "0.75rem" }}>
            {data.systemRoles.map((role) => {
              const isToggling = togglingRoleId === role.id;
              return (
                <div
                  key={role.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "0.75rem 1rem",
                    border: "1px solid var(--line, #e5e7eb)",
                    borderRadius: "8px",
                    backgroundColor: role.isEnabled ? "var(--surface, #fff)" : "var(--surface-sunken, #f9fafb)",
                    opacity: role.isEnabled ? 1 : 0.65,
                    transition: "all 0.2s ease",
                  }}
                >
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                      <strong style={{ fontSize: "0.9rem" }}>{role.name}</strong>
                      <span
                        style={{
                          fontSize: "0.65rem",
                          padding: "1px 5px",
                          borderRadius: "3px",
                          backgroundColor: "rgba(2, 132, 199, 0.1)",
                          color: "var(--color-primary, #0284c7)",
                          fontWeight: 600,
                        }}
                      >
                        {t("farms.roles.inherited")}
                      </span>
                      <span
                        style={{
                          fontSize: "0.65rem",
                          padding: "1px 5px",
                          borderRadius: "3px",
                          backgroundColor: "var(--surface-muted, #e2e8f0)",
                          color: "var(--ink-muted, #475569)",
                          fontWeight: 600,
                        }}
                      >
                        {role.scopeLevel}
                      </span>
                    </div>
                    <span style={{ fontSize: "0.72rem", color: "var(--ink-muted, #64748b)", display: "block" }}>
                      {t("farms.roles.permissionsRank", { permissions: role.permissionCount, rank: role.rank })}
                    </span>
                  </div>

                  {canManage && (
                    <button
                      type="button"
                      disabled={isToggling}
                      onClick={() => handleToggle(role)}
                      style={{
                        padding: "4px 10px",
                        borderRadius: "999px",
                        fontSize: "0.75rem",
                        fontWeight: 700,
                        border: "1px solid",
                        cursor: isToggling ? "wait" : "pointer",
                        backgroundColor: role.isEnabled ? "rgba(46, 125, 50, 0.12)" : "rgba(100, 116, 139, 0.12)",
                        borderColor: role.isEnabled ? "var(--moss, #2e7d32)" : "var(--ink-muted, #94a3b8)",
                        color: role.isEnabled ? "var(--moss, #2e7d32)" : "var(--ink-muted, #64748b)",
                      }}
                    >
                      {isToggling ? "…" : role.isEnabled ? t("farms.roles.enabled") : t("farms.roles.disabled")}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      {/* Create / Edit Dialog */}
      {(showCreateDialog || roleToEdit) && (
        <CustomRoleDialog
          farmId={farmId}
          role={roleToEdit}
          onClose={() => {
            setShowCreateDialog(false);
            setRoleToEdit(null);
          }}
          onSaved={() => {
            setShowCreateDialog(false);
            setRoleToEdit(null);
            notify("success", roleToEdit ? t("farms.roles.updatedSuccess") : t("farms.roles.createdSuccess"));
            configResource.reload();
          }}
        />
      )}

      {/* Delete Confirmation */}
      {roleToDelete && (
        <ConfirmDialog
          title={t("farms.roles.deleteTitle", { name: roleToDelete.name })}
          description={t("farms.roles.deleteDescription")}
          confirmLabel={t("farms.roles.deleteConfirm")}
          confirmVariant="danger"
          busy={deletingBusy}
          onConfirm={() => {
            void handleDeleteRole();
          }}
          onClose={() => setRoleToDelete(null)}
        />
      )}
    </div>
  );
}
