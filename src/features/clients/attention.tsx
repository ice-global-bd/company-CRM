"use client";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Avatar, solidClass } from "@/components/ui/badge";
import { cn } from "@/lib/format";
import type { ClientView } from "./model";

export const isUrgent = (v: ClientView) => v.alerts.some((a) => a.urgent);

/**
 * One line per client: the single most pressing thing in full, the rest in quiet
 * text under it, so a counsellor can read straight down and know what to do.
 */
export function AttentionGroup({
  title,
  urgent,
  total,
  list,
}: {
  title: string;
  urgent?: boolean;
  total: number;
  list: ClientView[];
}) {
  if (!list.length) return null;
  return (
    <div className="mb-3">
      <h3
        className={cn(
          "mb-1.5 font-bold",
          urgent ? "text-danger" : "text-warning",
        )}
      >
        {title} ·{" "}
        {total > list.length ? `${list.length} of ${total}` : total}
      </h3>
      <ul className="space-y-2">
        {list.map((v) => {
          const main = v.alerts.find((x) => x.urgent) ?? v.alerts[0];
          const rest = v.alerts.filter((x) => x !== main);
          return (
            <li key={v.client.id}>
              <Link
                href={`/clients/${v.client.id}`}
                className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 rounded-control bg-page px-3 py-2.5 hover:bg-pale md:grid-cols-[auto_14rem_1fr_auto]"
              >
                <Avatar name={v.client.fullName} />
                <span className="truncate font-semibold text-navy">
                  {v.client.fullName}
                </span>
                <span className="min-w-0 max-md:col-span-2 max-md:col-start-2 max-md:row-start-2">
                  <span
                    className={cn(
                      "block w-fit rounded-control px-2.5 py-0.5 text-xs font-bold",
                      urgent ? solidClass.danger : solidClass.warning,
                    )}
                  >
                    {main?.text}
                  </span>
                  {rest.length ? (
                    <span className="mt-1 block text-xs text-ink-2">
                      Also: {rest.map((x) => x.text).join(" · ")}
                    </span>
                  ) : null}
                </span>
                <ChevronRight
                  className="size-5 text-ink-2 max-md:col-start-3 max-md:row-start-1"
                  aria-hidden
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
