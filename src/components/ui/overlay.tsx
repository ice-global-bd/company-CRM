"use client";
import { EllipsisVertical, X } from "lucide-react";
import { DropdownMenu, Dialog as RadixDialog } from "radix-ui";
import { type ReactNode, useState } from "react";
import { cn } from "@/lib/format";
import { Button, IconButton } from "./button";
import { useLeaveMotion, useSwipeDown } from "./overlay-sheet";

interface OverlayProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
}

function Overlay({
  open,
  onClose,
  title,
  description,
  children,
  className,
}: OverlayProps & { className: string }) {
  const swipe = useSwipeDown(onClose);
  const { scrim, panel } = useLeaveMotion();
  return (
    <RadixDialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay
          ref={scrim}
          className="scrim fixed inset-0 z-40 bg-scrim"
        />
        <RadixDialog.Content
          ref={panel}
          className={cn(
            "sheet fixed z-50 flex flex-col bg-surface shadow-overlay",
            // Below tablet width every overlay is a bottom sheet.
            "max-md:inset-x-0 max-md:bottom-0 max-md:max-h-[92dvh] max-md:rounded-t-card",
            className,
          )}
          style={swipe.style}
          onOpenAutoFocus={(e) => {
            // On touch screens, focus the sheet itself so no keyboard or focus ring pops up.
            if (!window.matchMedia("(pointer: coarse)").matches) return;
            e.preventDefault();
            (e.currentTarget as HTMLElement | null)?.focus();
          }}
          {...(description ? {} : { "aria-describedby": undefined })}
        >
          <div {...swipe.handlers} className="touch-none md:hidden" aria-hidden>
            <span className="mx-auto mt-2 block h-1.5 w-11 rounded-full bg-line-2" />
          </div>
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
            <div className="min-w-0">
              <RadixDialog.Title className="text-lg font-bold text-navy">
                {title}
              </RadixDialog.Title>
              {description ? (
                <RadixDialog.Description className="text-xs text-ink-2">
                  {description}
                </RadixDialog.Description>
              ) : null}
            </div>
            <IconButton label="Close" icon={X} onClick={onClose} />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain p-5 max-md:pb-[calc(env(safe-area-inset-bottom)+20px)]">
            {children}
          </div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

export function Dialog({ wide, ...props }: OverlayProps & { wide?: boolean }) {
  return (
    <Overlay
      {...props}
      className={cn(
        "md:left-1/2 md:top-1/2 md:max-h-[90vh] md:w-[calc(100vw-40px)] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-card",
        wide ? "md:max-w-3xl" : "md:max-w-xl",
      )}
    />
  );
}

export function Drawer(props: OverlayProps) {
  return (
    <Overlay
      {...props}
      className="drawer max-md:h-[92dvh] md:inset-y-0 md:right-0 md:w-[440px] md:rounded-l-card"
    />
  );
}

/** Confirmation. With `confirmWord`, the user must type it; with `reason`, a reason is required. */
export function ConfirmDialog({
  open,
  onClose,
  title,
  text,
  confirmLabel,
  onConfirm,
  danger,
  confirmWord,
  reason,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  text: string;
  confirmLabel: string;
  onConfirm: (reason: string) => unknown;
  danger?: boolean;
  confirmWord?: string;
  reason?: boolean;
  children?: ReactNode;
}) {
  const [typed, setTyped] = useState("");
  const [why, setWhy] = useState("");
  const [busy, setBusy] = useState(false);
  const close = () => {
    setTyped("");
    setWhy("");
    onClose();
  };
  const blocked =
    (confirmWord !== undefined && typed !== confirmWord) ||
    (reason === true && !why.trim());
  return (
    <Dialog open={open} onClose={close} title={title} description={text}>
      <div className="space-y-4">
        {children}
        {reason ? (
          <label className="block text-xs font-semibold">
            Reason
            <textarea
              value={why}
              onChange={(e) => setWhy(e.target.value)}
              rows={3}
              className="control mt-1"
            />
          </label>
        ) : null}
        {confirmWord ? (
          <label className="block text-xs font-semibold">
            Type {confirmWord} to confirm
            <input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              className="control mt-1"
            />
          </label>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button onClick={close}>Cancel</Button>
          <Button
            variant={danger ? "danger" : "primary"}
            disabled={blocked}
            loading={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm(why.trim());
                close();
              } catch {
                // The caller reports the failure; keep the dialog open.
              } finally {
                setBusy(false);
              }
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

export interface MenuItem {
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  danger?: boolean;
}

export function Menu({
  label,
  items,
  trigger,
}: {
  label: string;
  items: MenuItem[];
  trigger?: ReactNode;
}) {
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        {trigger ?? <IconButton label={label} icon={EllipsisVertical} />}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          className="z-60 max-h-[70vh] min-w-48 overflow-y-auto rounded-card border border-line bg-surface p-1 shadow-overlay"
        >
          {items.map((item) => (
            <DropdownMenu.Item
              key={item.label}
              disabled={item.disabled}
              onSelect={item.onSelect}
              className={cn(
                "flex min-h-9 cursor-pointer items-center rounded-control px-3 text-xs outline-none data-disabled:cursor-not-allowed data-disabled:opacity-50 data-highlighted:bg-pale pointer-coarse:min-h-11",
                item.danger && "text-danger",
              )}
            >
              {item.label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
