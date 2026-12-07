import { LoaderCircle, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/format";

type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "btn-fill bg-gold text-on-gold font-bold",
  secondary: "btn-fill bg-brand text-on-brand font-semibold",
  outline:
    "border border-navy text-navy bg-surface font-semibold hover:bg-pale",
  ghost: "text-navy font-semibold hover:bg-pale",
  danger: "bg-red text-on-brand font-semibold hover:brightness-90",
};

const sizes: Record<Size, string> = {
  sm: "min-h-8 px-3 text-[0.8125rem] pointer-coarse:min-h-11",
  md: "min-h-10 px-4 text-[0.875rem] pointer-coarse:min-h-11",
  lg: "min-h-12 px-6 text-[0.9375rem]",
};

const baseClass =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed disabled:opacity-55";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: LucideIcon;
  loading?: boolean;
}

export function Button({
  variant = "outline",
  size = "md",
  icon: Icon,
  loading,
  children,
  className,
  disabled,
  type = "button",
  ...rest
}: Props) {
  return (
    <button
      type={type}
      className={cn(baseClass, variants[variant], sizes[size], className)}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? (
        <LoaderCircle className="size-4 animate-spin" aria-hidden />
      ) : Icon ? (
        <Icon className="size-4" aria-hidden />
      ) : null}
      {children}
    </button>
  );
}

export function LinkButton({
  href,
  variant = "outline",
  size = "md",
  icon: Icon,
  children,
  className,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  icon?: LucideIcon;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(baseClass, variants[variant], sizes[size], className)}
    >
      {Icon ? <Icon className="size-4" aria-hidden /> : null}
      {children}
    </Link>
  );
}

export function IconButton({
  label,
  icon: Icon,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  icon: LucideIcon;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-control text-navy hover:bg-pale disabled:opacity-50 pointer-coarse:size-11",
        className,
      )}
      {...rest}
    >
      <Icon className="size-5" aria-hidden />
    </button>
  );
}
