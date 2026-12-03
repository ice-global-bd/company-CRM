"use client";
import { Users } from "lucide-react";
import { useState } from "react";
import {
  Avatar,
  Badge,
  ChannelLabel,
  OriginBadge,
  StageBadge,
  StatusBadge,
} from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  Notice,
  PageHeader,
  StatCard,
  StatGrid,
  Tabs,
  Timeline,
} from "@/components/ui/card";
import { Form } from "@/components/ui/form";
import { ConfirmDialog, Dialog, Drawer } from "@/components/ui/overlay";
import {
  EmptyState,
  ErrorState,
  PermissionDenied,
  Skeleton,
} from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { leadStages } from "@/config/lists";
import { statusTones } from "@/config/status";
import type { Tone } from "@/data/types";

export function Gallery() {
  const [open, setOpen] = useState<"dialog" | "drawer" | "confirm" | null>(
    null,
  );
  const close = () => setOpen(null);
  const tones: Tone[] = [
    "success",
    "warning",
    "danger",
    "info",
    "neutral",
    "ai",
  ];
  return (
    <>
      <PageHeader
        eyebrow="Development"
        title="Component gallery"
        subtitle="Design system primitives."
      />
      <Card title="Buttons">
        <div className="flex flex-wrap gap-2">
          {(
            ["primary", "secondary", "outline", "ghost", "danger"] as const
          ).map((v) => (
            <Button key={v} variant={v}>
              {v}
            </Button>
          ))}
          <Button variant="secondary" loading>
            Loading
          </Button>
          <Button disabled>Disabled</Button>
        </div>
      </Card>
      <Card title="Badges">
        <div className="flex flex-wrap gap-2">
          {tones.map((t) => (
            <Badge key={t} tone={t}>
              {t}
            </Badge>
          ))}
          {leadStages.map((s) => (
            <StageBadge key={s.id} stageId={s.id} />
          ))}
          <OriginBadge origin="cv_extracted" />
          <ChannelLabel channel="whatsapp" />
          <Avatar name="Demo Student 01" />
        </div>
        <details className="mt-3">
          <summary className="cursor-pointer">All status values</summary>
          <div className="mt-2 flex flex-wrap gap-2">
            {Object.keys(statusTones).map((s) => (
              <StatusBadge key={s} status={s} />
            ))}
          </div>
        </details>
      </Card>
      <StatGrid>
        <StatCard
          icon={Users}
          label="With value"
          value={12}
          hint="This month"
        />
        <StatCard icon={Users} label="Empty" />
      </StatGrid>
      <Notice>Changes recorded with user, time and action.</Notice>
      <Card title="Overlays">
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setOpen("dialog")}>Dialog</Button>
          <Button onClick={() => setOpen("drawer")}>Drawer</Button>
          <Button variant="danger" onClick={() => setOpen("confirm")}>
            Confirm
          </Button>
          <Button onClick={() => toast("Example toast")}>Toast</Button>
        </div>
      </Card>
      <Card title="Form">
        <Form
          submitLabel="Validate"
          fields={[
            { name: "name", label: "Name" },
            { name: "email", label: "Email", type: "email" },
            {
              name: "pick",
              label: "Radio cards",
              type: "radio",
              options: ["Study", "Work"],
            },
            {
              name: "chips",
              label: "Chips",
              type: "chips",
              options: ["One", "Two"],
            },
            { name: "when", label: "Date and time", type: "datetime" },
            { name: "note", label: "Note", type: "textarea", optional: true },
          ]}
          onSubmit={() => toast("Valid")}
        />
      </Card>
      <Tabs
        items={[
          {
            id: "a",
            label: "Timeline",
            content: (
              <Timeline
                items={[
                  {
                    id: "1",
                    title: "Lead created",
                    at: new Date(0).toISOString(),
                  },
                ]}
              />
            ),
          },
          {
            id: "b",
            label: "States",
            content: (
              <>
                <Skeleton rows={2} />
                <EmptyState />
                <ErrorState
                  error={new Error("Example error")}
                  onRetry={() => toast("Retried")}
                />
                <PermissionDenied />
              </>
            ),
          },
        ]}
      />
      <Dialog open={open === "dialog"} onClose={close} title="Dialog">
        Content
      </Dialog>
      <Drawer open={open === "drawer"} onClose={close} title="Drawer">
        Content
      </Drawer>
      <ConfirmDialog
        open={open === "confirm"}
        onClose={close}
        title="Confirm"
        text="Type to confirm."
        confirmWord="DELETE"
        confirmLabel="Delete"
        danger
        onConfirm={() => toast("Confirmed")}
      />
    </>
  );
}
