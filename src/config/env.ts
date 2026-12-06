/** Empty: the demonstration on sample data. Set: the screens use this backend. */
export const env = {
  apiBaseUrl: (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, ""),
} as const;

export const isLive = env.apiBaseUrl !== "";
