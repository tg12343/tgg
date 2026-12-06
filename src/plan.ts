/** Monthly plan period helpers (1 month = 30 days). */

export const PLAN_DAYS = 30;

/** Slow sync cadence — days-only UI, so once per day is enough for expiry / verified refresh. */
export const PLAN_SYNC_MS = 24 * 60 * 60 * 1000;

export function addPlanDays(from: string | Date, days = PLAN_DAYS): string {
  const d = new Date(from);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

export function resolveExpiresAt(user: {
  plan_status?: string | null;
  plan_expires_at?: string | null;
  paid_at?: string | null;
} | null): string | null {
  if (!user) return null;
  if (user.plan_expires_at) return user.plan_expires_at;
  // Legacy rows: treat paid_at + 30d as the window
  if (user.plan_status === "active" && user.paid_at) return addPlanDays(user.paid_at);
  return null;
}

export function resolveStartedAt(user: {
  plan_started_at?: string | null;
  paid_at?: string | null;
} | null): string | null {
  if (!user) return null;
  return user.plan_started_at || user.paid_at || null;
}

export function daysRemaining(expiresAt?: string | null, now = Date.now()): number | null {
  if (!expiresAt) return null;
  // Whole calendar days only (no hour/minute churn)
  const end = new Date(expiresAt);
  const cur = new Date(now);
  const endDay = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  const curDay = Date.UTC(cur.getUTCFullYear(), cur.getUTCMonth(), cur.getUTCDate());
  return Math.max(0, Math.round((endDay - curDay) / 86_400_000));
}

export function isPlanLive(
  user: {
    plan_status?: string | null;
    plan_expires_at?: string | null;
    paid_at?: string | null;
  } | null,
  now = Date.now()
): boolean {
  if (!user || user.plan_status !== "active") return false;
  const exp = resolveExpiresAt(user);
  if (!exp) return true;
  return new Date(exp).getTime() > now;
}

export function formatShortDate(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return String(iso).slice(0, 10);
  }
}

export function formatPeriod(start?: string | null, end?: string | null): string {
  if (!start && !end) return "—";
  return `${formatShortDate(start)} → ${formatShortDate(end)}`;
}

export function remainingLabel(expiresAt?: string | null, now = Date.now()): string {
  const days = daysRemaining(expiresAt, now);
  if (days == null) return "—";
  if (days <= 0) return "expired";
  if (days === 1) return "1 day left";
  return `${days} days left`;
}

/** Next period start: extend from current expiry if still live, else now. */
export function nextPeriodBounds(user: {
  plan_status?: string | null;
  plan_started_at?: string | null;
  plan_expires_at?: string | null;
  paid_at?: string | null;
} | null): { startedAt: string; expiresAt: string } {
  const now = new Date();
  const exp = resolveExpiresAt(user);
  const live = Boolean(exp && new Date(exp).getTime() > now.getTime() && user?.plan_status === "active");
  const base = live && exp ? new Date(exp) : now;
  const startedAt =
    live && resolveStartedAt(user) ? String(resolveStartedAt(user)) : now.toISOString();
  return { startedAt, expiresAt: addPlanDays(base) };
}

/** Apply expiry to a user row in-memory (lazy). Returns whether status changed. */
export function applyExpiryInPlace(user: Record<string, any> | null, now = Date.now()): boolean {
  if (!user || user.plan_status !== "active") return false;
  const exp = resolveExpiresAt(user);
  if (!user.plan_expires_at && exp) user.plan_expires_at = exp;
  if (!user.plan_started_at && user.paid_at) user.plan_started_at = user.paid_at;
  if (exp && new Date(exp).getTime() <= now) {
    user.plan_status = "expired";
    return true;
  }
  return false;
}
