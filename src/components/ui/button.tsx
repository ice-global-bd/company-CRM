import { LoaderCircle, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/format";

type Variant = "primary" | "secondary" | "outline" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

/** Gold is the one main action; navy is the repeated row action; white is the rest. */
const lift =
  "transition duration-200 not-disabled:hover:-translate-y-0.5 not-disabled:hover:shadow-[0_10px_26px_rgb(15_63_107/22%)]";
const variants: Record<Variant, string> = {
  primary: `bg-gold text-on-gold font-extrabold shadow-[0_4px_14px_rgb(247_191_27/30%)] ${lift} not-disabled:hover:shadow-[0_10px_26px_rgb(247_191_27/50%)]`,
  secondary: `btn-secondary bg-brand text-on-brand font-semibold ${lift}`,
  outline:
    "border border-line-2 text-navy bg-surface font-semibold hover:bg-pale data-[state=open]:bg-pale",
  ghost: "btn-ghost text-navy font-semibold hover:bg-pale",
  danger: "bg-danger-solid text-white font-semibold hover:brightness-90",
};

const sizes: Record<Size, string> = {
  // A common minimum width keeps a column of row buttons (Open, Assign, Review) the same size.
  sm: "min-h-9 min-w-[4.5rem] px-3 text-xs pointer-coarse:min-h-11",
  md: "min-h-11 px-5 text-sm",
  lg: "min-h-12 px-6 text-base",
};

const baseClass =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-control cursor-pointer disabled:cursor-not-allowed disabled:opacity-55";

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
        "inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-control text-navy hover:bg-pale data-[state=open]:bg-pale disabled:opacity-50 pointer-coarse:size-11",
        className,
      )}
      {...rest}
    >
      <Icon className="size-5" aria-hidden />
    </button>
  );
}
