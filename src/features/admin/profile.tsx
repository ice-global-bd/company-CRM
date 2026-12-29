"use client";
import { type ReactNode, useState } from "react";
import { ThemeChoice } from "@/components/shell/theme";
import { Avatar, Badge, StatusBadge } from "@/components/ui/badge";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, Segmented } from "@/components/ui/card";
import { Form } from "@/components/ui/form";
import { DataState, NotFoundState } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { isLive } from "@/config/env";
import { roleLabels } from "@/config/lists";
import { navGroups } from "@/config/nav";
import { accessFor } from "@/config/roles";
import { useList } from "@/data";
import {
  setPreferences,
  useCurrentUserId,
  usePreferences,
} from "@/data/preferences";
import { PasswordAndSecondFactor, SignOutCard } from "./account-security";
import { levelLabels, levelTone } from "./configuration";
import { ProfilePhoto } from "./profile-photo";

/** One line of a card: the name on the left, its value or control on the right. */
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-13 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
      <dt className="text-xs font-semibold text-ink-2">{label}</dt>
      <dd className="min-w-0 break-words font-semibold">{children}</dd>
    </div>
  );
}

export function Profile() {
  const users = useList("users");
  const me = useCurrentUserId();
  const { compact } = usePreferences();
  const [sessions, setSessions] = useState([
    "This browser",
    "Sample phone session",
  ]);
  return (
    <>
      <DataState queries={[users]}>
        {(rows) => {
          const u = rows.find((r) => r.id === me);
          if (!u) return <NotFoundState what="Profile" />;
          const open = navGroups
            .flatMap((g) => g.items)
            .filter((item) => accessFor(u.role, item.module) !== "none");
          return (
            <div className="space-y-4">
              <header className="title-panel on-navy flex flex-wrap items-center gap-x-6 gap-y-5 rounded-card p-5 md:p-6">
                <span className="flex rounded-full ring-4 ring-white/30">
                  <Avatar name={u.name} photo={u.photo} size="xl" />
                </span>
                <div className="min-w-0 flex-1 basis-60">
                  <h1 className="break-words text-2xl font-bold leading-8 md:text-3xl md:leading-9">
                    {u.name}
                  </h1>
                  <p className="break-words text-sm opacity-90">{u.email}</p>
                  <p className="mt-2 flex flex-wrap gap-2">
                    <Badge tone="info">{roleLabels[u.role]}</Badge>
                    <StatusBadge status={u.status} />
                  </p>
                </div>
                <div className="min-w-0 max-w-full flex-1 basis-96">
                  <ProfilePhoto user={u} />
                </div>
              </header>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-4 [&>:last-child]:grow">
                  <Card title="Details">
                    <dl className="divide-y divide-line">
                      <Row label="Name">{u.name}</Row>
                      <Row label="Email">{u.email}</Row>
                      <Row label="Role">{roleLabels[u.role]}</Row>
                      <Row label="Records you can see">{u.scope}</Row>
                    </dl>
                  </Card>
                  <Card title="Preferences">
                    <dl className="divide-y divide-line" data-no-slide>
                      <Row label="Appearance">
                        <ThemeChoice />
                      </Row>
                      <Row label="Table density">
                        <Segmented
                          label="Table density"
                          value={compact ? "compact" : "comfortable"}
                          options={[
                            ["comfortable", "Comfortable"],
                            ["compact", "Compact"],
                          ]}
                          onChange={(v) =>
                            setPreferences({ compact: v === "compact" })
                          }
                        />
                      </Row>
                      <Row label="Language">
                        English{" "}
                        <span className="text-xs font-normal text-ink-2">
                          · Bangla not ready yet
                        </span>
                      </Row>
                    </dl>
                  </Card>
                </div>
                <div className="flex min-w-0 flex-col gap-4 [&>:last-child]:grow">
                  {isLive ? (
                    <PasswordAndSecondFactor />
                  ) : (
                    <Card
                      title="Change password"
                      footer="Demo only. Do not enter a real password; nothing is stored."
                    >
                      <Form
                        submitLabel="Change password"
                        fields={[
                          {
                            name: "current",
                            label: "Current password",
                            type: "password",
                            full: true,
                          },
                          { name: "next", label: "New password", type: "password" },
                          {
                            name: "again",
                            label: "Repeat new password",
                            type: "password",
                          },
                        ]}
                        validate={(v): Record<string, string> =>
                          v.again && v.again !== v.next
                            ? { again: "Passwords do not match" }
                            : {}
                        }
                        onSubmit={() =>
                          toast("Checked on screen only. No password was changed.")
                        }
                      />
                    </Card>
                  )}
                  {isLive ? (
                    <SignOutCard />
                  ) : (
                    <section id="sessions">
                      <Card
                        title="Active sessions"
                        action={
                          <LinkButton href="/sign-in" size="sm">
                            Sign out
                          </LinkButton>
                        }
                        footer="Demo only. Sign-in is a mock screen."
                      >
                        <ul className="divide-y divide-line">
                          {sessions.map((s) => (
                            <li
                              key={s}
                              className="flex min-h-13 items-center justify-between gap-2 py-2 font-semibold"
                            >
                              {s}
                              {s === "This browser" ? (
                                <Badge tone="success">Current</Badge>
                              ) : (
                                <Button
                                  size="sm"
                                  onClick={() =>
                                    setSessions(sessions.filter((x) => x !== s))
                                  }
                                >
                                  Revoke
                                </Button>
                              )}
                            </li>
                          ))}
                        </ul>
                      </Card>
                    </section>
                  )}
                </div>
              </div>

              <Card
                title="What you can open"
                footer="The owner sets this under Configuration, Role access."
              >
                <ul className="grid gap-x-8 md:grid-cols-2 xl:grid-cols-3">
                  {open.map((item) => {
                    const level = accessFor(u.role, item.module);
                    return (
                      <li
                        key={item.href}
                        className="flex min-h-12 items-center gap-3 border-t border-line py-2"
                      >
                        <item.icon
                          className="size-5 shrink-0 text-navy"
                          aria-hidden
                        />
                        <span className="min-w-0 flex-1 truncate font-semibold">
                          {item.label}
                        </span>
                        <Badge
                          tone={levelTone[level]}
                          className="w-20 justify-center"
                        >
                          {levelLabels[level]}
                        </Badge>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </div>
          );
        }}
      </DataState>
    </>
  );
}
