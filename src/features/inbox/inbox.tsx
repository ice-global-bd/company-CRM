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
import { useEffect, useRef, useState } from "react";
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

/** Our side (staff and the AI) on the right, the customer on the left. */
const isOurs = (m: Message) => m.author !== "visitor";
const sameWriter = (a?: Message, b?: Message) =>
  !!a &&
  !!b &&
  a.author === b.author &&
  a.authorName === b.authorName &&
  formatDate(a.at) === formatDate(b.at);

const dayName = (at: string) =>
  formatDate(at) === formatDate(new Date().toISOString())
    ? "Today"
    : formatDate(at);

function Bubble({
  m,
  first,
  last,
  sources,
  onRetry,
}: {
  m: Message;
  /** First and last of a run by the same writer. */
  first: boolean;
  last: boolean;
  sources: Source[];
  onRetry: () => void;
}) {
  if (m.author === "system")
    return (
      <li className="py-2 text-center text-xs font-semibold text-ink-2">
        {m.text}
      </li>
    );
  const right = isOurs(m);
  const style = {
    visitor: "bg-surface border border-line",
    ai: "bg-ai-solid text-white",
    staff: "bg-brand text-on-brand",
    note: "bg-warning-bg text-warning",
  }[m.author];
  const used = sources.filter((s) => m.sourceIds?.includes(s.id));
  return (
    <li
      className={cn(
        "flex flex-col",
        right ? "items-end" : "items-start",
        first && "pt-2",
      )}
    >
      {first ? (
        <p className="px-3 pb-0.5 text-xs font-semibold text-ink-2">
          {m.author === "ai"
            ? "AI"
            : m.author === "visitor"
              ? "Visitor"
              : m.author === "note"
                ? `Internal note · Only staff see this · ${m.authorName}`
                : m.authorName}
        </p>
      ) : null}
      <div
        className={cn(
          "bubble",
          last && (right ? "last-right" : "last-left"),
          style,
        )}
      >
        <p className="whitespace-pre-wrap break-words">{m.text}</p>
        {used.length ? (
          <details className="mt-1 text-xs">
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
      </div>
      {last || m.delivery === "failed" ? (
        <p
          className={cn(
            "flex items-center gap-2 px-3 pt-0.5 text-xs",
            m.delivery === "failed" ? "font-semibold text-danger" : "text-ink-2",
          )}
        >
          {formatTime(m.at)}
          {m.delivery
            ? ` · ${m.delivery[0].toUpperCase()}${m.delivery.slice(1)}`
            : ""}
          {m.delivery === "failed" && !isLive ? (
            <button
              type="button"
              onClick={onRetry}
              className="flex cursor-pointer items-center gap-1 font-bold underline"
            >
              <RotateCw className="size-3" aria-hidden />
              Retry
            </button>
          ) : null}
        </p>
      ) : null}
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
        <Card className="contact-card">
          <div className="flex flex-col items-center gap-2 text-center">
            <Avatar name={lead.fullName} size="lg" />
            <h2 className="text-lg font-bold leading-6">{lead.fullName}</h2>
            <p className="flex flex-wrap justify-center gap-2">
              <StageBadge stageId={lead.stageId} />
              <ConsentBadge consent={lead.consent} />
            </p>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <LinkButton href={`/leads/${lead.id}`} size="sm">
              Open lead
            </LinkButton>
            <Button size="sm" onClick={() => setDialog("task")}>
              Create task
            </Button>
          </div>
          <dl className="mt-4 divide-y divide-line rounded-control bg-light px-3 text-xs">
            {[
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
              ["Next task", task?.title ?? "None"],
              ...(task ? [["Due", formatDateTime(task.dueAt)]] : []),
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3 py-2.5">
                <dt className="shrink-0 text-ink-2">{label}</dt>
                <dd className="min-w-0 break-words text-right font-semibold">
                  {value || "Not provided"}
                </dd>
              </div>
            ))}
          </dl>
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
          <p className="mt-2 text-xs text-ink-2">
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
  const sorted = [...messages].sort((a, b) => a.at.localeCompare(b.at));
  // Open on the newest message, and glide down to each new one.
  const scroller = useRef<HTMLDivElement>(null);
  const shown = useRef(0);
  useEffect(() => {
    const smooth =
      shown.current > 0 &&
      matchMedia("(prefers-reduced-motion: no-preference)").matches;
    shown.current = messages.length;
    scroller.current?.scrollTo({
      top: scroller.current.scrollHeight,
      behavior: smooth ? "smooth" : "instant",
    });
  }, [messages.length]);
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
    <div
      ref={scroller}
      className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-light"
    >
      <header className="glass-strip sticky top-0 z-2 flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
        <IconButton
          label="Back to threads"
          icon={ArrowLeft}
          onClick={onBack}
          className="sm:hidden"
        />
        <span className="max-sm:hidden">
          <Avatar name={c.name} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{c.name}</p>
          <p className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
            <ChannelLabel channel={c.channel} />
            <AccountName id={c.accountId} />
            <Badge tone={c.aiState === "active" ? "ai" : "neutral"}>
              AI {c.aiState === "active" ? "active" : "paused"}
            </Badge>
          </p>
          {c.accountId ? (
            <p className="text-xs text-ink-2">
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
        <div className="mx-auto max-w-full px-3 pt-3">
          <Notice tone="warning">{c.windowNote}</Notice>
        </div>
      ) : null}
      {optedOut ? (
        <div className="mx-auto max-w-full px-3 pt-3">
          <Notice tone="danger">
            Consent withdrawn. Do not send marketing messages.
          </Notice>
        </div>
      ) : null}
      <ul
        aria-live="polite"
        aria-label="Messages"
        className="thread-messages flex flex-1 flex-col gap-1 px-4 py-3"
      >
        {sorted.flatMap((m, i) => {
          const before = sorted[i - 1];
          const newDay = !before || formatDate(before.at) !== formatDate(m.at);
          return [
            newDay ? (
              <li
                key={`day-${m.id}`}
                className="py-2 text-center text-xs font-bold text-ink-2"
              >
                {dayName(m.at)}
              </li>
            ) : null,
            <Bubble
              key={m.id}
              m={m}
              first={!sameWriter(before, m)}
              last={!sameWriter(m, sorted[i + 1])}
              sources={sources}
              onRetry={() =>
                void withToast(
                  save.mutateAsync({ id: m.id, patch: { delivery: "sent" } }),
                  "Retried",
                ).catch(() => {})
              }
            />,
          ];
        })}
      </ul>
      <form
        className="glass-strip sticky bottom-0 z-2 space-y-2 border-t border-line p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <fieldset className="pill-tabs quiet no-scrollbar">
            <legend className="sr-only">Write a reply or a staff note</legend>
            {[
              [false, "Reply"] as const,
              [true, "Internal note"] as const,
            ].map(([value, label]) => (
              <button
                key={label}
                type="button"
                aria-pressed={note === value}
                onClick={() => setNote(value)}
                className="pill-tab"
              >
                {label}
              </button>
            ))}
          </fieldset>
          <select
            aria-label="Insert template"
            className="control !min-h-11 !w-36 !rounded-full ml-auto"
            value=""
            onChange={(e) => setText(e.target.value)}
          >
            <option value="">Template…</option>
            {templates.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
        <div className="flex items-end gap-2">
          {isLive ? null : (
            <label
              title="Attach (mock)"
              className="flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-pale px-3 text-xs font-semibold text-navy transition-colors focus-within:outline-2 hover:bg-line"
            >
              <Paperclip className="size-5 shrink-0" aria-hidden />
              <span
                className={attachment ? "max-w-20 truncate sm:max-w-40" : "sr-only"}
              >
                {attachment || "Attach (mock)"}
              </span>
              <input
                type="file"
                className="sr-only"
                onChange={(e) => setAttachment(e.target.files?.[0]?.name ?? "")}
              />
            </label>
          )}
          <label className="sr-only" htmlFor="composer">
            {note ? "Internal note" : "Reply"}
          </label>
          <textarea
            id="composer"
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              note
                ? "Only staff see this"
                : templateOnly
                  ? "Reply window closed: choose a template"
                  : `Reply on ${channelLabels[c.channel]}…`
            }
            readOnly={templateOnly && !note}
            className={cn(
              "control composer-box min-w-0 flex-1",
              note && "!bg-warning-bg",
            )}
          />
          <Button
            type="submit"
            variant="secondary"
            icon={Send}
            className="!min-h-11 !rounded-full"
            disabled={!text.trim() && !attachment}
            loading={save.isPending}
          >
            <span className="max-lg:sr-only">
              {note ? "Save note" : `Send via ${channelLabels[c.channel]}`}
            </span>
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
  const [leaving, setLeaving] = useState(false);
  // On a phone the conversation slides away before the list takes over.
  const back = () => {
    setLeaving(true);
    setTimeout(() => {
      setOpenId("");
      setLeaving(false);
    }, 220);
  };
  const [filter, setFilter] = useState({ channel: "", mode: "", state: "" });

  return (
    <>
      <PageHeader
        title="Inbox"
        subtitle={`A reply goes out from the same number or page the customer wrote to.${isLive ? "" : " Mock only."}`}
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
            <div className="grid sm:h-[calc(100dvh-27rem)] sm:min-h-[480px] lg:h-[calc(100dvh-20.625rem)] lg:min-h-[480px] min-w-0 overflow-hidden surface-card rounded-card bg-surface sm:grid-cols-[16rem_minmax(0,1fr)] md:grid-cols-[20rem_minmax(0,1fr)] xl:grid-cols-[20rem_minmax(0,1fr)_20rem]">
              <div
                className={cn(
                  "flex min-h-0 min-w-0 flex-col border-line sm:border-r",
                  current && "max-sm:hidden",
                )}
              >
                <div className="thread-filters space-y-2 border-b border-line p-3">
                  <fieldset className="pill-tabs quiet no-scrollbar">
                    <legend className="sr-only">State</legend>
                    {(
                      [
                        ["", "All"],
                        ["unread", "Unread"],
                        ["reply", "Needs reply"],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={filter.state === id}
                        onClick={() => setFilter((f) => ({ ...f, state: id }))}
                        className="pill-tab"
                      >
                        {label}
                      </button>
                    ))}
                  </fieldset>
                  <div className="grid grid-cols-2 gap-2 sm:max-md:grid-cols-1 [&_label]:grid [&_select]:w-full [&_select]:!max-w-none">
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
                  </div>
                </div>
                <ul className="thread-list min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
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
                        className="thread-row flex w-full cursor-pointer gap-3 p-3 text-left"
                      >
                        <Avatar name={c.name} />
                        <span className="block min-w-0 flex-1">
                          <span className="flex items-baseline gap-2">
                            <span
                              className={cn(
                                "min-w-0 flex-1 truncate",
                                c.unread ? "font-extrabold" : "font-semibold",
                              )}
                            >
                              {c.name}
                            </span>
                            <span className="shrink-0 text-xs text-ink-2">
                              {dayName(c.lastAt) === "Today"
                                ? formatTime(c.lastAt)
                                : formatDate(c.lastAt)}
                            </span>
                          </span>
                          <span className="flex items-center gap-2 text-xs text-ink-2">
                            <span className="min-w-0 flex-1 truncate">
                              {
                                msgs
                                  .filter(
                                    (m) =>
                                      m.conversationId === c.id &&
                                      m.author !== "note",
                                  )
                                  .sort((a, b) => b.at.localeCompare(a.at))[0]
                                  ?.text
                              }
                            </span>
                            {c.unread ? (
                              <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-danger-solid px-1.5 text-2xs font-bold text-white">
                                {c.unread}
                                <span className="sr-only"> unread</span>
                              </span>
                            ) : null}
                          </span>
                          <span className="flex flex-wrap items-center gap-1.5 pt-1.5 text-xs">
                            <ChannelLabel channel={c.channel} />
                            {c.needsReply ? (
                              <Badge tone="warning">Needs reply</Badge>
                            ) : null}
                            <AccountName id={c.accountId} />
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
                  "thread-pane flex min-h-0 min-w-0 flex-col",
                  leaving && "leaving",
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
                    onBack={back}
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
