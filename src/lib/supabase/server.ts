import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { resolveSupabaseKeys } from "@/lib/supabase-keys.mjs";

function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const key = resolveSupabaseKeys(process.env).publicKey;
  if (!url || !key) throw new Error("Supabase indisponível.");
  return { url, key };
}

export async function criarClienteSupabaseServidor() {
  const { url, key } = config();
  const store = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (cookiesParaDefinir) => {
        try {
          for (const { name, value, options } of cookiesParaDefinir) store.set(name, value, options);
        } catch {
          // Server Components não podem gravar cookies; o proxy renova a sessão nas requisições.
        }
      },
    },
  });
}
