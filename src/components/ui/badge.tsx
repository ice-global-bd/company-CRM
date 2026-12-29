import {
  AtSign,
  type LucideIcon,
  Mail,
  MessageCircle,
  MessageSquare,
  PenLine,
  Share2,
} from "lucide-react";
import { labelFill } from "@/config/colors";
import { channelLabels, leadStages } from "@/config/lists";
import { statusTones } from "@/config/status";
import type { Channel, Consent, Origin, Tone } from "@/data/types";
import { cn, initials } from "@/lib/format";

/** Pale fill, only for longer notices that are read as text. Never with an outline. */
export const toneClass: Record<Tone, string> = {
  success: "bg-success-bg text-success",
  warning: "bg-warning-bg text-warning",
  danger: "bg-danger-bg text-danger",
  info: "bg-info-bg text-info",
  neutral: "bg-neutral-bg text-neutral",
  ai: "bg-ai-bg text-ai",
};

/**
 * Colour says how much attention a status needs: solid red is a problem, solid
 * amber is waiting for someone, green is finished, blue is moving, slate is idle.
 * Stages and sources have their own colours in config/colors.ts.
 */
export const solidClass: Record<Tone, string> = {
  danger: "bg-[var(--danger-solid)] text-white",
  warning: "bg-[var(--warning-solid)] text-[var(--on-warning)]",
  success: "bg-[var(--success-solid)] text-white",
  info: "bg-[var(--info-solid)] text-white",
  neutral: "bg-[var(--neutral-solid)] text-white",
  ai: "bg-[var(--ai-solid)] text-white",
};

export function Badge({
  tone = "neutral",
  fill,
  children,
  className,
}: {
  tone?: Tone;
  /** A colour of its own (labelFill) instead of a tone. */
  fill?: React.CSSProperties;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      style={fill}
      className={cn(
        "badge inline-flex max-w-full items-center rounded-full px-2.5 text-xs font-bold leading-6",
        fill ? undefined : solidClass[tone],
        className,
      )}
    >
      <span className="truncate">{children}</span>
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={statusTones[status] ?? "neutral"}>{status}</Badge>;
}

/** A red word under a name in a table. Below, so every name starts at the same edge. */
export function NameFlag({ children }: { children: string }) {
  return (
    <span className="block w-fit rounded-full bg-danger-solid px-2 text-2xs font-bold leading-5 text-white">
      {children}
    </span>
  );
}

/** A visa case stage, by name. */
export function StageTag({ stage }: { stage: string }) {
  return <Badge fill={labelFill(stage)}>{stage}</Badge>;
}

export function StageBadge({ stageId }: { stageId: string }) {
  return (
    <StageTag
      stage={leadStages.find((s) => s.id === stageId)?.label ?? stageId}
    />
  );
}

/** Board column heading, in the same colour as the stage's tag. */
export function StageHeading({ stage, count }: { stage: string; count: number }) {
  return (
    <header
      style={labelFill(stage)}
      className="mb-1.5 flex items-baseline justify-between gap-2 rounded-control px-3 py-2 text-xs font-bold"
    >
      <h2>{stage}</h2>
      <span className="tabular-nums">{count}</span>
    </header>
  );
}

export function ConsentBadge({ consent }: { consent: Consent }) {
  return (
    <Badge tone={statusTones[consent.status]}>
      Consent: {consent.status.toLowerCase()}
    </Badge>
  );
}

const originLabels: Record<Origin, string> = {
  self_reported: "Self-reported",
  cv_extracted: "Extracted from CV",
  ai_summary: "AI summary",
  staff_verified: "Staff verified",
};
export function OriginBadge({ origin }: { origin: Origin }) {
  return <StatusBadge status={originLabels[origin]} />;
}

const channelIcons: Record<Channel, LucideIcon> = {
  web_chat: MessageSquare,
  whatsapp: MessageCircle,
  messenger: MessageCircle,
  instagram: AtSign,
  web_form: Mail,
  manual: PenLine,
  other: Share2,
};
/** Where an enquiry came from: a squarer tag with an icon, so it never reads as a status. */
export function ChannelLabel({ channel }: { channel: Channel }) {
  const Icon = channelIcons[channel];
  const label = channelLabels[channel];
  return (
    <span
      style={labelFill(label)}
      className="badge source-tag inline-flex max-w-full items-center gap-1.5 rounded-lg px-2 text-xs font-bold leading-6"
    >
      <Icon className="size-4 shrink-0" strokeWidth={2.5} aria-hidden />
      <span className="truncate">{label}</span>
    </span>
  );
}

export function Avatar({
  name,
  photo,
  size = "md",
}: {
  name: string;
  photo?: string;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  const box = {
    sm: "size-7 text-2xs",
    md: "size-9 text-xs",
    lg: "size-14 text-lg",
    xl: "size-24 text-3xl",
  }[size];
  return (
    <span
      role="img"
      aria-label={name}
      title={name}
      style={photo ? { backgroundImage: `url("${photo}")` } : undefined}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-pale bg-cover bg-center font-semibold text-navy",
        box,
      )}
    >
      {photo ? null : initials(name)}
    </span>
  );
}
