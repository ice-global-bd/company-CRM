"use client";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DataState, EmptyState } from "@/components/ui/states";
import { useList, useSave } from "@/data";
import type { Notification } from "@/data/types";
import { cn, formatDateTime } from "@/lib/format";

export function NotificationList({
  limit,
  priority,
}: {
  limit?: number;
  priority?: Notification["priority"];
}) {
  const query = useList("notifications");
  const save = useSave("notifications");
  return (
    <DataState queries={[query]}>
      {(all) => {
        const rows = all
          .filter((n) => !priority || n.priority === priority)
          .slice(0, limit);
        if (!rows.length) return <EmptyState title="No notifications" />;
        return (
          <ul className="divide-y divide-line">
            {rows.map((n) => (
              <li key={n.id} className="flex items-start gap-2 py-2">
                <span
                  className={cn(
                    "mt-2 size-2 shrink-0 rounded-full",
                    n.read ? "bg-line-2" : "bg-red",
                  )}
                  aria-hidden
                />
                <div className="min-w-0 flex-1">
                  <Link
                    href={n.href}
                    className={cn(
                      "block text-[0.875rem] hover:underline",
                      !n.read && "font-semibold",
                    )}
                  >
                    {n.title}
                  </Link>
                  <span className="text-[0.8125rem] text-ink-2">
                    {n.priority} · {formatDateTime(n.at)} ·{" "}
                    {n.read ? "Read" : "Unread"}
                  </span>
                </div>
                {n.read ? null : (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      save.mutate({ id: n.id, patch: { read: true } })
                    }
                  >
                    Mark read
                  </Button>
                )}
              </li>
            ))}
          </ul>
        );
      }}
    </DataState>
  );
}
