"use client";
import { CircleAlert, Inbox, Lock, SearchX } from "lucide-react";
import type { ReactNode } from "react";
import { isLive } from "@/config/env";
import { Button, LinkButton } from "./button";

export function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="space-y-3 rounded-card bg-surface p-5 shadow-card"
    >
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="h-8 animate-pulse rounded-control bg-neutral-bg"
        />
      ))}
    </div>
  );
}

function Message({
  icon: Icon,
  title,
  text,
  children,
}: {
  icon: typeof Inbox;
  title: string;
  text?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-card bg-surface px-4 py-10 text-center shadow-card">
      <Icon className="size-8 text-navy" aria-hidden />
      <p className="text-lg font-bold">{title}</p>
      {text ? (
        <p className="max-w-md text-[0.875rem] text-ink-2">{text}</p>
      ) : null}
      {children}
    </div>
  );
}

export const EmptyState = ({
  title = "Nothing here yet",
  text,
  children,
}: {
  title?: string;
  text?: string;
  children?: ReactNode;
}) => (
  <Message icon={Inbox} title={title} text={text}>
    {children}
  </Message>
);

export const ErrorState = ({
  error,
  onRetry,
}: {
  error?: Error | null;
  onRetry: () => void;
}) => (
  <div role="alert">
    <Message
      icon={CircleAlert}
      title="Something went wrong"
      text={error?.message}
    >
      <Button variant="secondary" onClick={onRetry}>
        Retry
      </Button>
    </Message>
  </div>
);

export const PermissionDenied = () => (
  <Message
    icon={Lock}
    title="You do not have access"
    text="Your current role cannot view this page. Ask an owner or administrator if you need it."
  >
    <LinkButton href="/">Back to overview</LinkButton>
  </Message>
);

export const NotFoundState = ({ what = "Record" }: { what?: string }) => (
  <Message
    icon={SearchX}
    title={`${what} not found`}
    text={
      isLive
        ? "It may not exist, or your role may not open it."
        : "It may have been removed, or the demo data was reset by a page reload."
    }
  >
    <LinkButton href="/">Back to overview</LinkButton>
  </Message>
);

interface QueryLike<T> {
  data: T | undefined;
  isPending: boolean;
  isError: boolean;
  error: Error | null;
  refetch: () => unknown;
}

type Values<Q> = {
  [K in keyof Q]: Q[K] extends QueryLike<infer T> ? T : never;
};

/** Renders loading and error states for one or more queries, then the content. */
export function DataState<Q extends QueryLike<unknown>[]>({
  queries,
  children,
}: {
  queries: [...Q];
  children: (...data: Values<Q>) => ReactNode;
}) {
  const failed = queries.find((q) => q.isError);
  if (failed)
    return (
      <ErrorState
        error={failed.error}
        onRetry={() => queries.forEach((q) => void q.refetch())}
      />
    );
  if (queries.some((q) => q.isPending)) return <Skeleton />;
  return <>{children(...(queries.map((q) => q.data) as Values<Q>))}</>;
}
