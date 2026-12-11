import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { resolveSupabaseKeys } from "@/lib/supabase-keys.mjs";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  response.headers.set("X-Robots-Tag", "noindex, nofollow");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const key = resolveSupabaseKeys(process.env).publicKey;
  const temSessao = request.cookies.getAll().some(({ name }) => /^sb-.+-auth-token(?:\.\d+)?$/.test(name));
  if (url && key && temSessao) {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesParaDefinir, cabecalhosSessao) => {
          for (const { name, value } of cookiesParaDefinir) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          response.headers.set("X-Robots-Tag", "noindex, nofollow");
          for (const [name, value] of Object.entries(cabecalhosSessao)) response.headers.set(name, value);
          for (const { name, value, options } of cookiesParaDefinir) response.cookies.set(name, value, options);
        },
      },
    });
    await supabase.auth.getClaims();
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
