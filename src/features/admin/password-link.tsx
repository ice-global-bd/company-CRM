"use client";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/overlay";
import { toast } from "@/components/ui/toast";

/** Shown once, to be passed to the colleague privately. */
export function PasswordLink({
  link,
  onClose,
}: {
  link: string;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={!!link}
      onClose={onClose}
      title="Password link"
      description="Give this to the person privately. It works once, for 3 days, and is not shown again."
    >
      <code className="block break-all rounded-card bg-neutral-bg p-3">
        {link}
      </code>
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
