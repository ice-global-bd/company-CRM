import Image from "next/image";
import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center navy-wash gap-5 p-4 pb-[calc(env(safe-area-inset-bottom)+16px)] pt-[calc(env(safe-area-inset-top)+16px)]">
      <div className="rounded-card bg-plate px-6 py-3">
        <Image
          src="/brand/ice-global-logo.svg"
          alt="ICE Global"
          width={220}
          height={60}
          className="h-14 w-auto"
          unoptimized
          priority
        />
      </div>
      <div className="w-full max-w-md rounded-card bg-surface p-6 text-ink shadow-overlay">
        {children}
      </div>
    </main>
  );
}
