import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { ApiError } from "../../api/client.js";
import { fetchCompany, fetchFarms } from "../../api/resources.js";
import type { Company, Farm } from "../../api/types.js";
import { useAuth } from "../../auth/use-auth.js";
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
import { SpeakButton } from "../../components/SpeakButton.js";
import { useResource } from "../../hooks/useResource.js";
import { PageHeader } from "../../layout/PageHeader.js";
import { formatNumber } from "../../lib/display.js";
import { CompanyFormDialog } from "./CompanyFormDialog.js";
import { CompanyRolesTab } from "./CompanyRolesTab.js";
import { CompanyShiftTimingsTab } from "./CompanyShiftTimingsTab.js";

export function CompanyDetailPage(): React.ReactElement {
  const { id = "" } = useParams();
  const { t } = useTranslation();
  const { can } = useAuth();
  const { notify } = useToast();

  const company = useResource<Company>(`company:${id}`, () => fetchCompany(id));

  // fetchFarms is scope-limited server-side; a company user only ever gets their
  // own company's farms back, so filtering by id is safe for the global admin too.
  const farms = useResource<Farm[]>(
    `company-farms:${id}`,
    (signal) => fetchFarms("", signal),
    { enabled: can("farm:view") },
  );

  const [editing, setEditing] = useState(false);
  const [activeTab, setActiveTab] = useState<"overview" | "roles" | "shifts">("overview");

  const record = company.data;
  const farmList = (farms.data ?? []).filter(
    (farm) => farm.company.id === id,
  );

  if (company.loading) {
    return (
      <div className="stack">
        <PageHeader
          title={t("companies.detail.title")}
          back={{ to: "/companies", label: t("companies.detail.allCompanies") }}
        />
        <Panel>
          <CardSkeleton />
        </Panel>
      </div>
    );
  }

  if (company.error || !record) {
    return (
      <div className="stack">
        <PageHeader
          title={t("companies.detail.title")}
          back={{ to: "/companies", label: t("companies.detail.allCompanies") }}
        />
        <Panel>
          <ErrorState
            error={company.error ?? new ApiError(404, t("companies.detail.notFound"))}
            onRetry={company.reload}
          />
        </Panel>
      </div>
    );
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow={record.code}
        title={record.name}
        back={{ to: "/companies", label: t("companies.detail.allCompanies") }}
        actions={
          can("company:update") ? (
            <Button
              variant="secondary"
              onClick={() => {
                setEditing(true);
              }}
            >
              {t("common.edit")}
            </Button>
          ) : null
        }
      />

      <div className="page-tab-nav">
        <button
          type="button"
          className={`button page-tab-nav__btn ${activeTab === "overview" ? "button--primary" : "button--ghost"}`}
          onClick={() => setActiveTab("overview")}
        >
          {t("companies.detail.overviewTab")}
        </button>
        <button
          type="button"
          className={`button page-tab-nav__btn ${activeTab === "roles" ? "button--primary" : "button--ghost"}`}
          onClick={() => setActiveTab("roles")}
        >
          {t("companies.detail.rolesTab")}
        </button>
        <button
          type="button"
          className={`button page-tab-nav__btn ${activeTab === "shifts" ? "button--primary" : "button--ghost"}`}
          onClick={() => setActiveTab("shifts")}
        >
          {t("companies.detail.shiftsTab")}
        </button>
      </div>

      {activeTab === "overview" && (
        <>
          <div className="split">
            <Panel title={t("companies.detail.recordPanel")}>
              <DetailList
                items={[
                  {
                    label: t("companies.detail.companyCode"),
                    value: <span className="numeric">{record.code}</span>,
                  },
                  { label: t("common.name"), value: record.name },
                  {
                    label: t("companies.detail.logo"),
                    value: record.logoUrl ? (
                      <img
                        src={record.logoUrl}
                        alt={t("companies.detail.logoAlt", { name: record.name })}
                        style={{
                          maxHeight: "36px",
                          maxWidth: "120px",
                          objectFit: "contain",
                          borderRadius: "4px",
                          verticalAlign: "middle",
                        }}
                      />
                    ) : (
                      <span className="text-muted">{t("companies.detail.noLogo")}</span>
                    ),
                  },
                  {
                    label: t("companies.detail.website"),
                    value: record.website ? (
                      <a
                        href={record.website.startsWith("http") ? record.website : `https://${record.website}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="table__link"
                        style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}
                      >
                        {record.website} ↗
                      </a>
                    ) : (
                      <span className="text-muted">—</span>
                    ),
                  },
                  {
                    label: t("companies.detail.farms"),
                    value: (
                      <span className="numeric">
                        {record.farmCount === undefined
                          ? formatNumber(farmList.length)
                          : formatNumber(record.farmCount)}
                      </span>
                    ),
                  },
                ]}
              />
            </Panel>
          </div>

          {can("farm:view") ? (
            <Panel eyebrow={t("companies.detail.sitesEyebrow")} title={t("companies.detail.farmsTitle")} bleed>
              {farms.loading ? (
                <div className="panel__pad">
                  <CardSkeleton />
                </div>
              ) : farms.error ? (
                <div className="panel__pad">
                  <ErrorState error={farms.error} onRetry={farms.reload} />
                </div>
              ) : farmList.length === 0 ? (
                <div className="panel__pad">
                  <EmptyState
                    title={t("companies.detail.noFarmsTitle")}
                    description={t("companies.detail.noFarmsDescription")}
                  />
                </div>
              ) : (
                <div className="table-scroll">
                  <table className="table">
                    <thead>
                      <tr>
                        <th scope="col">{t("companies.detail.codeColumn")}</th>
                        <th scope="col">{t("common.farm")} <SpeakButton labelKey="common.farm" /></th>
                        <th scope="col">{t("common.status")} <SpeakButton labelKey="common.status" /></th>
                      </tr>
                    </thead>
                    <tbody>
                      {farmList.map((farm) => (
                        <tr key={farm.id}>
                          <td className="numeric" data-label={t("companies.detail.codeColumn")}>
                            {farm.code}
                          </td>
                          <td data-label={t("common.farm")}>
                            <Link className="table__link" to={`/farms/${farm.id}`}>
                              {farm.name}
                            </Link>
                          </td>
                          <td data-label={t("common.status")}>
                            <StatusTag status={farm.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          ) : null}
        </>
      )}

      {activeTab === "roles" && <CompanyRolesTab companyId={id} />}
      {activeTab === "shifts" && <CompanyShiftTimingsTab companyId={id} />}

      {editing ? (
        <CompanyFormDialog
          company={record}
          onClose={() => {
            setEditing(false);
          }}
          onSaved={(updated) => {
            company.replace(updated);
            setEditing(false);
            notify("success", t("companies.detail.updateSuccess"));
          }}
        />
      ) : null}
    </div>
  );
}
