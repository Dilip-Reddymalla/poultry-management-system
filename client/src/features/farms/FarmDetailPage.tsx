import { useState, useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { ApiError } from "../../api/client.js";
import { fetchFarm, fetchSheds, setFarmActive } from "../../api/resources.js";
import type { Farm, Shed } from "../../api/types.js";
import { useAuth } from "../../auth/use-auth.js";
import { ConfirmDialog } from "../../components/Dialog.js";
import { ShedLegend, ShedStrip } from "../../components/ShedStrip.js";
import {
  Button,
  CardSkeleton,
  DetailList,
  EmptyState,
  ErrorState,
  Panel,
  StatusTag,
} from "../../components/ui.js";
import { useToast } from "../../components/use-toast.js";
import { useResource } from "../../hooks/useResource.js";
import { friendlyErrorMessage } from "../../lib/friendly-error.js";
import { PageHeader } from "../../layout/PageHeader.js";
import { formatNumber } from "../../lib/display.js";
import { setLastSelectedFarmId } from "../../lib/farm-selection.js";
import { FarmFormDialog } from "./FarmFormDialog.js";
import { FarmRolesTab } from "./FarmRolesTab.js";
import { FarmShiftTimingsTab } from "./FarmShiftTimingsTab.js";
import { SpeakButton } from "../../components/SpeakButton.js";

export function FarmDetailPage(): React.ReactElement {
  const { t } = useTranslation();
  const { id = "" } = useParams();
  const { can } = useAuth();
  const { notify } = useToast();

  const farm = useResource<Farm>(`farm:${id}`, () => fetchFarm(id));

  const sheds = useResource<Shed[]>(
    `farm-sheds:${id}`,
    (signal) => fetchSheds({ farmId: id }, signal),
    { enabled: can("shed:view") },
  );

  useEffect(() => {
    if (id) {
      setLastSelectedFarmId(id);
    }
  }, [id]);

  const [editing, setEditing] = useState(false);
  const [confirmingStatus, setConfirmingStatus] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [activeTab, setActiveTab] = useState<"overview" | "roles" | "shifts">("overview");

  const record = farm.data;
  const active = record?.status === "ACTIVE";
  const canToggle = active ? can("farm:deactivate") : can("farm:reactivate");

  const shedList = [...(sheds.data ?? [])].sort((a, b) =>
    a.number.localeCompare(b.number, undefined, { numeric: true }),
  );
  const capacity = shedList
    .filter((s) => !s.number.toLowerCase().includes("ac room"))
    .reduce((total, shed) => total + (shed.capacity ?? 0), 0);

  async function handleToggleStatus(): Promise<void> {
    if (!record) {
      return;
    }

    setStatusBusy(true);

    try {
      const updated = await setFarmActive(record.id, !active);

      farm.replace(updated);
      notify(
        "success",
        active
          ? t("farms.detail.deactivatedSuccess", { name: updated.name })
          : t("farms.detail.reactivatedSuccess", { name: updated.name }),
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

  if (farm.loading) {
    return (
      <div className="stack">
        <PageHeader title={t("farms.detail.title")} back={{ to: "/farms", label: t("farms.detail.allFarms") }} />
        <Panel>
          <CardSkeleton />
        </Panel>
      </div>
    );
  }

  if (farm.error || !record) {
    return (
      <div className="stack">
        <PageHeader title={t("farms.detail.title")} back={{ to: "/farms", label: t("farms.detail.allFarms") }} />
        <Panel>
          <ErrorState
            error={farm.error ?? new ApiError(404, t("error.farmNotFound"))}
            onRetry={farm.reload}
          />
        </Panel>
      </div>
    );
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow={`${record.company.name} · ${record.code}`}
        title={record.name}
        back={{ to: "/farms", label: t("farms.detail.allFarms") }}
        actions={
          <>
            {can("farm:update") ? (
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
                variant={active ? "danger" : "primary"}
                onClick={() => {
                  setConfirmingStatus(true);
                }}
              >
                {active ? t("common.deactivate") : t("common.reactivate")}
              </Button>
            ) : null}
          </>
        }
      />

      <div className="page-tab-nav">
        <button
          type="button"
          className={`button page-tab-nav__btn ${activeTab === "overview" ? "button--primary" : "button--ghost"}`}
          onClick={() => setActiveTab("overview")}
        >
          {t("farmDetail.overviewSheds")}
        </button>
        <button
          type="button"
          className={`button page-tab-nav__btn ${activeTab === "roles" ? "button--primary" : "button--ghost"}`}
          onClick={() => setActiveTab("roles")}
        >
          {t("farmDetail.rolesPermissions")}
        </button>
        <button
          type="button"
          className={`button page-tab-nav__btn ${activeTab === "shifts" ? "button--primary" : "button--ghost"}`}
          onClick={() => setActiveTab("shifts")}
        >
          {t("farmDetail.shiftSchedules")}
        </button>
      </div>

      {activeTab === "overview" && (
        <>
          <div className="split">
            <Panel>
              <header className="panel__head">
                <div>
                  <h2 className="panel__title">
                    {t("farms.detail.recordPanel")} <SpeakButton labelKey="farms.detail.recordPanel" />
                  </h2>
                </div>
              </header>
              <DetailList
                items={[
                  {
                    label: t("farms.detail.farmCode"),
                    value: <span className="numeric">{record.code}</span>,
                  },
                  { label: t("farms.company"), value: record.company.name },
                  {
                    label: t("farms.detail.companyCode"),
                    value: <span className="numeric">{record.company.code}</span>,
                  },
                  ...(record.company.website
                    ? [
                        {
                          label: "Company Website",
                          value: (
                            <a
                              href={
                                record.company.website.startsWith("http")
                                  ? record.company.website
                                  : `https://${record.company.website}`
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              className="table__link"
                              style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}
                            >
                              {record.company.website} ↗
                            </a>
                          ),
                        },
                      ]
                    : []),
                  {
                    label: "GPS Coordinates",
                    value:
                      record.latitude && record.longitude ? (
                        <span className="numeric">
                          {record.latitude.toFixed(5)}, {record.longitude.toFixed(5)}
                        </span>
                      ) : (
                        <span style={{ color: "var(--text-muted, #64748b)" }}>{t("farmDetail.notConfigured")}</span>
                      ),
                  },
                  {
                    label: "Geofence Radius",
                    value: (
                      <span className="numeric">
                        {record.geofenceRadius
                          ? `${record.geofenceRadius}m (${(record.geofenceRadius / 1000).toFixed(1)} KM)`
                          : "1000m (1.0 KM default)"}
                      </span>
                    ),
                  },
                  {
                    label: "Auto-Absent Feature",
                    value: record.autoAbsentEnabled !== false ? (
                      <span style={{ color: "var(--moss, #2e7d32)", fontWeight: 600 }}>
                        {t("farmDetail.autoAbsentEnabled", {
                          minutes: record.autoAbsentGraceMinutes ?? 5,
                        })}
                      </span>
                    ) : (
                      <span style={{ color: "var(--rust, #dc2626)", fontWeight: 600 }}>{t("farmDetail.autoAbsentDisabled")}</span>
                    ),
                  },
                  { label: t("common.status"), value: <StatusTag status={record.status} /> },
                ]}
              />
            </Panel>

            {can("shed:view") ? (
              <Panel>
                <header className="panel__head">
                  <div>
                    <h2 className="panel__title">
                      {t("farms.detail.capacityPanel")} <SpeakButton labelKey="farms.detail.capacityPanel" />
                    </h2>
                  </div>
                </header>
                <DetailList
                  items={[
                    {
                      label: t("farms.detail.sheds"),
                      value: (
                        <span className="numeric">
                          {formatNumber(shedList.length)}
                        </span>
                      ),
                    },
                    {
                      label: t("farms.detail.available"),
                      value: (
                        <span className="numeric">
                          {formatNumber(
                            shedList.filter((shed) => shed.status === "AVAILABLE")
                              .length,
                          )}
                        </span>
                      ),
                    },
                    {
                      label: t("farms.detail.birdCapacity"),
                      value: (
                        <span className="numeric">{formatNumber(capacity)}</span>
                      ),
                    },
                  ]}
                />
              </Panel>
            ) : null}
          </div>

          {can("shed:view") ? (
            <Panel bleed>
              <header className="panel__head">
                <div>
                  <p className="eyebrow">
                    {t("farms.detail.shedBoardEyebrow")} <SpeakButton labelKey="farms.detail.shedBoardEyebrow" />
                  </p>
                  <h2 className="panel__title">
                    {t("farms.detail.shedBoardTitle")} <SpeakButton labelKey="farms.detail.shedBoardTitle" />
                  </h2>
                </div>
                <div className="panel__actions">
                  <ShedLegend />
                  <Link className="button button--secondary" to={`/sheds?farmId=${id}`}>
                    {t("farms.detail.manageSheds")}
                  </Link>
                </div>
              </header>
              {sheds.loading ? (
                <div className="panel__pad">
                  <CardSkeleton />
                </div>
              ) : sheds.error ? (
                <div className="panel__pad">
                  <ErrorState error={sheds.error} onRetry={sheds.reload} />
                </div>
              ) : shedList.length === 0 ? (
                <div className="panel__pad">
                  <EmptyState
                    title={t("farms.detail.noSheds.title")}
                    description={t("farms.detail.noSheds.description")}
                  />
                </div>
              ) : (
                <div className="board">
                  <div className="board__row">
                    <div className="board__farm">
                      <span className="board__code numeric">{record.code}</span>
                      <span className="board__name">{record.name}</span>
                    </div>
                    <ShedStrip sheds={shedList} />
                  </div>
                </div>
              )}
            </Panel>
          ) : null}
        </>
      )}

      {activeTab === "roles" && <FarmRolesTab farmId={id} />}

      {activeTab === "shifts" && <FarmShiftTimingsTab farmId={id} />}

      {editing ? (
        <FarmFormDialog
          farm={record}
          onClose={() => {
            setEditing(false);
          }}
          onSaved={(updated) => {
            farm.replace(updated);
            setEditing(false);
            notify("success", t("farms.detail.farmUpdated"));
          }}
        />
      ) : null}

      {confirmingStatus ? (
        <ConfirmDialog
          title={active ? t("farms.detail.deactivateTitle") : t("farms.detail.reactivateTitle")}
          description={
            active
              ? t("farms.detail.deactivateDescription", { name: record.name })
              : t("farms.detail.reactivateDescription", { name: record.name })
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
        />
      ) : null}
    </div>
  );
}
