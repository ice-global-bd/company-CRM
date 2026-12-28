"use client";
import {
  ArrowLeft,
  MessagesSquare,
  PanelRight,
  Paperclip,
  RotateCw,
  Send,
} from "lucide-react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  Avatar,
  Badge,
  ChannelLabel,
  ConsentBadge,
  StageBadge,
  StatusBadge,
} from "@/components/ui/badge";
import { Button, IconButton, LinkButton } from "@/components/ui/button";
import {
  Card,
  DetailList,
  FilterSelect,
  Notice,
  PageHeader,
} from "@/components/ui/card";
import { Drawer } from "@/components/ui/overlay";
import { DataState, EmptyState } from "@/components/ui/states";
import { toast, withToast } from "@/components/ui/toast";
import { isLive } from "@/config/env";
import { channelLabels } from "@/config/lists";
import { crm, useList, useSave } from "@/data";
import type { Conversation, Lead, Message, Source, Task } from "@/data/types";
import { LeadDialog } from "@/features/leads/lead-dialog";
import { useScopedLeads } from "@/features/shared/lookups";
import { TaskDialog } from "@/features/tasks/task-dialogs";
import {
  cn,
  formatDate,
  formatDateTime,
  formatTime,
  relativeTime,
} from "@/lib/format";
import { SummaryCard } from "./ai-cards";

const templates = [
  "Thank you for contacting us. When is a good time to talk?",
  "আপনার সুবিধাজনক সময় জানাবেন। (ডেমো)",
];

/** Which company number or page a conversation came in on. */
function AccountName({ id }: { id?: string }) {
  const mine = useQuery({
    queryKey: ["channels", "mine"],
    queryFn: () => crm.actions.myChannels(),
    staleTime: 60_000,
  });
  const account = id ? mine.data?.find((a) => a.id === id) : undefined;
  return account ? (
    <span className="text-ink-2">
      via <b className="font-semibold">{account.name}</b>
    </span>
  ) : null;
}

function Bubble({
  m,
  sources,
  onRetry,
}: {
  m: Message;
  sources: Source[];
  onRetry: () => void;
}) {
  if (m.author === "system")
    return (
      <li className="text-center">
        <span className="inline-block rounded-full bg-neutral-bg px-3 py-0.5 text-[0.8125rem]">
          {m.text}
        </span>
      </li>
    );
  const right = m.author === "staff" || m.author === "note";
  const style = {
    visitor: "bg-surface border border-line-2",
    ai: "bg-ai-bg",
    staff: "bg-brand text-on-brand",
    note: "bg-warning-bg border border-gold",
  }[m.author];
  const used = sources.filter((s) => m.sourceIds?.includes(s.id));
  return (
    <li className={cn("flex", right ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] rounded-card px-3 py-2 text-[0.875rem]",
          style,
        )}
      >
        <p className="text-[0.8125rem] font-bold opacity-80">
          {m.author === "ai"
            ? "AI"
            : m.author === "visitor"
              ? "Visitor"
              : m.author === "note"
                ? `Internal note · Only staff see this · ${m.authorName}`
                : m.authorName}
        </p>
        <p className="whitespace-pre-wrap break-words">{m.text}</p>
        {used.length ? (
          <details className="mt-1 text-[0.8125rem]">
            <summary className="cursor-pointer font-semibold">
              Sources ({used.length})
            </summary>
            <ul>
              {used.map((s) => (
                <li key={s.id} className="mt-1">
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    className="break-all underline"
                  >
                    {s.title} — {s.url}
                  </a>
                  <br />
                  Last verified {formatDate(s.checkedOn)}{" "}
                  <StatusBadge status={s.status} />
                </li>
              ))}
            </ul>
          </details>
        ) : null}
        <p className="text-right text-[0.6875rem] opacity-70">
          {formatTime(m.at)}
          {m.delivery ? ` · ${m.delivery}` : ""}
        </p>
        {m.delivery === "failed" && !isLive ? (
          <button
            type="button"
            onClick={onRetry}
            className="flex cursor-pointer items-center gap-1 text-[0.8125rem] font-bold underline"
          >
            <RotateCw className="size-3" aria-hidden />
            Retry
          </button>
        ) : null}
      </div>
    </li>
  );
}

function Context({
  c,
  lead,
  task,
}: {
  c: Conversation;
  lead?: Lead;
  task?: Task;
}) {
  const [dialog, setDialog] = useState<"lead" | "task" | null>(null);
  const link = useSave("conversations");
  return (
    <div className="space-y-3">
      {lead ? (
        <Card
          title="Lead"
          action={
            <LinkButton href={`/leads/${lead.id}`} size="sm">
              Open
            </LinkButton>
          }
        >
          <p className="font-semibold">{lead.fullName}</p>
          <p className="flex flex-wrap gap-2">
            <StageBadge stageId={lead.stageId} />
            <ConsentBadge consent={lead.consent} />
          </p>
          <div className="mt-2">
            <DetailList
              columns={1}
              items={[
                ["Destination", lead.destination],
                [
                  "Enquiry type",
                  lead.type === "work"
                    ? "Work"
                    : lead.type === "study"
                      ? "Study"
                      : "General",
                ],
                ["Intake", lead.intake],
                [
                  "Next task",
                  task
                    ? `${task.title} · ${formatDateTime(task.dueAt)}`
                    : "None",
                ],
              ]}
            />
          </div>
          <Button size="sm" className="mt-2" onClick={() => setDialog("task")}>
            Create task
          </Button>
        </Card>
      ) : (
        <Card title="Not linked to a lead">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDialog("lead")}
            >
              Create lead
            </Button>
            <LeadLink
              onPick={(leadId) =>
                void withToast(
                  link.mutateAsync({ id: c.id, patch: { leadId } }),
                  "Conversation linked",
                ).catch(() => {})
              }
            />
          </div>
          <p className="mt-2 text-[0.8125rem] text-ink-2">
            Verify identity before linking identities from different platforms.
          </p>
        </Card>
      )}
      <SummaryCard conversation={c} />
      {dialog === "task" ? (
        <TaskDialog open onClose={() => setDialog(null)} leadId={lead?.id} />
      ) : null}
      {dialog === "lead" ? (
        <LeadDialog open onClose={() => setDialog(null)} />
      ) : null}
    </div>
  );
}

function LeadLink({ onPick }: { onPick: (id: string) => void }) {
  const leads = useScopedLeads();
  return (
    <select
      aria-label="Link to an existing lead"
      className="control !min-h-9 !w-auto max-w-full"
      value=""
      onChange={(e) => e.target.value && onPick(e.target.value)}
    >
      <option value="">Link existing lead…</option>
      {leads.data?.map((l) => (
        <option key={l.id} value={l.id}>
          {l.fullName}
        </option>
      ))}
    </select>
  );
}

function Thread({
  c,
  messages,
  sources,
  lead,
  onBack,
  onContext,
}: {
  c: Conversation;
  messages: Message[];
  sources: Source[];
  lead?: Lead;
  onBack: () => void;
  onContext: () => void;
}) {
  const save = useSave("messages");
  const update = useSave("conversations");
  const [text, setText] = useState("");
  const [note, setNote] = useState(false);
  const [attachment, setAttachment] = useState("");
  const optedOut = lead?.consent.status === "Withdrawn";
  const templateOnly = c.windowNote?.startsWith("Template");
  const send = async () => {
    const value = [text.trim(), attachment && `[Attachment: ${attachment}]`]
      .filter(Boolean)
      .join("\n");
    if (!value) return;
    try {
      const saved = await save.mutateAsync({
        create: {
          conversationId: c.id,
          author: note ? "note" : "staff",
          authorName: "You",
          text: value,
          at: new Date().toISOString(),
          delivery: note ? undefined : "sent",
        },
      });
      if (isLive)
        // The server answers with what the channel did with the reply.
        toast(
          note
            ? "Note saved"
            : saved.delivery === "failed"
              ? "Saved, but not sent. The notice above the messages says why."
              : "Reply sent",
          !note && saved.delivery === "failed",
        );
      else
        toast(
          note
            ? "Note saved (demo only)"
            : "Mock message added. Nothing was sent.",
        );
      setText("");
      setAttachment("");
      // With a backend nothing has been sent, so a reply is still needed.
      if (!note && !isLive)
        await update.mutateAsync({ id: c.id, patch: { needsReply: false } });
    } catch (error) {
      toast(error instanceof Error ? error.message : "Not sent.", true);
    }
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-2 border-b border-line p-3">
        <IconButton
          label="Back to threads"
          icon={ArrowLeft}
          onClick={onBack}
          className="sm:hidden"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{c.name}</p>
          <p className="flex flex-wrap items-center gap-2 text-[0.875rem]">
            <ChannelLabel channel={c.channel} />
            <AccountName id={c.accountId} />
            <Badge tone={c.aiState === "active" ? "ai" : "neutral"}>
              AI {c.aiState === "active" ? "active" : "paused"}
            </Badge>
          </p>
          {c.accountId ? (
            <p className="text-[0.8125rem] text-ink-2">
              {c.aiState === "active"
                ? "The AI may answer new messages here. Send a reply to take over: the AI then stops."
                : "A person is handling this. Click Return to AI to let the AI answer again."}
            </p>
          ) : null}
        </div>
        <Button
          size="sm"
          variant={c.aiState === "active" ? "secondary" : "outline"}
          onClick={() =>
            void withToast(
              update.mutateAsync({
                id: c.id,
                patch: {
                  aiState: c.aiState === "active" ? "paused" : "active",
                },
              }),
              c.aiState === "active" ? "You took over" : "Returned to AI",
            ).catch(() => {})
          }
        >
          {c.aiState === "active" ? "Take over" : "Return to AI"}
        </Button>
        <IconButton
          label="Show context"
          icon={PanelRight}
          onClick={onContext}
          className="xl:hidden"
        />
      </header>
      {c.windowNote ? (
        <div className="px-3 pt-2">
          <Notice tone="warning">{c.windowNote}</Notice>
        </div>
      ) : null}
      {optedOut ? (
        <div className="px-3 pt-2">
          <Notice tone="danger">
            Consent withdrawn. Do not send marketing messages.
          </Notice>
        </div>
      ) : null}
      <ul
        aria-live="polite"
        aria-label="Messages"
        className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-light p-3"
      >
        {[...messages]
          .sort((a, b) => a.at.localeCompare(b.at))
          .map((m) => (
            <Bubble
              key={m.id}
              m={m}
              sources={sources}
              onRetry={() =>
                void withToast(
                  save.mutateAsync({ id: m.id, patch: { delivery: "sent" } }),
                  "Retried",
                ).catch(() => {})
              }
            />
          ))}
      </ul>
      <form
        className="space-y-2 border-t border-line p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <label className="sr-only" htmlFor="composer">
          {note ? "Internal note" : "Reply"}
        </label>
        <textarea
          id="composer"
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            note
              ? "Internal note — only staff see this"
              : templateOnly
                ? "Reply window closed: choose a template"
                : "Write a reply…"
          }
          readOnly={templateOnly && !note}
          className={cn("control", note && "!bg-warning-bg")}
        />
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Insert template"
            className="control !min-h-9 !w-40"
            value=""
            onChange={(e) => setText(e.target.value)}
          >
            <option value="">Template…</option>
            {templates.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          {isLive ? null : (
            <label className="flex min-h-9 cursor-pointer items-center gap-1 text-[0.875rem] font-semibold text-navy">
              <Paperclip className="size-4" aria-hidden />
              {attachment || "Attach (mock)"}
              <input
                type="file"
                className="sr-only"
                onChange={(e) => setAttachment(e.target.files?.[0]?.name ?? "")}
              />
            </label>
          )}
          <label className="flex min-h-9 items-center gap-1 text-[0.875rem]">
            <input
              type="checkbox"
              checked={note}
              onChange={(e) => setNote(e.target.checked)}
            />
            Internal note
          </label>
          <Button
            type="submit"
            variant="secondary"
            icon={Send}
            className="ml-auto"
            disabled={!text.trim() && !attachment}
            loading={save.isPending}
          >
            {note ? "Save note" : `Send via ${channelLabels[c.channel]}`}
          </Button>
        </div>
      </form>
    </div>
  );
}

/** Tells staff when the AI has stopped, so they know customers are getting the fixed message. */
function AiBanner() {
  const status = useQuery({
    queryKey: ["ai", "status"],
    queryFn: () => crm.actions.aiStatus(),
    staleTime: 30_000,
    retry: false,
  });
  if (status.data?.state !== "stopped") return null;
  return (
    <Notice tone="warning">
      AI replies are stopped: {status.data.message} Customers who write when the office is closed
      get the fixed office-closed message. The owner can fix this under Configuration, AI replies.
    </Notice>
  );
}

export function Inbox() {
  const conversations = useList("conversations");
  const messages = useList("messages");
  const sources = useList("sources");
  const tasks = useList("tasks");
  const leads = useScopedLeads();
  const save = useSave("conversations");
  const [openId, setOpenId] = useState("");
  const [sheet, setSheet] = useState(false);
  const [filter, setFilter] = useState({ channel: "", mode: "", state: "" });

  return (
    <>
      <PageHeader
        title="Inbox"
        subtitle={`Conversations on your WhatsApp numbers, Facebook pages, Instagram accounts and the website chat. A reply goes out from the one the conversation came in on.${isLive ? "" : " Mock only."}`}
      />
      <AiBanner />
      <DataState queries={[conversations, messages, sources, tasks, leads]}>
        {(all, msgs, srcs, taskRows, people) => {
          // The server already limits number and page conversations to the
          // staff on them, whoever owns the person record.
          const visible = all.filter(
            (c) =>
              !!c.accountId ||
              !c.leadId ||
              people.some((l) => l.id === c.leadId),
          );
          const rows = visible
            .filter(
              (c) =>
                (!filter.channel || c.channel === filter.channel) &&
                (!filter.mode || c.aiState === filter.mode) &&
                (!filter.state ||
                  (filter.state === "unread" ? c.unread > 0 : c.needsReply)),
            )
            .sort((a, b) => b.lastAt.localeCompare(a.lastAt));
          if (!all.length) return <EmptyState title="No conversations" />;
          const current = visible.find((c) => c.id === openId);
          const lead = people.find((l) => l.id === current?.leadId);
          const task = taskRows.find(
            (t) => t.leadId === lead?.id && t.state !== "Done",
          );
          return (
            <div className="grid h-[calc(100dvh-250px)] min-h-[420px] lg:h-[calc(100dvh-230px)] lg:min-h-[480px] min-w-0 overflow-hidden rounded-card border border-line bg-surface sm:grid-cols-[240px_minmax(0,1fr)] md:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,1fr)_320px]">
              <div
                className={cn(
                  "flex min-h-0 min-w-0 flex-col border-line sm:border-r",
                  current && "max-sm:hidden",
                )}
              >
                <div className="swipe-row flex flex-wrap gap-1.5 border-b border-line p-2">
                  <FilterSelect
                    label="Channel"
                    value={filter.channel}
                    options={[
                      ["web_chat", "Website chat"],
                      ["whatsapp", "WhatsApp"],
                      ["messenger", "Messenger"],
                      ["instagram", "Instagram"],
                    ]}
                    onChange={(v) => setFilter((f) => ({ ...f, channel: v }))}
                  />
                  <FilterSelect
                    label="Handled by"
                    value={filter.mode}
                    options={[
                      ["active", "AI"],
                      ["paused", "Human"],
                    ]}
                    onChange={(v) => setFilter((f) => ({ ...f, mode: v }))}
                  />
                  <FilterSelect
                    label="State"
                    value={filter.state}
                    options={[
                      ["unread", "Unread"],
                      ["reply", "Needs reply"],
                    ]}
                    onChange={(v) => setFilter((f) => ({ ...f, state: v }))}
                  />
                </div>
                <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto">
                  {rows.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        aria-current={c.id === openId}
                        onClick={() => {
                          setOpenId(c.id);
                          if (c.unread)
                            save.mutate({ id: c.id, patch: { unread: 0 } });
                        }}
                        className={cn(
                          "flex w-full cursor-pointer gap-3 p-3 text-left hover:bg-pale",
                          c.id === openId && "bg-pale",
                        )}
                      >
                        <Avatar name={c.name} size="sm" />
                        <span className="block min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          {c.unread ? (
                            <span className="size-2 rounded-full bg-red">
                              <span className="sr-only">{c.unread} unread</span>
                            </span>
                          ) : null}
                          <span className="min-w-0 flex-1 truncate font-semibold">
                            {c.name}
                          </span>
                          <span className="text-[0.8125rem] text-ink-2">
                            {relativeTime(c.lastAt)}
                          </span>
                        </span>
                        <span className="flex flex-wrap items-center gap-2 text-[0.8125rem]">
                          <ChannelLabel channel={c.channel} />
                          <AccountName id={c.accountId} />
                          {c.needsReply ? (
                            <Badge tone="warning">Needs reply</Badge>
                          ) : null}
                        </span>
                        <span className="block truncate text-[0.875rem] text-ink-2">
                          {
                            msgs
                              .filter(
                                (m) =>
                                  m.conversationId === c.id &&
                                  m.author !== "note",
                              )
                              .sort((a, b) => b.at.localeCompare(a.at))[0]?.text
                          }
                        </span>
                        </span>
                      </button>
                    </li>
                  ))}
                  {!rows.length ? (
                    <li className="p-4 text-center text-ink-2">
                      No matching threads.
                    </li>
                  ) : null}
                </ul>
              </div>
              <div
                className={cn(
                  "flex min-h-0 min-w-0 flex-col",
                  !current && "max-sm:hidden",
                  current &&
                    "max-sm:fixed max-sm:inset-0 max-sm:z-40 max-sm:bg-surface max-sm:pb-[env(safe-area-inset-bottom)] max-sm:pt-[env(safe-area-inset-top)]",
                )}
              >
                {current ? (
                  <Thread
                    key={current.id}
                    c={current}
                    messages={msgs.filter(
                      (m) => m.conversationId === current.id,
                    )}
                    sources={srcs}
                    lead={lead}
                    onBack={() => setOpenId("")}
                    onContext={() => setSheet(true)}
                  />
                ) : (
                  <div className="m-auto flex flex-col items-center gap-3 p-6 text-ink-2">
                    <span className="flex size-16 items-center justify-center rounded-full bg-pale text-navy">
                      <MessagesSquare className="size-7" aria-hidden />
                    </span>
                    <p>Select a conversation.</p>
                  </div>
                )}
              </div>
              <aside
                aria-label="Context"
                className="min-h-0 overflow-y-auto border-l border-line bg-page p-3 max-xl:hidden"
              >
                {current ? (
                  <Context
                    key={current.id}
                    c={current}
                    lead={lead}
                    task={task}
                  />
                ) : (
                  <p className="text-ink-2">Lead details appear here.</p>
                )}
              </aside>
              {current ? (
                <Drawer
                  open={sheet}
                  onClose={() => setSheet(false)}
                  title="Context"
                >
                  <Context c={current} lead={lead} task={task} />
                  {lead ? (
                    <Link
                      href={`/leads/${lead.id}`}
                      className="mt-3 inline-block text-navy underline"
                    >
                      Full lead record
                    </Link>
                  ) : null}
                </Drawer>
              ) : null}
            </div>
          );
        }}
      </DataState>
    </>
  );
}
