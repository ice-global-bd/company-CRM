import type { ReactNode } from "react";

/** Re-mounts on navigation so each screen fades in, as in an app. */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="page-enter space-y-5">{children}</div>;
}
