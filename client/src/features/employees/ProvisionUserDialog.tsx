import { useState } from "react";
import { useTranslation } from "react-i18next";

import { ApiError } from "../../api/client.js";
import { fetchRoles, provisionEmployeeUser } from "../../api/resources.js";
import type { Employee, Role } from "../../api/types.js";
import { Dialog } from "../../components/Dialog.js";
import {
  Button,
  FormAlert,
  SelectField,
  Spinner,
  TextField,
} from "../../components/ui.js";
import { SpeakButton } from "../../components/SpeakButton.js";
import { useResource } from "../../hooks/useResource.js";

interface ProvisionUserDialogProps {
  employee: Employee;
  onClose: () => void;
  onProvisioned: () => void;
}

/** Gives an existing employee a login. Roles come from `GET /api/roles`. */
export function ProvisionUserDialog({
  employee,
  onClose,
  onProvisioned,
}: ProvisionUserDialogProps): React.ReactElement {
  const { t } = useTranslation();
  const roles = useResource<Role[]>(`roles:${employee.farm?.id ?? "all"}`, () => fetchRoles(employee.farm?.id));

  const [email, setEmail] = useState("");
  const [roleId, setRoleId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      await provisionEmployeeUser(employee.id, {
        email,
        roleId,
        password: password.trim() ? password.trim() : undefined,
      });
      onProvisioned();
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
      title={t("employees.provision.title")}
      description={t("employees.provision.description", { name: employee.name })}
      onClose={onClose}
    >
      <form className="dialog__form" onSubmit={handleSubmit} noValidate>
        <FormAlert error={error} />
        {roles.error ? <FormAlert error={roles.error} /> : null}

        <TextField
          id="user-email"
          label={<>{t("employees.provision.workEmail")} <SpeakButton labelKey="employees.provision.workEmail" /></>}
          type="email"
          autoComplete="off"
          required
          value={email}
          hint={<>{t("employees.provision.emailHint")} <SpeakButton labelKey="employees.provision.emailHint" /></>}
          errors={error?.fieldErrors.email}
          onChange={(event) => {
            setEmail(event.target.value);
          }}
        />

        {roles.loading ? (
          <p className="field__hint">
            <Spinner label={t("employees.provision.loadingRoles")} /> {t("employees.provision.loadingRoles")} <SpeakButton labelKey="employees.provision.loadingRoles" />
          </p>
        ) : (
          <SelectField
            id="user-role"
            label={<>{t("employees.provision.role")} <SpeakButton labelKey="employees.provision.role" /></>}
            required
            value={roleId}
            hint={<>{t("employees.provision.roleHint")} <SpeakButton labelKey="employees.provision.roleHint" /></>}
            errors={error?.fieldErrors.roleId}
            onChange={(event) => {
              setRoleId(event.target.value);
            }}
          >
            <option value="">{t("employees.provision.selectRole")}</option>
            {(roles.data ?? []).map((role) => (
              <option key={role.id} value={role.id}>
                {role.name}
                {/*role.description ? ` — ${role.description}` : ""}*/}
              </option>
            ))}
          </SelectField>
        )}

        <div style={{ position: "relative" }}>
          <TextField
            id="user-password"
            label={<>{t("employees.provision.passwordOptional")} <SpeakButton labelKey="employees.provision.passwordOptional" /></>}
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            value={password}
            hint={<>{t("employees.provision.passwordHint")} <SpeakButton labelKey="employees.provision.passwordHint" /></>}
            errors={error?.fieldErrors.password}
            onChange={(event) => {
              setPassword(event.target.value);
            }}
          />
          {password ? (
            <button
              type="button"
              style={{
                position: "absolute",
                right: "0.75rem",
                top: "2.1rem",
                background: "none",
                border: "none",
                cursor: "pointer",
                fontSize: "0.85rem",
                color: "var(--color-primary-600, #2563eb)",
              }}
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? t("employees.provision.hide") : t("employees.provision.show")}
            </button>
          ) : null}
        </div>

        <div className="dialog__footer">
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" variant="primary" busy={busy}>
            {t("employees.provision.createLogin")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
