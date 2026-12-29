"use client";
import { useState } from "react";
import { Badge, ChannelLabel } from "@/components/ui/badge";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, Notice, PageHeader } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { DataState, EmptyState } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { isLive } from "@/config/env";
import { channelLabels } from "@/config/lists";
import { useList } from "@/data";
import type { Contact } from "@/data/types";
import { cn, maskEmail } from "@/lib/format";
import { RevealPhone } from "./lead-workspace";

export function Contacts() {
  const contacts = useList("contacts");
  const leads = useList("leads");
  const cases = useList("cases");
  return (
    <>
      <PageHeader
        title="Contacts"
        subtitle="People, their channels, enquiries and cases."
        actions={
          <LinkButton href="/contacts/duplicates">
            Review duplicates
          </LinkButton>
        }
      />
      <DataState queries={[contacts, leads, cases]}>
        {(people, enquiries, caseRows) => {
          const own = (c: Contact) =>
            enquiries.filter((l) => l.contactId === c.id);
          const columns: Column<Contact>[] = [
            { id: "name", header: "Name", value: (c) => c.fullName },
            {
              id: "phone",
              header: "Phone",
              value: (c) => c.phone ?? "",
              cell: (c) => <RevealPhone phone={c.phone} />,
            },
            { id: "email", header: "Email", value: (c) => maskEmail(c.email) },
            {
              id: "channels",
              header: "Channels",
              value: (c) =>
                c.channelIdentities
                  .map((i) => channelLabels[i.channel])
                  .join(", "),
              cell: (c) => (
                <span className="tag-stack !max-w-none">
                  {c.channelIdentities.map((i) => (
                    <span
                      key={i.handle}
                      className="grid gap-1.5 md:grid-cols-[9rem_6rem]"
                    >
                      <ChannelLabel channel={i.channel} />
                      <Badge tone={i.verified ? "success" : "neutral"}>
                        {i.verified ? "Verified" : "Unverified"}
                      </Badge>
                    </span>
                  ))}
                </span>
              ),
            },
            {
              id: "enquiries",
              header: "Enquiries",
              value: (c) => own(c).length,
              align: "right",
            },
            {
              id: "cases",
              header: "Cases",
              value: (c) =>
                caseRows.filter((k) => own(c).some((l) => l.id === k.leadId))
                  .length,
              align: "right",
            },
            {
              id: "language",
              header: "Language",
              value: (c) => (c.language === "bn" ? "বাংলা" : "English"),
              filter: true,
            },
          ];
          return <DataTable label="contacts" rows={people} columns={columns} />;
        }}
      </DataState>
    </>
  );
}

/** The first two contacts sharing a phone number or email. A person still judges. */
function firstMatch(people: Contact[]) {
  const seen = new Map<string, Contact>();
  for (const person of people) {
    const digits = person.phone?.replace(/\D/g, "").slice(-10) ?? "";
    for (const key of [
      digits.length >= 7 ? digits : "",
      person.email?.toLowerCase() ?? "",
    ]) {
      if (!key) continue;
      const other = seen.get(key);
      if (other && other.id !== person.id) return [other, person];
      seen.set(key, person);
    }
  }
}

export function Duplicates() {
  const contacts = useList("contacts");
  const [decided, setDecided] = useState("");
  return (
    <>
      <PageHeader
        title="Duplicate review"
        subtitle="Compare records side by side. Nothing is merged automatically."
        actions={<LinkButton href="/contacts">All contacts</LinkButton>}
      />
      <Notice tone="warning">
        Never treat identities from different platforms as the same person
        without verification.
        {isLive
          ? " Decisions are not saved yet."
          : " The match below is a fixed demo example."}
      </Notice>
      <DataState queries={[contacts]}>
        {(people) => {
          const pair = (
            isLive
              ? (firstMatch(people) ?? [])
              : [
                  people.find((c) => c.id === "CT-1001"),
                  people.find((c) => c.id === "CT-1019"),
                ]
          ).filter((c): c is Contact => !!c);
          const [a, b] = pair;
          if (!a || !b) return <EmptyState title="No possible duplicates" />;
          const rows: [string, (c: Contact) => string][] = [
            ["Name", (c) => c.fullName],
            ["Phone", (c) => c.phone ?? "Not provided"],
            ["Email", (c) => c.email ?? "Not provided"],
            [
              "Channel identity",
              (c) =>
                c.channelIdentities
                  .map((i) => `${channelLabels[i.channel]}: ${i.handle}`)
                  .join(", "),
            ],
          ];
          const decide = (choice: string) => {
            setDecided(choice);
            toast(`Marked “${choice}” (${isLive ? "not saved" : "demo only"})`);
          };
          return (
            <Card
              title="Possible duplicate"
              action={
                decided ? (
                  <Badge tone="info">{decided}</Badge>
                ) : (
                  <Badge tone="warning">Needs a decision</Badge>
                )
              }
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-xs">
                  <thead>
                    <tr className="bg-page text-left">
                      <th className="p-2">Signal</th>
                      <th className="p-2">{a.id}</th>
                      <th className="p-2">{b.id}</th>
                      <th className="p-2">Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(([label, get]) => {
                      const same = get(a) === get(b);
                      return (
                        <tr key={label} className="border-t border-line">
                          <th scope="row" className="p-2 text-left">
                            {label}
                          </th>
                          <td
                            className={cn(
                              "break-all p-2",
                              !same && "bg-warning-bg",
                            )}
                          >
                            {get(a)}
                          </td>
                          <td
                            className={cn(
                              "break-all p-2",
                              !same && "bg-warning-bg",
                            )}
                          >
                            {get(b)}
                          </td>
                          <td className="p-2">
                            <Badge tone={same ? "success" : "warning"}>
                              {same ? "Matches" : "Differs"}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  onClick={() => decide("Merge requested")}
                >
                  Merge
                </Button>
                <Button onClick={() => decide("Keep separate")}>
                  Keep separate
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => decide("Needs verification")}
                >
                  Needs verification
                </Button>
              </div>
              <p className="mt-2 text-xs text-ink-2">
                Merging real records is future backend work; this only records
                your choice on screen.
              </p>
            </Card>
          );
        }}
      </DataState>
    </>
  );
}
