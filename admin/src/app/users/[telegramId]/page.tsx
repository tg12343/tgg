import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { UserDetailClient } from "@/components/UserDetailClient";
import { apiBaseUrl, getAdminToken } from "@/lib/session";

export default async function UserDetailPage({
  params,
}: {
  params: Promise<{ telegramId: string }>;
}) {
  const token = await getAdminToken();
  if (!token) redirect("/login");
  const { telegramId } = await params;

  let data: any = null;
  let error: string | null = null;
  try {
    const res = await fetch(`${apiBaseUrl()}/admin/users/${encodeURIComponent(telegramId)}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "X-Admin-Token": token,
      },
      cache: "no-store",
    });
    if (res.status === 401) redirect("/login");
    if (!res.ok) throw new Error(await res.text());
    data = await res.json();
  } catch (e: any) {
    error = e?.message || "Failed to load user";
  }

  const name = data?.user?.first_name || "Customer";
  const handle = data?.user?.username ? `@${data.user.username}` : null;

  return (
    <AppShell
      title={name}
      subtitle={handle || "Customer detail"}
    >
      <div className="mb-4">
        <Link href="/" prefetch className="text-sm text-ink-soft transition hover:text-accent">
          ← Operations
        </Link>
      </div>
      {error ? (
        <p className="rounded-xl border border-danger-soft bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      ) : null}
      {data ? <UserDetailClient data={data} /> : null}
    </AppShell>
  );
}
