
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

import type { ApiError } from "../api/client.js";
import type { Pagination as PaginationMeta } from "../api/types.js";
import { friendlyErrorMessage } from "../lib/friendly-error.js";
import { statusLabel, statusTone, type StatusTone } from "../lib/display.js";
import {
  EmptyCrateIcon,
  StatusAttentionIcon,
  StatusBusyIcon,
  StatusIdleIcon,
  StatusPromotedIcon,
  StatusReadyIcon,
  type IconProps,
} from "./icons.js";

/* Layout: Stack / Row / Card ---------------------------------------------- */

interface StackProps {
  gap?: "sm" | "md" | "lg";
  className?: string;
  children: React.ReactNode;
}

export function Stack({ gap = "md", className, children }: StackProps): React.ReactElement {
  return <div className={["stack", `stack--${gap}`, className].filter(Boolean).join(" ")}>{children}</div>;
}

interface RowProps {
  gap?: "sm" | "md" | "lg";
  align?: "start" | "center" | "end";
  wrap?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function Row({ gap = "md", align = "center", wrap = true, className, children }: RowProps): React.ReactElement {
  return <div className={["row", `row--${gap}`, `row--${align}`, wrap ? "row--wrap" : "", className].filter(Boolean).join(" ")}>{children}</div>;
}

interface CardProps {
  className?: string;
  children: React.ReactNode;
}

export function Card({ className, children }: CardProps): React.ReactElement {
  return <div className={["card", className].filter(Boolean).join(" ")}>{children}</div>;
}

interface BigButtonProps {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  title: string;
  hint?: string;
  tone?: "moss" | "clay" | "ink" | "rust";
  as?: "button" | "link";
  to?: string;
  onClick?: () => void;
  disabled?: boolean;
  disabledReason?: string;
  className?: string;
}

export function BigButton({
  icon: Icon,
  title,
  hint,
  tone = "ink",
  as = "button",
  to,
  onClick,
  disabled,
  disabledReason,
  className,
}: BigButtonProps): React.ReactElement {
  const cls = ["bigbutton", `bigbutton--${tone}`, className].filter(Boolean).join(" ");
  const inner = (
    <>
      <Icon className="bigbutton__icon" />
      <span className="bigbutton__text">
        <span className="bigbutton__title">{title}</span>
        {hint ? <span className="bigbutton__hint">{hint}</span> : null}
      </span>
      {disabledReason ? <span className="bigbutton__reason">{disabledReason}</span> : null}
    </>
  );
  if (as === "link" && to) {
    return (
      <Link to={to} className={cls}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" className={cls} onClick={onClick} disabled={disabled}>
      {inner}
    </button>
  );
}

/* Buttons ----------------------------------------------------------------- */

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "success";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  busy?: boolean;
}

export function Button({
  variant = "secondary",
  busy = false,
  disabled,
  className,
  children,
  ...rest
}: ButtonProps): React.ReactElement {
  return (
    <button
      {...rest}
      className={["button", `button--${variant}`, className]
        .filter(Boolean)
        .join(" ")}
      disabled={disabled ?? busy}
      aria-busy={busy || undefined}
    >
      {busy ? <span className="button__spinner" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}

/* Surfaces ---------------------------------------------------------------- */

interface PanelProps {
  title?: string;
  eyebrow?: string;
  actions?: React.ReactNode;
  bleed?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function Panel({
  title,
  eyebrow,
  actions,
  bleed = false,
  className,
  children,
}: PanelProps): React.ReactElement {
  return (
    <section className={["panel", className].filter(Boolean).join(" ")}>
      {title || actions ? (
        <header className="panel__head">
          <div>
            {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
            {title ? <h2 className="panel__title">{title}</h2> : null}
          </div>
          {actions ? <div className="panel__actions">{actions}</div> : null}
        </header>
      ) : null}
      <div className={bleed ? "panel__body panel__body--bleed" : "panel__body"}>
        {children}
      </div>
    </section>
  );
}

/**
 * A status chip that is *read without reading*: the tone drives both the
 * colour and a matching symbol, so a present day and an absent day never look
 * alike even to a user who cannot read the label. The text label stays as a
 * secondary cue, and the full word is still exposed to screen readers.
 */
const STATUS_TONE_ICONS: Record<StatusTone, (p: IconProps) => React.ReactElement> = {
  running: StatusReadyIcon,
  busy: StatusBusyIcon,
  attention: StatusAttentionIcon,
  idle: StatusIdleIcon,
  promoted: StatusPromotedIcon,
};

export function StatusTag({ status }: { status: string }): React.ReactElement {
  const tone = statusTone(status);
  const Icon = STATUS_TONE_ICONS[tone];

  return (
    <span className={`tag tag--${tone}`}>
      <span className="tag__glyph" aria-hidden="true">
        <Icon />
      </span>
      <span className="tag__label">{statusLabel(status)}</span>
    </span>
  );
}

/* Form fields ------------------------------------------------------------- */

interface FieldShellProps {
  id: string;
  label: React.ReactNode;
  // `| undefined` spelled out because callers pass straight through from an
  // optional API error, and exactOptionalPropertyTypes is on.
  hint?: React.ReactNode;
  errors?: string[] | undefined;
  required?: boolean | undefined;
  children: React.ReactNode;
}

function FieldShell({
  id,
  label,
  hint,
  errors,
  required,
  children,
}: FieldShellProps): React.ReactElement {
  const message = errors?.[0];

  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
        {required ? <span className="field__required"> *</span> : null}
      </label>
      {children}
      {hint && !message ? <p className="field__hint">{hint}</p> : null}
      {message ? (
        <p className="field__error" id={`${id}-error`}>
          {message}
        </p>
      ) : null}
    </div>
  );
}

interface TextFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: React.ReactNode;
  hint?: React.ReactNode;
  errors?: string[] | undefined;
  endAdornment?: React.ReactNode | undefined;
}

export function TextField({
  id,
  label,
  hint,
  errors,
  className,
  endAdornment,
  ...rest
}: TextFieldProps): React.ReactElement {
  return (
    <FieldShell id={id} label={label} hint={hint} errors={errors} required={rest.required}>
      {endAdornment ? (
        <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
          <input
            {...rest}
            id={id}
            className={["input", errors?.length ? "input--invalid" : "", className]
              .filter(Boolean)
              .join(" ")}
            style={{ width: "100%", paddingRight: "2.5rem", ...rest.style }}
            aria-invalid={errors?.length ? true : undefined}
            aria-describedby={errors?.length ? `${id}-error` : undefined}
          />
          <div
            style={{
              position: "absolute",
              right: "0.5rem",
              top: "50%",
              transform: "translateY(-50%)",
              display: "flex",
              alignItems: "center",
              zIndex: 1,
            }}
          >
            {endAdornment}
          </div>
        </div>
      ) : (
        <input
          {...rest}
          id={id}
          className={["input", errors?.length ? "input--invalid" : "", className]
            .filter(Boolean)
            .join(" ")}
          aria-invalid={errors?.length ? true : undefined}
          aria-describedby={errors?.length ? `${id}-error` : undefined}
        />
      )}
    </FieldShell>
  );
}

interface SelectFieldProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  id: string;
  label: React.ReactNode;
  hint?: React.ReactNode;
  errors?: string[] | undefined;
  children: React.ReactNode;
}

export function SelectField({
  id,
  label,
  hint,
  errors,
  className,
  children,
  ...rest
}: SelectFieldProps): React.ReactElement {
  return (
    <FieldShell id={id} label={label} hint={hint} errors={errors} required={rest.required}>
      <select
        {...rest}
        id={id}
        className={["input", "select", errors?.length ? "input--invalid" : "", className]
          .filter(Boolean)
          .join(" ")}
        aria-invalid={errors?.length ? true : undefined}
        aria-describedby={errors?.length ? `${id}-error` : undefined}
      >
        {children}
      </select>
    </FieldShell>
  );
}

/** Whatever the form as a whole got wrong, above the fields. */
export function FormAlert({
  error,
}: {
  error: ApiError | null;
}): React.ReactElement | null {
  const { t } = useTranslation();

  if (!error) {
    return null;
  }

  return (
    <div className="alert alert--error" role="alert">
      <p className="alert__title">{friendlyErrorMessage(error, t)}</p>
      {error.formErrors.length > 0 ? (
        <ul className="alert__list">
          {error.formErrors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/* States ------------------------------------------------------------------ */

export function Spinner({ label }: { label?: string }): React.ReactElement {
  const { t } = useTranslation();
  return (
    <span className="spinner" role="status">
      <span className="visually-hidden">{label ?? t("common.loading")}</span>
    </span>
  );
}

export function TableSkeleton({
  rows = 6,
  columns = 4,
}: {
  rows?: number;
  columns?: number;
}): React.ReactElement {
  return (
    <div className="skeleton-table" aria-hidden="true">
      {Array.from({ length: rows }, (_, rowIndex) => (
        <div className="skeleton-table__row" key={rowIndex}>
          {Array.from({ length: columns }, (_, columnIndex) => (
            <span className="skeleton" key={columnIndex} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function CardSkeleton(): React.ReactElement {
  return (
    <div className="skeleton-card" aria-hidden="true">
      <span className="skeleton skeleton--sm" />
      <span className="skeleton skeleton--lg" />
      <span className="skeleton skeleton--sm" />
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: React.ReactNode;
  description: React.ReactNode;
  action?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
}): React.ReactElement {
  const Icon = icon ?? EmptyCrateIcon;
  return (
    <div className="empty">
      <span className="empty__icon" aria-hidden="true">
        <Icon />
      </span>
      <h3 className="empty__title">{title}</h3>
      <p className="empty__text">{description}</p>
      {action ? <div className="empty__action">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  error,
  onRetry,
}: {
  error: ApiError;
  onRetry?: () => void;
}): React.ReactElement {
  const { t } = useTranslation();
  return (
    <div className="alert alert--error" role="alert">
      <span className="alert__icon" aria-hidden="true">
        <StatusAttentionIcon />
      </span>
      <div className="alert__body">
        <p className="alert__title">
          {error.isForbidden ? t("error.notAvailableToRole") : t("error.couldNotLoad")}
        </p>
        <p className="alert__text">{friendlyErrorMessage(error, t)}</p>
      </div>
      {onRetry && !error.isForbidden ? (
        <Button variant="secondary" onClick={onRetry}>
          {t("common.tryAgain")}
        </Button>
      ) : null}
    </div>
  );
}

/* Data display ------------------------------------------------------------ */

export function DetailList({
  items,
}: {
  items: { label: React.ReactNode; value: React.ReactNode }[];
}): React.ReactElement {
  return (
    <dl className="detail-list">
      {items.map((item, index) => (
        <div className="detail-list__row" key={index}>
          <dt className="detail-list__label">{item.label}</dt>
          <dd className="detail-list__value">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Pagination({
  pagination,
  onPageChange,
}: {
  pagination: PaginationMeta;
  onPageChange: (page: number) => void;
}): React.ReactElement {
  const { t } = useTranslation();
  const { page, limit, total, totalPages } = pagination;

  const first = total === 0 ? 0 : (page - 1) * limit + 1;
  const last = Math.min(page * limit, total);

  return (
    <div className="pagination">
      <p className="pagination__summary numeric">
        {first}–{last} {t("common.of")} {total}
      </p>
      <div className="pagination__controls">
        <Button
          variant="secondary"
          onClick={() => {
            onPageChange(page - 1);
          }}
          disabled={page <= 1}
        >
          {t("common.previous")}
        </Button>
        <span className="pagination__page numeric">
          {page} / {Math.max(totalPages, 1)}
        </span>
        <Button
          variant="secondary"
          onClick={() => {
            onPageChange(page + 1);
          }}
          disabled={page >= totalPages}
        >
          {t("common.next")}
        </Button>
      </div>
    </div>
  );
}
