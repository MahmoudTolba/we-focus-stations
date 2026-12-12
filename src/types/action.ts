export type ActionError = {
  code: string;
  fields?: Record<string, string>;
  /** Seconds until the current join-throttle lock expires (rate_limited only). */
  retryAfterSeconds?: number;
};

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ActionError };
