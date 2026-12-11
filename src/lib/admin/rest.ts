import "server-only";

import { resolveSupabaseKeys, supabaseApiHeaders } from "@/lib/supabase-keys.mjs";

export class FalhaPostgrestAdmin extends Error {
  constructor(readonly status: number) { super("Operação administrativa indisponível."); }
}

function config() {
  const base = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
  const key = resolveSupabaseKeys(process.env).publicKey;
  if (base.protocol !== "https:" || base.username || base.password || base.pathname !== "/" || base.search || base.hash || !key) {
    throw new FalhaPostgrestAdmin(503);
  }
  return { base: base.origin, key };
}

export async function postgrestAdmin(token: string, path: string, init: RequestInit = {}) {
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) throw new FalhaPostgrestAdmin(400);
  const { base, key } = config();
  let response: Response;
  try {
    response = await fetch(`${base}/rest/v1${path}`, {
      ...init,
      headers: {
        ...supabaseApiHeaders(key),
        Authorization: `Bearer ${token}`,
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
  } catch { throw new FalhaPostgrestAdmin(503); }
  if (!response.ok) throw new FalhaPostgrestAdmin(response.status === 401 ? 401 : response.status === 403 ? 403 : 503);
  return response.status === 204 ? null : response.json();
}

export function jsonAdmin(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" },
  });
}
