import {
  AtSign,
  type LucideIcon,
  Mail,
  MessageCircle,
  MessageSquare,
  PenLine,
  Share2,
} from "lucide-react";
import { channelLabels, leadStages } from "@/config/lists";
import { statusTones } from "@/config/status";
import type { Channel, Consent, Origin, Tone } from "@/data/types";
import { cn, initials } from "@/lib/format";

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
 * amber is waiting for someone, green is finished, blue is moving, grey is idle.
 */
const badgeClass: Record<Tone, string> = {
  danger: "bg-[var(--danger-solid)] text-white",
  warning: "bg-[#f7b500] text-[#231a00]",
  success: "bg-success-bg text-success ring-1 ring-current/45 ring-inset",
  info: "bg-info-bg text-info ring-1 ring-current/35 ring-inset",
  neutral: "bg-neutral-bg text-neutral",
  ai: "bg-ai-bg text-ai ring-1 ring-current/35 ring-inset",
};

export function Badge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: Tone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center rounded-full px-2.5 text-[0.8125rem] font-bold leading-6",
        badgeClass[tone],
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

export function StageBadge({ stageId }: { stageId: string }) {
  const stage = leadStages.find((s) => s.id === stageId);
  return <Badge tone={stage?.tone}>{stage?.label ?? stageId}</Badge>;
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

const channelIcons: Record<Channel, [LucideIcon, string]> = {
  web_chat: [MessageSquare, "text-navy"],
  whatsapp: [MessageCircle, "text-whatsapp"],
  messenger: [MessageCircle, "text-messenger"],
  instagram: [AtSign, "text-instagram"],
  web_form: [Mail, "text-navy"],
  manual: [PenLine, "text-ink-2"],
  other: [Share2, "text-ink-2"],
};
export function ChannelLabel({
  channel,
  iconOnly,
}: {
  channel: Channel;
  iconOnly?: boolean;
}) {
  const [Icon, color] = channelIcons[channel];
  return (
    <span
      className="inline-flex items-center gap-1.5"
      title={channelLabels[channel]}
    >
      <Icon className={cn("size-4 shrink-0", color)} aria-hidden />
      <span className={iconOnly ? "sr-only" : undefined}>
        {channelLabels[channel]}
      </span>
    </span>
  );
}

export function Avatar({
  name,
  size = "md",
}: {
  name: string;
  size?: "sm" | "md" | "lg";
}) {
  const box = {
    sm: "size-6 text-[0.625rem]",
    md: "size-9 text-[0.8125rem]",
    lg: "size-14 text-lg",
  }[size];
  return (
    <span
      role="img"
      aria-label={name}
      title={name}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-pale font-semibold text-navy",
        box,
      )}
    >
      {initials(name)}
    </span>
  );
}
