"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import Image from "next/image";
import clsx from "clsx";
import { LuChevronRight, LuCircleAlert, LuCircleCheck, LuCircleX, LuX } from "react-icons/lu";
import Modal from "@/components/reusable/Modal";
import Toast from "@/components/reusable/Toast";

// ---------------------------------------------------------------- buttons

const BUTTON_TONES = {
  brand: "bg-primary text-white hover:bg-primary-hover",
  teal: "bg-secondary text-white hover:bg-secondary-hover",
  outline: "border border-secondary bg-white text-secondary hover:bg-teal-50",
  outlineBrand: "border border-primary bg-white text-primary hover:bg-red-50",
  danger: "bg-primary text-white hover:bg-primary-hover",
  ghost: "text-secondary hover:bg-teal-50",
  success: "bg-green-500 text-white hover:bg-green-600",
  outlineDanger: "border border-red-error-500 bg-white text-red-error-600 hover:bg-red-error-100",
} as const;

export type ButtonTone = keyof typeof BUTTON_TONES;

export function buttonClass(tone: ButtonTone, size: "md" | "lg" = "md"): string {
  return clsx(
    "inline-flex shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
    size === "lg" ? "h-12 px-5 text-base" : "h-10 px-4 text-sm",
    BUTTON_TONES[tone]
  );
}

export function LinkButton({
  children,
  onClick,
  tone = "teal",
}: {
  children: ReactNode;
  onClick: () => void;
  tone?: "teal" | "error";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx(
        "inline-flex cursor-pointer items-center gap-1 text-sm font-medium hover:underline",
        tone === "error" ? "text-red-error-600" : "text-secondary"
      )}
    >
      {children}
      <LuChevronRight className="size-4" />
    </button>
  );
}

/** Tarjeta de indicador (KPI) de los encabezados de módulo. */
export function StatCard({ label, value, children }: { label: string; value: string | number; children?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-[22px] border border-grey-300 bg-white p-5">
      <p className="truncate text-sm font-medium text-neutral-secondary">{label}</p>
      <p className="truncate text-[32px] font-semibold leading-[38px] text-neutral-primary">{value}</p>
      {children && <div className="flex min-h-5 items-center text-xs font-medium text-neutral-secondary">{children}</div>}
    </div>
  );
}

// ---------------------------------------------------------------- module header

/** Ícono, título y bajada del encabezado de módulo (misma lógica que los íconos exportados de Figma). */
export function ModuleHeading({
  icon,
  tileClassName,
  title,
  description,
}: {
  icon: ReactNode;
  /** Color pastel del cuadro del ícono. */
  tileClassName: string;
  title: string;
  description: ReactNode;
}) {
  return (
    <div className="flex max-w-[630px] items-start gap-4">
      <span
        aria-hidden
        className={clsx(
          "flex size-[53px] shrink-0 items-center justify-center rounded-[14px] text-neutral-primary [&>svg]:size-6",
          tileClassName
        )}
      >
        {icon}
      </span>
      <div>
        <h1 className="text-2xl font-semibold leading-8 text-neutral-primary">{title}</h1>
        <p className="text-base text-neutral-secondary">{description}</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- status & progress

/** Etiqueta redondeada de estado; el color lo define quien la usa. */
export function Pill({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", className)}>
      {children}
    </span>
  );
}

export function ProgressBar({ value, className }: { value: number; className?: string }) {
  return (
    <div className={clsx("h-1.5 overflow-hidden rounded-full bg-grey-300", className)}>
      <div className="h-full rounded-full bg-secondary" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

// ---------------------------------------------------------------- layout

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={clsx("rounded-2xl bg-white p-5", className)}>{children}</section>;
}

export function CardHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h2 className="text-lg font-medium text-neutral-primary">{title}</h2>
        {subtitle && <p className="text-sm text-neutral-tertiary">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 px-3 py-16 text-center">
      <Image src="/images/planning/empty-document.png" alt="" width={117} height={88} className="h-[88px] w-[117px] object-contain" />
      <div className="flex flex-col gap-1">
        <p className="text-base font-medium text-neutral-primary">{title}</p>
        <p className="text-sm text-neutral-secondary">{description}</p>
      </div>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------- menu

export interface MenuItem {
  label: string;
  icon: ReactNode;
  onClick: () => void;
  danger?: boolean;
}

/**
 * Popover menu anchored to its trigger; closes on outside click, Escape, scroll or resize.
 * Fixed positioning keeps it visible inside scrolling tables, flipping up near the viewport bottom.
 */
export function ActionMenu({
  trigger,
  items,
  align = "right",
}: {
  trigger: (props: { open: boolean; toggle: () => void }) => ReactNode;
  items: MenuItem[];
  align?: "left" | "right";
}) {
  const [position, setPosition] = useState<CSSProperties | null>(null);
  // Callback ref en estado: el compilador de React no permite leer refs desde el render prop.
  const [anchor, setAnchor] = useState<HTMLDivElement | null>(null);
  const open = position !== null;

  const toggle = () => {
    if (open || !anchor) return setPosition(null);
    const rect = anchor.getBoundingClientRect();
    const estimatedHeight = items.length * 44 + 16;
    const openUp = window.innerHeight - rect.bottom < estimatedHeight && rect.top > window.innerHeight - rect.bottom;
    setPosition({
      ...(openUp ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
      ...(align === "right" ? { right: window.innerWidth - rect.right } : { left: rect.left }),
    });
  };

  useEffect(() => {
    if (!open) return;
    const close = () => setPosition(null);
    const onDown = (e: MouseEvent) => {
      if (!anchor?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open, anchor]);

  const regular = items.filter((i) => !i.danger);
  const danger = items.filter((i) => i.danger);

  return (
    <div ref={setAnchor} className="relative">
      {trigger({ open, toggle })}
      {position && (
        <div
          role="menu"
          style={position}
          className="fixed z-50 min-w-[200px] rounded-xl bg-white py-1 shadow-[0_8px_24px_-4px_rgba(0,0,0,0.12)]"
        >
          {[regular, danger].map((group, gi) =>
            group.length === 0 ? null : (
              <div key={gi} className={clsx(gi === 1 && regular.length > 0 && "border-t border-grey-300")}>
                {group.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setPosition(null);
                      item.onClick();
                    }}
                    className={clsx(
                      "flex w-full cursor-pointer items-center gap-2 whitespace-nowrap px-4 py-2.5 text-left text-base transition hover:bg-grey-100 [&>svg]:size-5",
                      item.danger ? "text-red-error-600" : "text-neutral-secondary"
                    )}
                  >
                    {item.icon}
                    {item.label}
                  </button>
                ))}
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- dialogs

export function ModalHeader({ icon, title, onClose }: { icon: ReactNode; title: string; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-grey-300 px-6 py-5">
      <h3 className="flex items-center gap-2 text-xl font-medium text-neutral-primary [&>svg]:size-6 [&>svg]:text-secondary">
        {icon}
        {title}
      </h3>
      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar"
        className="flex size-[35px] cursor-pointer items-center justify-center rounded-lg border border-grey-300 text-neutral-secondary hover:bg-grey-100"
      >
        <LuX className="size-5" />
      </button>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancelar",
  tone = "danger",
  busy,
  onConfirm,
  onCancel,
  onDismiss,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "danger" | "teal";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  /** Backdrop/Escape; defaults to onCancel. */
  onDismiss?: () => void;
}) {
  return (
    <Modal open={open} onClose={onDismiss ?? onCancel} size="xs">
      <div className="mx-auto w-full max-w-[480px]">
        <h3 className="flex items-center gap-2 border-b border-grey-300 px-6 py-5 text-xl font-medium text-neutral-primary">
          <LuCircleAlert className="size-6 text-red-error-500" />
          {title}
        </h3>
        <p className="px-6 pt-5 text-base text-neutral-secondary">{description}</p>
        <div className="grid grid-cols-2 gap-4 p-6">
          <button type="button" onClick={onCancel} className={buttonClass("outline", "lg")}>
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={buttonClass(tone === "danger" ? "danger" : "teal", "lg")}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- toast

export type ToastState = { tone: "success" | "error"; message: string } | null;

export function PlanningToast({ toast, onClose }: { toast: ToastState; onClose: () => void }) {
  const isError = toast?.tone === "error";
  return (
    <Toast open={Boolean(toast)} onClose={onClose} duration={4000}>
      <div className="flex items-center gap-3">
        {isError ? (
          <LuCircleX className="size-5 shrink-0 fill-red-error-500 text-white" />
        ) : (
          <LuCircleCheck className="size-5 shrink-0 fill-green-500 text-white" />
        )}
        <p className="flex-1 text-base text-neutral-primary">{toast?.message}</p>
        <LuX className="size-5 shrink-0 text-neutral-primary" aria-hidden />
      </div>
    </Toast>
  );
}

// ---------------------------------------------------------------- formatting

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** "2026-09-23" → "23 sep 2026". */
export function formatYmd(ymd: string): string {
  if (!/^\d{4}-\d{2}-\d{2}/.test(ymd)) return ymd;
  return `${ymd.slice(8, 10)} ${MONTHS[Number(ymd.slice(5, 7)) - 1]} ${ymd.slice(0, 4)}`;
}

/** ISO timestamp → "15 oct 2026, 10:12" in local time. */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const time = d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
  return `${String(d.getDate()).padStart(2, "0")} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${time}`;
}

export function formatBytes(bytes?: string | number): string {
  const n = Number(bytes);
  if (!n) return "";
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}
