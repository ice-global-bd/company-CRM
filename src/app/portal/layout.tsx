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
    <div className="min-h-dvh pb-[calc(env(safe-area-inset-bottom)+24px)]">
      <header className="px-4 pt-4">
        <div className="glass-bar mx-auto flex max-w-[40rem] items-center gap-3 rounded-full px-4 py-2">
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
          <span className="text-xs font-semibold text-ink-2">
            Application progress
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-6">{children}</main>
    </div>
  );
}
