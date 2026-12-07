import { Check, Clock, HeartHandshake } from "lucide-react";
import type { PortalView } from "@/data/types";
import { cn, formatDate } from "@/lib/format";

/**
 * One plain sentence about the step the application is at. Stage names come
 * from the visa checklists; a step not listed here gets the general sentence.
 */
const explained: Record<string, string> = {
  Assessment:
    "We are reviewing your profile to plan the best route for your application.",
  "Admission application":
    "Your application to the university is being prepared or has been sent. Universities can take a few weeks to reply.",
  "Offer received":
    "You have an offer. We are preparing the next steps with you.",
  "Visa documents":
    "We are collecting and checking your documents so your application is complete.",
  Documents:
    "We are collecting and checking your documents so your application is complete.",
  "Business documents":
    "We are collecting and checking your business documents.",
  "Relationship evidence":
    "We are gathering the documents that show your family relationship.",
  "Sponsor documents": "We are collecting your sponsor's documents.",
  "Job offer": "We are working on your job offer with the employer.",
  "Work permit": "Your work permit is being arranged.",
  "Visa submitted":
    "Your visa application has been submitted. Waiting is normal at this step; we follow it closely.",
  "Application submitted":
    "Your application has been submitted. Waiting is normal at this step; we follow it closely.",
  "Interview or biometrics":
    "An interview or fingerprint appointment is part of this step. We will tell you the date and help you prepare.",
  Interview:
    "An interview is part of this step. We will tell you the date and help you prepare.",
  Decision:
    "The embassy is making its decision. This can take some time. We will contact you as soon as we hear.",
  Completed: "This application is complete.",
};

const general = "Your counsellor is working on this step.";

const statusText: Record<string, { label: string; tone: string }> = {
  Active: { label: "In progress", tone: "bg-info-bg text-info" },
  "On hold": { label: "Paused", tone: "bg-warning-bg text-warning" },
  Completed: { label: "Completed", tone: "bg-success-bg text-success" },
  Withdrawn: { label: "Stopped", tone: "bg-neutral-bg text-ink-2" },
};

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

function Application({ item }: { item: PortalView["applications"][number] }) {
  const done = item.milestones.filter((m) => m.state === "done").length;
  const total = item.milestones.length;
  const at = item.milestones.findIndex((m) => m.state === "current");
  const status = statusText[item.status] ?? {
    label: "In progress",
    tone: "bg-info-bg text-info",
  };
  const note =
    item.status === "On hold"
      ? "This application is paused for now. Your counsellor will explain why and what happens next."
      : item.status === "Withdrawn"
        ? "This application was stopped. Contact your counsellor if you have questions."
        : (explained[item.stage] ?? general);
  return (
    <section className="rounded-card bg-surface p-5 shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-[1.125rem] font-bold">{item.title}</h2>
          {item.detail ? (
            <p className="text-[0.875rem] text-ink-2">{item.detail}</p>
          ) : null}
        </div>
        <span
          className={cn(
            "rounded-full px-3 py-1 text-[0.8125rem] font-semibold",
            status.tone,
          )}
        >
          {status.label}
        </span>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-[0.8125rem] text-ink-2">
          <span>
            {item.status === "Completed"
              ? "All steps done"
              : `Step ${Math.max(at, 0) + 1} of ${total}`}
          </span>
          <span>Updated {formatDate(item.updatedAt)}</span>
        </div>
        <div
          role="progressbar"
          aria-label={`${item.title} progress`}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
          className="mt-1 h-2.5 overflow-hidden rounded-full bg-neutral-bg"
        >
          <span
            className="block h-full rounded-full bg-success transition-all"
            style={{ width: `${total ? ((done + 0.5) / total) * 100 : 0}%` }}
          />
        </div>
      </div>

      <p className="mt-4 rounded-card bg-pale p-3 text-[0.9375rem]">
        <b>Now: {item.stage}.</b> {note}
      </p>

      <ol className="mt-4">
        {item.milestones.map((m, i) => (
          <li key={m.name} className="relative flex gap-3 pb-4 last:pb-0">
            {i < item.milestones.length - 1 ? (
              <span
                aria-hidden
                className={cn(
                  "absolute left-[0.6875rem] top-6 h-[calc(100%-1.5rem)] w-0.5",
                  m.state === "done" ? "bg-success" : "bg-line-2",
                )}
              />
            ) : null}
            <span
              aria-hidden
              className={cn(
                "relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full",
                m.state === "done" && "bg-success text-on-brand",
                m.state === "current" &&
                  "bg-gold text-on-gold ring-4 ring-gold/25",
                m.state === "upcoming" && "border-2 border-line-3 bg-surface",
              )}
            >
              {m.state === "done" ? (
                <Check className="size-3.5" strokeWidth={3} />
              ) : m.state === "current" ? (
                <Clock className="size-3.5" strokeWidth={2.5} />
              ) : null}
            </span>
            <span className="min-w-0 pt-0.5">
              <span
                className={cn(
                  "block",
                  m.state === "current" && "font-bold",
                  m.state === "upcoming" && "text-ink-2",
                )}
              >
                {m.name}
                <span className="sr-only">
                  {m.state === "done"
                    ? ", done"
                    : m.state === "current"
                      ? ", in progress now"
                      : ", still to come"}
                </span>
              </span>
              <span className="block text-[0.8125rem] text-ink-2">
                {m.state === "done"
                  ? m.at
                    ? `Done, ${formatDate(m.at)}`
                    : "Done"
                  : m.state === "current"
                    ? m.at
                      ? `In progress since ${formatDate(m.at)}`
                      : "In progress now"
                    : "Still to come"}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * The client's own progress page. Staff see this same component as the
 * preview, so what they check is exactly what the client gets.
 */
export function ClientProgress({ view }: { view: PortalView }) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[1.5rem] font-bold">
          Hello, {firstName(view.client.fullName)}
        </h1>
        <p className="text-ink-2">
          Here is where your applications stand. Last updated{" "}
          {formatDate(view.updatedAt)}.
        </p>
      </div>
      <div className="flex gap-3 rounded-card border border-line-2 bg-surface p-4">
        <HeartHandshake className="size-6 shrink-0 text-navy" aria-hidden />
        <p className="text-[0.9375rem]">
          <b>{view.counsellor}</b> is looking after your file. Some steps take
          time, and waiting is normal. This page changes as soon as your file
          moves forward.
        </p>
      </div>
      {view.applications.length ? (
        view.applications.map((a) => <Application key={a.id} item={a} />)
      ) : (
        <p className="rounded-card bg-surface p-5 text-ink-2 shadow-card">
          Your application has not been opened yet. Your counsellor will add it
          here soon.
        </p>
      )}
      <p className="text-center text-[0.8125rem] text-ink-2">
        Questions? Contact {view.counsellor} at ICE Global.
      </p>
    </div>
  );
}
