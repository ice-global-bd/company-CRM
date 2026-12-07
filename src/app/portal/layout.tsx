import type { Metadata } from "next";
import Image from "next/image";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: {
    absolute: "Your application progress | ICE Global",
    template: "%s | ICE Global",
  },
};

/** The client's own pages: no staff menu, nothing from the CRM shell. */
export default function PortalLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-page pb-[calc(env(safe-area-inset-bottom)+24px)]">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
          <span className="rounded-control bg-plate px-2 py-1">
            <Image
              src="/brand/ice-global-logo.svg"
              alt="ICE Global"
              width={140}
              height={38}
              className="h-8 w-auto"
              unoptimized
              priority
            />
          </span>
          <span className="text-[0.875rem] font-semibold text-ink-2">
            Application progress
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-6">{children}</main>
    </div>
  );
}
