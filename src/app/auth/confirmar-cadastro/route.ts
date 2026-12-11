import { NextResponse, type NextRequest } from "next/server";
import { criarClienteSupabaseServidor } from "@/lib/supabase/server";
import { destinoLocalAuth } from "@/lib/auth/destino";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const destino = destinoLocalAuth(request.nextUrl.searchParams.get("next"));
  const entrar = new URL("/entrar", request.url);
  const falha = new URL(entrar);
  falha.searchParams.set("confirmacao", "indisponivel");
  if (destino !== "/registrar") falha.searchParams.set("next", destino);

  if ((!code && !tokenHash) || (code && tokenHash)) return NextResponse.redirect(falha);

  try {
    const supabase = await criarClienteSupabaseServidor();
    const { error } = code
      ? await supabase.auth.exchangeCodeForSession(code)
      : await supabase.auth.verifyOtp({ token_hash: tokenHash!, type: "signup" });
    if (error) return NextResponse.redirect(falha);

    entrar.searchParams.set("email_confirmado", "1");
    if (destino !== "/registrar") entrar.searchParams.set("next", destino);
    return NextResponse.redirect(entrar);
  } catch {
    return NextResponse.redirect(falha);
  }
}
