import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { GarmentSvg, IconClose } from "./icons";

const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(" ");

/* ---------- Format ---------- */
/** 299000 -> "299.000đ" */
export const formatVnd = (n: number) => `${Math.round(n).toLocaleString("vi-VN").replace(/,/g, ".")}đ`;
/** ISO -> "27/11/2026" */
export const formatDate = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
};
/** ISO -> "14:05" */
export const formatTime = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

/* ---------- Button ---------- */
type ButtonVariant = "primary" | "secondary" | "brand" | "danger" | "ghost";
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: "lg" | "md" | "sm";
  block?: boolean;
  loading?: boolean;
}
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "lg", block, loading, className, disabled, children, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx("btn", `btn-${variant}`, size === "sm" && "btn-sm", size === "md" && "btn-md", block && "btn-block", loading && "is-loading", className)}
      disabled={disabled}
      aria-busy={loading || undefined}
      {...rest}
    >
      {children}
    </button>
  );
});

/* ---------- Form fields ---------- */
interface FieldProps {
  label?: ReactNode;
  required?: boolean;
  hint?: ReactNode;
  error?: ReactNode;
  children: (ids: { id: string; describedBy?: string; invalid: boolean }) => ReactNode;
  className?: string;
}
export function Field({ label, required, hint, error, children, className }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const describedBy = [errId, hintId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cx("field", className)}>
      {label && (
        <label className="label" htmlFor={id}>
          {label}
          {required && <span className="req" aria-hidden="true">*</span>}
        </label>
      )}
      {children({ id, describedBy, invalid: !!error })}
      {error && <p className="error-text" id={errId} role="alert">{error}</p>}
      {hint && <p className="hint" id={hintId}>{hint}</p>}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  function Input({ invalid, className, ...rest }, ref) {
    return <input ref={ref} className={cx("input", invalid && "is-error", className)} aria-invalid={invalid || undefined} {...rest} />;
  },
);
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }>(
  function Select({ invalid, className, children, ...rest }, ref) {
    return (
      <select ref={ref} className={cx("select", invalid && "is-error", className)} aria-invalid={invalid || undefined} {...rest}>
        {children}
      </select>
    );
  },
);
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }>(
  function Textarea({ invalid, className, ...rest }, ref) {
    return <textarea ref={ref} className={cx("textarea", invalid && "is-error", className)} aria-invalid={invalid || undefined} {...rest} />;
  },
);

export function Check({
  label,
  type = "checkbox",
  invalid,
  disabled,
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode; invalid?: boolean }) {
  return (
    <label className={cx("check", disabled && "is-disabled", invalid && "is-error", className)}>
      <input type={type} disabled={disabled} aria-invalid={invalid || undefined} {...rest} />
      <span>{label}</span>
    </label>
  );
}

/** Thẻ lựa chọn có radio (cách nhận, phương thức thanh toán). */
export function OptionCard({
  name,
  value,
  checked,
  disabled,
  onChange,
  title,
  meta,
  aside,
  children,
}: {
  name: string;
  value: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (v: string) => void;
  title: ReactNode;
  meta?: ReactNode;
  aside?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <label className={cx("option", checked && "is-selected", disabled && "is-disabled")}>
      <span className="check">
        <input type="radio" name={name} value={value} checked={checked} disabled={disabled} onChange={() => onChange(value)} />
      </span>
      <span className="option__body">
        <span className="option__title">{title}</span>
        {meta && <span className="option__meta" style={{ display: "block" }}>{meta}</span>}
        {children}
      </span>
      {aside && <span className="option__aside">{aside}</span>}
    </label>
  );
}

export function QtyStepper({
  value,
  min = 1,
  max = 99,
  onChange,
  disabled,
  label = "Số lượng",
}: {
  value: number;
  min?: number;
  max?: number;
  onChange: (v: number) => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <div className="qty" role="group" aria-label={label}>
      <button type="button" aria-label="Giảm" disabled={disabled || value <= min} onClick={() => onChange(value - 1)}>−</button>
      <input
        aria-label={label}
        inputMode="numeric"
        value={value}
        disabled={disabled}
        onChange={(e) => {
          const n = Number(e.target.value.replace(/\D/g, ""));
          if (!Number.isNaN(n)) onChange(Math.max(min, Math.min(max, n || min)));
        }}
      />
      <button type="button" aria-label="Tăng" disabled={disabled || value >= max} onClick={() => onChange(value + 1)}>+</button>
    </div>
  );
}

/* ---------- Size / color ---------- */
export interface SizeOption {
  size: string;
  available: number;
}
export function SizeChips({
  options,
  value,
  onChange,
  label = "Chọn size",
}: {
  options: SizeOption[];
  value?: string;
  onChange: (s: string) => void;
  label?: string;
}) {
  return (
    <div className="size-chips" role="radiogroup" aria-label={label}>
      {options.map((o) => {
        const out = o.available <= 0;
        const selected = value === o.size;
        return (
          <button
            key={o.size}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={out ? `${o.size} (hết hàng)` : o.size}
            className={cx("size-chip", selected && "is-selected", out && "is-out")}
            disabled={out}
            onClick={() => onChange(o.size)}
          >
            {o.size}
          </button>
        );
      })}
    </div>
  );
}

export interface SwatchOption {
  id: string;
  name: string;
  hex: string;
}
export function Swatches({ options, value, onChange }: { options: SwatchOption[]; value?: string; onChange: (id: string) => void }) {
  return (
    <div className="swatches" role="radiogroup" aria-label="Chọn màu">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          aria-label={o.name}
          title={o.name}
          className={cx("swatch", value === o.id && "is-selected")}
          style={{ background: o.hex }}
          onClick={() => onChange(o.id)}
        />
      ))}
    </div>
  );
}
export function SwatchDots({ colors }: { colors: SwatchOption[] }) {
  return (
    <span className="swatch-dots" aria-label={`${colors.length} màu`}>
      {colors.map((c) => (
        <i key={c.id} style={{ background: c.hex }} title={c.name} />
      ))}
    </span>
  );
}

/* ---------- Display ---------- */
type TagTone = "neutral" | "success" | "warning" | "danger" | "brand" | "info" | "dark";
export function Tag({ tone = "neutral", children }: { tone?: TagTone; children: ReactNode }) {
  return <span className={cx("tag", tone !== "neutral" && `tag-${tone}`)}>{children}</span>;
}

type AlertTone = "info" | "success" | "warning" | "danger";
export function Alert({ tone = "info", children, title }: { tone?: AlertTone; children: ReactNode; title?: ReactNode }) {
  return (
    <div className={cx("alert", `alert-${tone}`)} role={tone === "danger" ? "alert" : "status"}>
      <span>
        {title && <strong>{title} </strong>}
        {children}
      </span>
    </div>
  );
}

export function Price({ price, original, size = "md" }: { price: number; original?: number | null; size?: "md" | "lg" }) {
  const sale = original != null && original > price;
  return (
    <span className="row-sm" style={{ alignItems: "baseline" }}>
      <span className={cx(size === "lg" ? "t-price-lg" : "t-price", sale && "price-sale")}>{formatVnd(price)}</span>
      {sale && <span className="price-old"><span className="visually-hidden">Giá gốc </span>{formatVnd(original!)}</span>}
    </span>
  );
}

export function ProductImage({ kind, label, square, caption }: { kind: "top" | "bottom"; label?: string; square?: boolean; caption?: string }) {
  return (
    <div className={cx("ph", square && "ph--sq")} role="img" aria-label={label ?? "Ảnh sản phẩm"}>
      <GarmentSvg kind={kind} />
      {caption && <span className="ph__label" aria-hidden="true">{caption}</span>}
    </div>
  );
}

export function Spinner({ label = "Đang tải" }: { label?: string }) {
  return <div className="spinner" role="status" aria-label={label} />;
}

export function SkeletonText({ width = 80 }: { width?: 40 | 60 | 80 }) {
  return <div className={`skeleton-text w-${width}`} aria-hidden="true" />;
}

export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: ReactNode; text?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      {icon}
      <p className="empty__title">{title}</p>
      {text && <p className="empty__text">{text}</p>}
      {action}
    </div>
  );
}

export function Breadcrumb({ items }: { items: Array<{ label: string; to?: string; render?: ReactNode }> }) {
  return (
    <nav className="breadcrumb" aria-label="Đường dẫn">
      {items.map((it, i) => (
        <span key={i} className="row-sm" style={{ gap: 8 }}>
          {i > 0 && <span aria-hidden="true">/</span>}
          {i === items.length - 1 ? <span aria-current="page">{it.label}</span> : it.render ?? <span>{it.label}</span>}
        </span>
      ))}
    </nav>
  );
}

export function Timeline({
  steps,
  horizontal,
}: {
  steps: Array<{ label: string; time?: string; state: "done" | "current" | "todo" | "cancel" }>;
  horizontal?: boolean;
}) {
  return (
    <ol className={cx("timeline", horizontal && "timeline-h")}>
      {steps.map((s, i) => (
        <li key={i} className={cx(s.state === "done" && "is-done", s.state === "current" && "is-current", s.state === "cancel" && "is-cancel")} aria-current={s.state === "current" ? "step" : undefined}>
          <span className={s.state === "current" ? "t-strong" : undefined}>{s.label}</span>
          {s.time && <span className="t-caption">{s.time}</span>}
        </li>
      ))}
    </ol>
  );
}

/* ---------- Tabs ---------- */
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: Array<{ id: T; label: ReactNode; count?: number }>;
  value: T;
  onChange: (id: T) => void;
  label: string;
}) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={value === t.id}
          className={value === t.id ? "is-active" : undefined}
          onClick={() => onChange(t.id)}
        >
          {t.label}
          {t.count != null && <span className="count">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

/* ---------- Accordion ---------- */
export function Accordion({ items }: { items: Array<{ title: ReactNode; content: ReactNode; open?: boolean }> }) {
  return (
    <div className="acc">
      {items.map((it, i) => (
        <details key={i} open={it.open}>
          <summary>{it.title}</summary>
          <div className="acc__body">{it.content}</div>
        </details>
      ))}
    </div>
  );
}

/* ---------- Modal ---------- */
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  large,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  large?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const close = () => onCloseRef.current();
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current;
    const focusables = () =>
      Array.from(el?.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])') ?? []).filter(
        (n) => !n.hasAttribute("disabled"),
      );
    focusables()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "Tab") {
        const f = focusables();
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      prev?.focus();
    };
  }, [open]);
  if (!open) return null;
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className={cx("modal", large && "modal-lg")} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="modal__header">
          <h2 className="modal__title" id={titleId}>{title}</h2>
          <button type="button" className="icon-btn" aria-label="Đóng" onClick={onClose}>
            <IconClose />
          </button>
        </div>
        <div className="modal__body">{children}</div>
        {footer && <div className="modal__footer">{footer}</div>}
      </div>
    </div>
  );
}
