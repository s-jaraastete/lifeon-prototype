import clsx from "clsx";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { LuLoader } from "react-icons/lu";

type Tone = "primary" | "outline" | "danger";

const TONES: Record<Tone, string> = {
  primary: "bg-secondary text-white hover:bg-secondary-hover active:bg-secondary-pressed",
  outline: "border border-gray-300 bg-white text-gray-800 hover:bg-gray-100",
  danger: "bg-red-600 text-white hover:bg-red-700",
};

interface ActionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: Tone;
  size?: "sm" | "md";
  icon?: ReactNode;
  loading?: boolean;
}

/** Botón del módulo: usa solo utilidades de Tailwind (el `Button` compartido depende de clases `btn-*` que no existen en globals.css). */
export default function ActionButton({ tone = "primary", size = "md", icon, loading, disabled, className, children, type = "button", ...props }: ActionButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={clsx(
        "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg font-semibold transition-colors",
        "disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "h-9 px-3 text-xs" : "h-10 px-4 text-sm",
        TONES[tone],
        className
      )}
      {...props}
    >
      {loading ? <LuLoader className="size-4 animate-spin" /> : icon && <span className="[&>svg]:size-4">{icon}</span>}
      {children}
    </button>
  );
}
