"use client";
import { useState } from "react";
import { ThemeChoice } from "@/components/shell/theme";
import { Avatar, Badge, StatusBadge } from "@/components/ui/badge";
import { Button, LinkButton } from "@/components/ui/button";
import {
  Card,
  DetailList,
  Notice,
  PageHeader,
  Segmented,
} from "@/components/ui/card";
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
      <PageHeader title="My profile" />
      <DataState queries={[users]}>
        {(rows) => {
          const u = rows.find((r) => r.id === me);
          if (!u) return <NotFoundState what="Profile" />;
          return (
            <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
              <Card title="Details" action={<StatusBadge status={u.status} />}>
                <div className="mb-3">
                  <Avatar name={u.name} size="lg" />
                </div>
                <DetailList
                  items={[
                    ["Name", u.name],
                    ["Email", u.email],
                    ["Role", roleLabels[u.role]],
                    ["Record scope", u.scope],
                  ]}
                />
              </Card>
              <Card title="Permissions (read only)">
                <ul className="flex flex-wrap gap-2">
                  {navGroups
                    .flatMap((g) => g.items)
                    .filter((i) => accessFor(u.role, i.module) !== "none")
                    .map((i) => (
                      <li key={i.href}>
                        <Badge
                          tone={
                            accessFor(u.role, i.module) === "full"
                              ? "success"
                              : "info"
                          }
                        >
                          {i.label}: {accessFor(u.role, i.module)}
                        </Badge>
                      </li>
                    ))}
                </ul>
              </Card>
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
              <div className="space-y-4">
                {isLive ? (
                  <SignOutCard />
                ) : (
                  <section id="sessions">
                    <Card title="Active sessions">
                      <ul className="divide-y divide-line">
                        {sessions.map((s) => (
                          <li
                            key={s}
                            className="flex items-center justify-between gap-2 py-2"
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
                <Card title="Preferences">
                  <p className="mb-1 text-[0.8125rem] font-semibold">
                    Appearance
                  </p>
                  <div className="mb-3">
                    <ThemeChoice />
                  </div>
                  <p className="mb-1 text-[0.8125rem] font-semibold">
                    Language
                  </p>
                  <p className="mb-3">
                    English{" "}
                    <span className="text-[0.8125rem] text-ink-2">
                      · Bangla translation not yet supplied
                    </span>
                  </p>
                  <p className="mb-1 text-[0.8125rem] font-semibold">
                    Table density
                  </p>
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
                </Card>
                {isLive ? null : (
                  <Notice
                    action={
                      <LinkButton href="/sign-in" size="sm">
                        Sign out
                      </LinkButton>
                    }
                  >
                    Sign-in is a mock screen.
                  </Notice>
                )}
              </div>
            </div>
          );
        }}
      </DataState>
    </>
  );
}
