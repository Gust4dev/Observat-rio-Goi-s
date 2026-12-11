import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { criarClienteSupabaseServidor } from "@/lib/supabase/server";
import { destinoLocalAuth } from "@/lib/auth/destino";

function redirecionarPrivado(destino: URL) {
  const response = NextResponse.redirect(destino);
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const tipoOtp = request.nextUrl.searchParams.get("type");
  const destino = destinoLocalAuth(request.nextUrl.searchParams.get("next"));
  const falha = new URL("/entrar", request.url);
  falha.searchParams.set("confirmacao", "indisponivel");
  if (destino !== "/registrar") falha.searchParams.set("next", destino);
  const tiposOtp: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];
  if (!code && (!tokenHash || !tipoOtp || !tiposOtp.includes(tipoOtp as EmailOtpType))) return redirecionarPrivado(falha);

  try {
    const supabase = await criarClienteSupabaseServidor();
    const { error } = code
      ? await supabase.auth.exchangeCodeForSession(code)
      : await supabase.auth.verifyOtp({ token_hash: tokenHash!, type: tipoOtp as EmailOtpType });
    if (error) return redirecionarPrivado(falha);
    return redirecionarPrivado(new URL(destino, request.url));
  } catch {
    return redirecionarPrivado(falha);
  }
}
