import { apiBaseUrl, getAdminToken } from "./session";

export class NodeApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function nodeAdmin(path: string, init: RequestInit = {}) {
  const token = await getAdminToken();
  if (!token) throw new NodeApiError(401, "Not signed in");
  const res = await fetch(`${apiBaseUrl()}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      "X-Admin-Token": token,
      ...(init.headers || {}),
    },
    cache: "no-store",
  });
  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { detail: text };
  }
  if (!res.ok) {
    throw new NodeApiError(res.status, data.detail || data.error || res.statusText);
  }
  return data;
}
