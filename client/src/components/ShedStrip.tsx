import { useTranslation } from "react-i18next";
import type { Shed } from "../api/types.js";
import { formatNumber, statusLabel, statusTone } from "../lib/display.js";
import { SpeakButton } from "./SpeakButton.js";

/**
 * The signature view: a farm is a numbered row of sheds, so draw it that way.
 * Each cell is one shed, tinted by status, with its capacity underneath.
 */
export function ShedStrip({
  sheds,
  onSelect,
}: {
  sheds: Shed[];
  onSelect?: (shed: Shed) => void;
}): React.ReactElement {
  return (
    <ul className="strip">
      {sheds.map((shed) => {
        const isAcRoom = shed.number.toLowerCase().includes("ac room");
        const content = (
          <>
            <span className="strip__number numeric">{shed.number}</span>
            {!isAcRoom && (
              <span className="strip__capacity numeric">
                {formatNumber(shed.capacity ?? 0)}
              </span>
            )}
            <span className="visually-hidden">
              {shed.number}, {statusLabel(shed.status)}
              {!isAcRoom && `, ${formatNumber(shed.capacity ?? 0)} birds`}
            </span>
          </>
        );

        const className = `strip__cell strip__cell--${statusTone(shed.status)}`;

        return (
          <li key={shed.id}>
            {onSelect ? (
              <button
                type="button"
                className={className}
                title={`Shed ${shed.number} · ${statusLabel(shed.status)}`}
                onClick={() => {
                  onSelect(shed);
                }}
              >
                {content}
              </button>
            ) : (
              <span
                className={className}
                title={`Shed ${shed.number} · ${statusLabel(shed.status)}`}
              >
                {content}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function ShedLegend(): React.ReactElement {
  const { t } = useTranslation();
  const entries = [
    { tone: "running", label: t("sheds.available"), labelKey: "sheds.available" },
    { tone: "busy", label: t("sheds.occupied"), labelKey: "sheds.occupied" },
    { tone: "attention", label: t("sheds.maintenance"), labelKey: "sheds.maintenance" },
    { tone: "idle", label: t("common.inactive"), labelKey: "common.inactive" },
  ];

  return (
    <ul className="legend">
      {entries.map((entry) => (
        <li className="legend__item" key={entry.tone}>
          <span className={`legend__swatch legend__swatch--${entry.tone}`} />
          {entry.label}
          <SpeakButton labelKey={entry.labelKey} />
        </li>
      ))}
    </ul>
  );
}
