export function daysRemaining(expiresAt?: string | null, now = Date.now()): number | null {
  if (!expiresAt) return null;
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
  } | null,
  now = Date.now(),
): boolean {
  if (!user || user.plan_status !== "active") return false;
  if (!user.plan_expires_at) return true;
  return new Date(user.plan_expires_at).getTime() > now;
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
