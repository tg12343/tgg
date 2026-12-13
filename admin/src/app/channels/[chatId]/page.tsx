import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { ChannelAudienceClient } from "@/components/ChannelAudienceClient";
import { getAdminToken, apiBaseUrl } from "@/lib/session";

export default async function ChannelAudiencePage({
  params,
}: {
  params: Promise<{ chatId: string }>;
}) {
  const { chatId: raw } = await params;
  const chatId = Number(raw);
  if (!Number.isFinite(chatId)) notFound();

  const token = await getAdminToken();
  if (!token) redirect("/login");

  let data: any = null;
  let error: string | null = null;
  try {
    const res = await fetch(`${apiBaseUrl()}/admin/audience/${chatId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "X-Admin-Token": token,
      },
      cache: "no-store",
    });
    if (res.status === 401) redirect("/login");
    if (res.status === 404) notFound();
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.detail || body.error || "Failed to load");
    }
    data = await res.json();
  } catch (e: any) {
    error = e?.message || "API offline";
  }

  const title =
    data?.channel?.title ||
    (data?.channel?.username ? `@${data.channel.username}` : `Channel ${chatId}`);

  return (
    <AppShell title={title} subtitle="Daily adds + DB totals while the bot is admin.">
      <p className="mb-5">
        <Link href="/" prefetch className="text-sm text-ink-soft transition hover:text-accent">
          ← Operations
        </Link>
      </p>
      {error ? (
        <p className="rounded-xl border border-danger-soft bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      ) : data ? (
        <ChannelAudienceClient data={data} />
      ) : null}
    </AppShell>
  );
}
