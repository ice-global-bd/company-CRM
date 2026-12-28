"use client";
import { CircleAlert, CircleCheck } from "lucide-react";
import { useSyncExternalStore } from "react";
import { isLive } from "@/config/env";
import { cn } from "@/lib/format";
import { solidClass } from "./badge";

interface ToastItem {
  id: number;
  text: string;
  failed: boolean;
}
let items: ToastItem[] = [];
let next = 0;
const listeners = new Set<() => void>();
const emit = () => {
  for (const l of listeners) l();
};

export function toast(text: string, failed = false) {
  const id = ++next;
  items = [...items, { id, text, failed }];
  emit();
  setTimeout(() => {
    items = items.filter((t) => t.id !== id);
    emit();
  }, 4500);
}

/** Runs a save and reports success only after the adapter resolves. */
export async function withToast<T>(
  action: Promise<T>,
  success: string,
): Promise<T> {
  try {
    const result = await action;
    toast(isLive ? success : `${success} (demo only)`);
    return result;
  } catch (error) {
    toast(error instanceof Error ? error.message : "Action failed.", true);
    throw error;
  }
}

const none: ToastItem[] = [];

export function Toaster() {
  const list = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => items,
    () => none,
  );
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+80px)] z-70 flex flex-col items-end gap-2 lg:bottom-4"
    >
      {list.map((t) => (
        <div
          key={t.id}
          className={cn(
            "toast-in flex max-w-sm items-center gap-2 rounded-card px-4 py-3 text-xs shadow-overlay",
            t.failed
              ? solidClass.danger
              : solidClass.success,
          )}
        >
          {t.failed ? (
            <CircleAlert className="size-5 shrink-0" aria-hidden />
          ) : (
            <CircleCheck className="pop size-5 shrink-0" aria-hidden />
          )}
          {t.text}
        </div>
      ))}
    </div>
  );
}
