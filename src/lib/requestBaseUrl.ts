import { headers } from "next/headers";

/** Base URL for the current request (used to show webhook / tool URLs on the dashboard). */
export async function getRequestBaseUrl(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return "http://localhost:3000";

  const isLocal = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  const proto =
    h.get("x-forwarded-proto") ?? (isLocal ? "http" : "https");

  return `${proto}://${host}`;
}
