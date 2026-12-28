"use client";
import { useQuery } from "@tanstack/react-query";
import { Eye, KeyRound, Link2, Monitor, Smartphone, UserX } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, Notice, Segmented } from "@/components/ui/card";
import { FormDialog } from "@/components/ui/form";
import { ConfirmDialog, Dialog } from "@/components/ui/overlay";
import { toast, withToast } from "@/components/ui/toast";
import { isLive } from "@/config/env";
import { crm, useAction } from "@/data";
import type { PortalAccount } from "@/data/types";
import { cn, formatDate, formatDateTime } from "@/lib/format";
import { ClientProgress } from "./progress";

const statusLabel: Record<
  PortalAccount["status"],
  { text: string; tone: "success" | "warning" | "neutral" }
> = {
  Invited: {
    text: "Waiting for the client to set a password",
    tone: "warning",
  },
  Active: { text: "Active", tone: "success" },
  Disabled: { text: "Turned off", tone: "neutral" },
};

function LinkDialog({
  link,
  expiresAt,
  onClose,
}: {
  link: string;
  expiresAt: string;
  onClose: () => void;
}) {
  return (
    <Dialog
      open
      onClose={onClose}
      title="Send this link to the client"
      description={`Send it privately, for example on WhatsApp. It works once, until ${formatDate(expiresAt)}, and is not shown again.`}
    >
      <code className="block break-all rounded-card bg-neutral-bg p-3">
        {link}
      </code>
      <p className="mt-3 text-[0.875rem] text-ink-2">
        The client opens it, chooses a password and then sees their progress.
        Afterwards they sign in at <b>{`${window.location.origin}/portal`}</b>.
      </p>
      {isLive ? null : (
        <p className="mt-2 text-[0.8125rem] text-ink-2">
          Demonstration: opening the link shows this client&apos;s page.
        </p>
      )}
      <div className="mt-3 flex justify-end gap-2">
        <Button
          onClick={() =>
            void navigator.clipboard
              .writeText(link)
              .then(() => toast("Link copied"))
          }
        >
          Copy
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Done
        </Button>
      </div>
    </Dialog>
  );
}

/**
 * A client's access to their own progress page, and a preview of exactly what
 * they see there.
 */
export function ClientPortalPanel({
  clientId,
  clientName,
  email,
  readOnly,
}: {
  clientId: string;
  clientName: string;
  email?: string;
  readOnly?: boolean;
}) {
  const status = useQuery({
    queryKey: ["clients", clientId, "portal"],
    queryFn: () => crm.actions.portalStatus(clientId),
  });
  const action = useAction();
  const [dialog, setDialog] = useState<"link" | "off" | null>(null);
  const [link, setLink] = useState<{ link: string; expiresAt: string }>();
  const [width, setWidth] = useState<"phone" | "computer">("phone");
  const account = status.data?.account ?? null;
  const first = clientName.trim().split(/\s+/)[0];

  if (status.isError)
    return (
      <Notice tone="danger">
        {status.error instanceof Error
          ? status.error.message
          : "The portal status could not be loaded."}
      </Notice>
    );
  if (!status.data)
    return (
      <p className="py-6 text-ink-2" role="status">
        Loading…
      </p>
    );

  const giving = !account || account.status === "Disabled";
  return (
    <div className="space-y-4">
      <Notice icon={Eye}>
        The client portal lets {first} see how their applications are
        progressing, step by step, without calling the office. They see only the
        steps below: no notes, documents, payments or staff comments.
      </Notice>

      <Card
        title="Access"
        action={
          readOnly ? null : (
            <span className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={giving ? "primary" : "secondary"}
                icon={giving ? Link2 : KeyRound}
                onClick={() => setDialog("link")}
              >
                {giving ? "Give portal access" : "New password link"}
              </Button>
              {account && account.status !== "Disabled" ? (
                <Button
                  size="sm"
                  variant="ghost"
                  icon={UserX}
                  onClick={() => setDialog("off")}
                >
                  Turn off access
                </Button>
              ) : null}
            </span>
          )
        }
      >
        {account ? (
          <dl className="grid gap-x-6 gap-y-2 text-[0.875rem] sm:grid-cols-2">
            <div>
              <dt className="text-ink-2">Status</dt>
              <dd>
                <Badge tone={statusLabel[account.status].tone}>
                  {statusLabel[account.status].text}
                </Badge>
              </dd>
            </div>
            <div>
              <dt className="text-ink-2">Signs in with</dt>
              <dd className="break-all">{account.email}</dd>
            </div>
            <div>
              <dt className="text-ink-2">Last signed in</dt>
              <dd>
                {account.lastLogin
                  ? formatDateTime(account.lastLogin)
                  : "Not yet"}
              </dd>
            </div>
            <div>
              <dt className="text-ink-2">Set up</dt>
              <dd>
                {formatDate(account.createdAt)} by {account.createdBy}
              </dd>
            </div>
            {account.linkExpiresAt ? (
              <div className="sm:col-span-2 text-ink-2">
                A password link is waiting to be used until{" "}
                {formatDate(account.linkExpiresAt)}.
              </div>
            ) : null}
          </dl>
        ) : (
          <p className="text-ink-2">
            {first} does not have portal access yet.
            {readOnly ? "" : " Click Give portal access to create a link."}
          </p>
        )}
      </Card>

      <Card
        title={`What ${first} sees`}
        action={
          <Segmented
            label="Preview size"
            value={width}
            onChange={setWidth}
            options={[
              ["phone", "Phone"],
              ["computer", "Computer"],
            ]}
          />
        }
      >
        <p className="mb-3 flex items-center gap-2 text-[0.875rem] text-ink-2">
          {width === "phone" ? (
            <Smartphone className="size-4" aria-hidden />
          ) : (
            <Monitor className="size-4" aria-hidden />
          )}
          Preview of the client&apos;s page, exactly as they see it. It changes
          as soon as you move an application to another stage.
        </p>
        <div
          className={cn(
            "mx-auto rounded-card border-4 border-line-2 bg-page p-4",
            width === "phone" ? "max-w-[24rem]" : "max-w-2xl",
          )}
        >
          <ClientProgress view={status.data.view} />
        </div>
      </Card>

      {dialog === "link" ? (
        <FormDialog
          open
          onClose={() => setDialog(null)}
          title={giving ? "Give portal access" : "New password link"}
          description={
            giving
              ? "The client signs in with this email. You get a link to send them; they choose their own password."
              : "Use this if the client forgot their password. The old password stops working once they set a new one."
          }
          submitLabel="Create link"
          initial={{ email: account?.email ?? email ?? "" }}
          fields={[{ name: "email", label: "Client's email", type: "email" }]}
          onSubmit={async (v) => {
            const made = await withToast(
              action.run((a) => a.portalLink(clientId, String(v.email))),
              "Link created",
            );
            setDialog(null);
            setLink(made);
          }}
        />
      ) : null}
      {link ? (
        <LinkDialog
          link={link.link}
          expiresAt={link.expiresAt}
          onClose={() => setLink(undefined)}
        />
      ) : null}
      <ConfirmDialog
        open={dialog === "off"}
        onClose={() => setDialog(null)}
        title="Turn off portal access?"
        text={`${first} is signed out at once and can no longer see the page. You can give access again later.`}
        confirmLabel="Turn off access"
        danger
        onConfirm={() =>
          withToast(
            action.run((a) => a.portalDisable(clientId)),
            "Portal access turned off",
          )
        }
      />
    </div>
  );
}
