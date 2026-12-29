"use client";
/**
 * AI replies: the owner adds a key and sets when the AI may answer. The AI is for
 * the hours the office is closed; any person who replies takes the conversation
 * over, and if the AI account runs out of credit customers get a free fixed
 * message instead. The key is sent once and never shown again.
 */
import { useQuery } from "@tanstack/react-query";
import { Bot, RefreshCw } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, Notice } from "@/components/ui/card";
import { Form } from "@/components/ui/form";
import { toast, withToast } from "@/components/ui/toast";
import { isLive } from "@/config/env";
import { crm } from "@/data";
import { usePreferences } from "@/data/preferences";
import type { AiSettings } from "@/data/types";
import { formatDateTime } from "@/lib/format";

const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const time = /^([01]\d|2[0-3]):[0-5]\d$/;
const hint: Record<string, string> = {
  credit: "Add credit with the AI provider, then click Try again.",
  key: "Replace the key below, then click Try again.",
  model: "Fix the model name below, then click Try again.",
  errors: "The AI service kept failing. Click Try again when it is back.",
};

export function AiReplies() {
  const { role } = usePreferences();
  const canManage = role === "owner" || role === "sysadmin";
  const view = useQuery({
    queryKey: ["config", "ai"],
    queryFn: () => crm.actions.aiSettings(),
  });
  const [checking, setChecking] = useState(false);
  if (view.isError)
    return (
      <Notice tone="danger">
        {view.error instanceof Error ? view.error.message : "AI settings could not be loaded."}
      </Notice>
    );
  if (!view.data)
    return (
      <p className="py-6 text-ink-2" role="status">
        Loading…
      </p>
    );
  const s = view.data;
  const stopped = s.enabled && s.state.blocked;

  const tryAgain = async () => {
    setChecking(true);
    try {
      const result = await crm.actions.checkAi();
      toast(result.ok ? "The AI answered. It is working." : result.message, !result.ok);
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not check.", true);
    }
    setChecking(false);
    void view.refetch();
  };

  return (
    <div className="space-y-4">
      <Notice icon={Bot}>
        <b>How it works.</b> The AI answers a customer on WhatsApp, Messenger or Instagram only when
        all of these are true: it is switched on, the office is closed (or you chose “any time”), no
        person has replied in that conversation, and the daily limits are not used up. When any
        person replies, from the Inbox or from the Facebook or Instagram app, the AI stops in that
        conversation. Click <b>Return to AI</b> in the Inbox to give it back, or it returns on its
        own after the quiet time below. Each AI answer asks a counsellor to follow up, so nothing is
        closed without a person.
        {isLive ? "" : " Demonstration: nothing is sent to an AI service."}
      </Notice>

      <Card
        title="Status"
        action={
          canManage && s.hasKey ? (
            <Button size="sm" icon={RefreshCw} loading={checking} onClick={() => void tryAgain()}>
              {stopped ? "Try again" : "Check now"}
            </Button>
          ) : null
        }
      >
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone={!s.enabled ? "neutral" : stopped ? "danger" : "success"}>
            {!s.enabled ? "Off" : stopped ? "Stopped" : "Working"}
          </Badge>
          <span className="text-sm">
            {s.stats.today} AI answers today, {s.stats.week} in the last 7 days
          </span>
        </div>
        {stopped ? (
          <div className="mt-3">
            <Notice tone="danger">
              <b>{s.state.blocked?.message}</b> {hint[s.state.blocked?.reason ?? "errors"]} Until then
              customers who write when the office is closed get your fixed message, which costs
              nothing, and staff see their messages as usual.
            </Notice>
          </div>
        ) : null}
        {s.state.lastError && !stopped ? (
          <p className="mt-3 text-xs text-ink-2">
            Last problem: {s.state.lastError.message} ({formatDateTime(s.state.lastError.at)})
          </p>
        ) : null}
        {!s.hasKey && s.enabled === false ? (
          <p className="mt-3 text-xs text-ink-2">Add a key below to turn it on.</p>
        ) : null}
      </Card>

      <Card title="Settings">
        {canManage ? null : (
          <div className="mb-3">
            <Notice>Only the owner or system administrator changes these settings.</Notice>
          </div>
        )}
        <Form
          key={JSON.stringify([s.enabled, s.provider, s.model, s.hasKey, s.mode])}
          submitLabel="Save settings"
          initial={{
            enabled: s.enabled,
            mode: s.mode,
            provider: s.provider,
            model: s.model,
            apiKey: "",
            days: s.office.days.map(String),
            start: s.office.start,
            end: s.office.end,
            resumeAfterHours: String(s.resumeAfterHours),
            maxPerConversationPerDay: String(s.maxPerConversationPerDay),
            maxPerDay: String(s.maxPerDay),
            closedMessage: s.closedMessage,
            firstReplyNote: s.firstReplyNote,
            instructions: s.instructions,
          }}
          fields={[
            { name: "enabled", label: "Let the AI answer customers", type: "switch", full: true },
            {
              name: "mode",
              label: "When may it answer?",
              type: "radio",
              full: true,
              options: [
                ["after_hours", "Only when the office is closed (recommended: saves money)"],
                ["always", "Any time, if no person is handling the conversation"],
              ],
            },
            {
              name: "provider",
              label: "AI provider",
              type: "select",
              options: [
                ["anthropic", "Claude (Anthropic)"],
                ["gemini", "Gemini (Google)"],
              ],
            },
            {
              name: "model",
              label: "Model name",
              helper: "A small, cheap model is enough. For Claude: claude-haiku-5-5. For Gemini: gemini-3.5-flash-lite.",
            },
            {
              name: "apiKey",
              label: s.hasKey ? `API key (saved ${s.keyHint ?? ""}; leave empty to keep it)` : "API key",
              type: "password",
              existing: true,
              optional: true,
              full: true,
              helper:
                "Kept encrypted on the server and never shown again. Changing the provider needs its own key.",
            },
            {
              name: "days",
              label: "Office days",
              type: "chips",
              optional: true,
              full: true,
              options: days.map((d, i): [string, string] => [String(i), d]),
            },
            { name: "start", label: "Office opens (HH:MM, Asia/Dhaka)" },
            { name: "end", label: "Office closes (HH:MM)" },
            {
              name: "resumeAfterHours",
              label: "Hours the AI stays away after a person replies",
              helper: "0 means it never returns on its own; use Return to AI in the Inbox.",
            },
            { name: "maxPerConversationPerDay", label: "Most AI answers per conversation per day" },
            { name: "maxPerDay", label: "Most AI answers in total per day" },
            {
              name: "closedMessage",
              label: "Office-closed message (free, no AI)",
              type: "textarea",
              full: true,
              optional: true,
              helper:
                "Sent once per conversation when the office is closed and the AI cannot answer. {opens} becomes the opening time. Leave empty to send nothing.",
            },
            {
              name: "firstReplyNote",
              label: "Line added to the first AI answer",
              optional: true,
              full: true,
              helper: "Tells the customer it is automated.",
            },
            {
              name: "instructions",
              label: "Extra instructions for the AI",
              type: "textarea",
              optional: true,
              full: true,
              helper:
                "For example: our tone, or services to mention. It cannot remove the fixed safety rules (no promises, no document requests, hand over when asked).",
            },
          ]}
          validate={(v): Record<string, string> => {
            const errors: Record<string, string> = {};
            for (const k of ["start", "end"])
              if (v[k] && !time.test(String(v[k]))) errors[k] = "Use HH:MM, for example 18:00";
            for (const k of ["resumeAfterHours", "maxPerConversationPerDay", "maxPerDay"])
              if (!/^\d+$/.test(String(v[k] ?? ""))) errors[k] = "A whole number";
            if (v.apiKey && String(v.apiKey).trim().length < 20)
              errors.apiKey = "This looks too short for an API key";
            if (v.enabled && !s.hasKey && !v.apiKey) errors.apiKey = "Add a key to turn the AI on";
            return errors;
          }}
          onSubmit={async (v) => {
            if (!canManage) {
              toast("Only the owner or system administrator can change this.", true);
              throw new Error("Not allowed");
            }
            await withToast(
              crm.actions.saveAiSettings({
                enabled: v.enabled === true,
                mode: v.mode as AiSettings["mode"],
                provider: v.provider as AiSettings["provider"],
                model: String(v.model).trim(),
                ...(v.apiKey ? { apiKey: String(v.apiKey).trim() } : {}),
                office: {
                  days: ((v.days as string[]) ?? []).map(Number),
                  start: String(v.start),
                  end: String(v.end),
                },
                resumeAfterHours: Number(v.resumeAfterHours),
                maxPerConversationPerDay: Number(v.maxPerConversationPerDay),
                maxPerDay: Number(v.maxPerDay),
                closedMessage: String(v.closedMessage ?? ""),
                firstReplyNote: String(v.firstReplyNote ?? ""),
                instructions: String(v.instructions ?? ""),
              }),
              "AI settings saved",
            );
            void view.refetch();
            // A new key is checked at once, so a missing credit shows now.
            if (v.apiKey) void tryAgain();
          }}
        />
      </Card>
    </div>
  );
}
