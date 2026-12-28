"use client";
import { ArrowDown, ArrowUp, Send, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge, ChannelLabel, StatusBadge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card, Notice, PageHeader, Tabs } from "@/components/ui/card";
import { Dialog } from "@/components/ui/overlay";
import { toast } from "@/components/ui/toast";
import { isLive } from "@/config/env";
import { handoffReasons } from "@/config/lists";
import { NotSavedYet } from "@/features/admin/account-security";
import { useAccess } from "@/features/shared/lookups";

interface Settings {
  name: string;
  welcome: string;
  questions: string[];
  english: boolean;
  bangla: boolean;
  availability: string;
  disclosure: string;
  privacy: string;
  consent: string;
  guidance: string;
  web: boolean;
  whatsapp: boolean;
  messenger: boolean;
  queue: string;
  outOfHours: string;
}

const published: Settings = {
  name: "ICE assistant (demo)",
  welcome: "Hello! How can I help you today?",
  questions: [
    "Study abroad options",
    "Work visa information",
    "Talk to a counsellor",
  ],
  english: true,
  bangla: true,
  availability: "Availability message — not yet supplied",
  disclosure: "You are chatting with an AI assistant.",
  privacy: "Privacy notice — approved wording not yet supplied",
  consent: "Consent wording — not yet supplied",
  guidance: "Please do not upload passports or bank documents here.",
  web: true,
  whatsapp: false,
  messenger: false,
  queue: "Counselling team",
  outOfHours: "Out-of-hours message — not yet supplied",
};

function Preview({ s }: { s: Settings }) {
  return (
    <div className="space-y-3">
      <p className="text-[0.875rem] font-semibold text-ink">Live preview</p>
      <div
        data-theme="light"
        className="text-ink flex h-[640px] w-full max-w-[400px] flex-col overflow-hidden rounded-card bg-surface shadow-overlay"
      >
        <header className="flex items-center gap-3 border-b-[3px] border-gold bg-brand p-3 text-on-brand">
          <span className="flex size-10 items-center justify-center rounded-full bg-surface text-sm font-bold text-navy">
            ICE
          </span>
          <span className="min-w-0">
            <span className="block truncate font-bold">
              {s.name || "Assistant"}
            </span>
            <span className="flex items-center gap-1 text-[0.8125rem]">
              <span className="size-2 rounded-full bg-gold" aria-hidden />
              Preview
            </span>
          </span>
        </header>
        <p className="bg-chat-preview px-3 py-1.5 text-center text-[0.8125rem]">
          Preview — sample replies only
        </p>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-light p-3 text-[0.875rem]">
          <p className="max-w-[85%] rounded-card bg-surface p-3 shadow-card">
            {s.disclosure}
          </p>
          <p className="max-w-[85%] rounded-card bg-surface p-3 shadow-card">
            {s.welcome}
          </p>
          <p className="ml-auto max-w-[85%] rounded-card bg-brand p-3 text-on-brand">
            {s.questions[0] ?? "Hello"}
          </p>
          <div className="flex flex-wrap gap-2">
            {s.questions.map((q, i) => (
              <span
                key={i}
                className="rounded-full border border-navy bg-surface px-3 py-1 text-[0.875rem] text-navy"
              >
                {q}
              </span>
            ))}
          </div>
          <p className="text-[0.8125rem] text-ink-2">{s.guidance}</p>
        </div>
        <div className="flex gap-2 border-t border-line p-3">
          <span className="flex-1 rounded-control border border-line-2 px-3 py-2 text-[0.875rem] text-ink-2">
            Type a message
          </span>
          <span
            className="flex size-10 items-center justify-center bg-gold text-on-gold"
            aria-hidden
          >
            <Send className="size-4" />
          </span>
        </div>
      </div>
      <div
        className="flex h-[50px] w-[150px] items-center justify-center rounded-full bg-brand text-sm font-bold text-on-brand"
        aria-hidden
      >
        Chat with us
      </div>
    </div>
  );
}

export function ChatbotSettings() {
  const full = useAccess("chatbot") === "full";
  const [saved, setSaved] = useState(published);
  const [draft, setDraft] = useState(published);
  const [reviewing, setReviewing] = useState(false);
  const set = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));
  const changes = (Object.keys(draft) as (keyof Settings)[]).filter(
    (k) => JSON.stringify(draft[k]) !== JSON.stringify(saved[k]),
  );
  const text = (
    key:
      | "name"
      | "welcome"
      | "availability"
      | "disclosure"
      | "privacy"
      | "consent"
      | "guidance"
      | "queue"
      | "outOfHours",
    label: string,
  ) => (
    <label className="block text-[0.875rem] font-semibold">
      {label}
      <textarea
        rows={key === "name" || key === "queue" ? 1 : 2}
        value={draft[key]}
        onChange={(e) => set(key, e.target.value)}
        className="control mt-1 font-normal"
      />
    </label>
  );
  const toggle = (
    key: "english" | "bangla" | "web" | "whatsapp" | "messenger",
    label: React.ReactNode,
    disabled = false,
  ) => (
    <label className="flex min-h-11 items-center gap-3">
      <input
        type="checkbox"
        // biome-ignore lint/a11y/useAriaPropsForRole: a native checkbox supplies the checked state
        role="switch"
        disabled={disabled}
        checked={draft[key]}
        onChange={(e) => set(key, e.target.checked)}
        className="size-5 accent-navy"
      />
      {label}
    </label>
  );
  const move = (i: number, by: number) => {
    const list = [...draft.questions];
    const [item] = list.splice(i, 1);
    list.splice(i + by, 0, item as string);
    set("questions", list);
  };
  const show = (v: unknown) =>
    Array.isArray(v)
      ? v.join(" | ")
      : typeof v === "boolean"
        ? v
          ? "On"
          : "Off"
        : String(v) || "(empty)";

  return (
    <>
      <PageHeader
        title="Chatbot settings"
        subtitle="Draft, review the differences, then publish."
        actions={
          <>
            <Badge tone={changes.length ? "warning" : "success"}>
              {changes.length
                ? `Draft · ${changes.length} changes`
                : "No changes"}
            </Badge>
            <Button disabled={!changes.length} onClick={() => setDraft(saved)}>
              Discard
            </Button>
            <Button
              variant="secondary"
              disabled={!changes.length || !full}
              onClick={() => setReviewing(true)}
            >
              Review and publish
            </Button>
          </>
        }
      />
      {isLive ? <NotSavedYet /> : null}
      <Notice tone="warning">
        Changes take effect only after the integration is built.{" "}
        {full ? "" : "Your role can draft but not publish."}
      </Notice>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        <Tabs
          items={[
            {
              id: "general",
              label: "General",
              content: (
                <Card title="General">
                  <div className="space-y-4">
                    {text("name", "Assistant name")}
                    {text("welcome", "Welcome message")}
                    <fieldset>
                      <legend className="text-[0.875rem] font-semibold">
                        Suggested questions
                      </legend>
                      <ul className="space-y-2">
                        {draft.questions.map((q, i) => (
                          <li key={i} className="flex gap-1">
                            <input
                              aria-label={`Question ${i + 1}`}
                              value={q}
                              onChange={(e) =>
                                set(
                                  "questions",
                                  draft.questions.map((x, n) =>
                                    n === i ? e.target.value : x,
                                  ),
                                )
                              }
                              className="control"
                            />
                            <IconButton
                              label="Move up"
                              icon={ArrowUp}
                              disabled={!i}
                              onClick={() => move(i, -1)}
                            />
                            <IconButton
                              label="Move down"
                              icon={ArrowDown}
                              disabled={i === draft.questions.length - 1}
                              onClick={() => move(i, 1)}
                            />
                            <IconButton
                              label="Remove question"
                              icon={Trash2}
                              onClick={() =>
                                set(
                                  "questions",
                                  draft.questions.filter((_, n) => n !== i),
                                )
                              }
                            />
                          </li>
                        ))}
                      </ul>
                      <Button
                        size="sm"
                        className="mt-2"
                        onClick={() =>
                          set("questions", [...draft.questions, ""])
                        }
                      >
                        Add question
                      </Button>
                    </fieldset>
                    <div>
                      {toggle("english", "English")}
                      {toggle("bangla", "Bangla (বাংলা)")}
                    </div>
                    {text("availability", "Availability message")}
                  </div>
                </Card>
              ),
            },
            {
              id: "privacy",
              label: "Disclosure & privacy",
              content: (
                <Card title="Disclosure and privacy">
                  <div className="space-y-4">
                    {text("disclosure", "AI disclosure")}
                    {text("privacy", "Privacy notice")}
                    {text("consent", "Consent wording")}
                    {text("guidance", "“Do not upload” guidance")}
                  </div>
                </Card>
              ),
            },
            {
              id: "channels",
              label: "Channels",
              content: (
                <Card title="Channels">
                  {toggle(
                    "web",
                    <span className="flex flex-wrap items-center gap-2">
                      <ChannelLabel channel="web_chat" />
                      <StatusBadge status="Not configured" />
                    </span>,
                  )}
                  {toggle(
                    "whatsapp",
                    <span className="flex flex-wrap items-center gap-2">
                      <ChannelLabel channel="whatsapp" />
                      <StatusBadge status="Not configured" />
                    </span>,
                  )}
                  {toggle(
                    "messenger",
                    <span className="flex flex-wrap items-center gap-2">
                      <ChannelLabel channel="messenger" />
                      <StatusBadge status="Not configured" />
                    </span>,
                  )}
                  <label className="flex min-h-11 items-center gap-3 opacity-60">
                    <input type="checkbox" disabled className="size-5" />
                    <ChannelLabel channel="instagram" />
                  </label>
                  <h3 className="mt-3 font-bold">Message templates</h3>
                  <p className="flex flex-wrap items-center gap-2">
                    Follow-up greeting (demo) <StatusBadge status="Pending" />
                  </p>
                </Card>
              ),
            },
            {
              id: "handoff",
              label: "Handoff",
              content: (
                <Card title="Handoff">
                  <div className="space-y-4">
                    <div>
                      <p className="text-[0.875rem] font-semibold">Reasons</p>
                      <ul className="list-inside list-disc">
                        {handoffReasons.map((r) => (
                          <li key={r}>{r}</li>
                        ))}
                      </ul>
                    </div>
                    {text("queue", "Default queue")}
                    {text("outOfHours", "Out-of-hours message")}
                  </div>
                </Card>
              ),
            },
          ]}
        />
        <Preview s={draft} />
      </div>
      <Dialog
        wide
        open={reviewing}
        onClose={() => setReviewing(false)}
        title="Publish changes"
        description="Changes take effect after the integration is built."
      >
        <ul className="space-y-3">
          {changes.map((k) => (
            <li
              key={k}
              className="rounded-card border border-line-2 p-3 text-[0.875rem]"
            >
              <p className="font-bold capitalize">{k}</p>
              <p className="text-danger line-through">{show(saved[k])}</p>
              <p className="text-success">{show(draft[k])}</p>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex justify-end gap-2">
          <Button onClick={() => setReviewing(false)}>Cancel</Button>
          <Button
            variant="secondary"
            onClick={() => {
              setSaved(draft);
              setReviewing(false);
              toast(
                isLive
                  ? "Not saved: chatbot settings are not connected yet."
                  : "Published in the demo only. This resets when you leave the page.",
                isLive,
              );
            }}
          >
            Publish
          </Button>
        </div>
      </Dialog>
    </>
  );
}
