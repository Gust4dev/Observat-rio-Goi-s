import "server-only";
import type { ZodType } from "zod";
import { ErroRegistro } from "./erros";
import { resolveSupabaseKeys, supabaseApiHeaders } from "../supabase-keys.mjs";

const FUNCOES = [
  "registrar_ocorrencia", "registrar_imagem", "consultar_slot_imagem", "acompanhar_ocorrencia",
  "solicitar_exclusao_ocorrencia", "registrar_confirmacao", "registrar_denuncia", "registrar_resposta",
] as const;
export type FuncaoRegistro = (typeof FUNCOES)[number];

/** The open site needs only its Supabase URL and publishable key. */
export function configServidor() {
  let url: URL;
  try { url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""); }
  catch { throw new ErroRegistro("indisponivel"); }
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || url.pathname !== "/") throw new ErroRegistro("indisponivel");
  const chave = resolveSupabaseKeys(process.env).publicKey;
  if (!chave) throw new ErroRegistro("indisponivel");
  return { base: url.origin, chave };
}

export async function rpc<T>(
  funcao: FuncaoRegistro, parametros: Record<string, unknown>, schema: ZodType<T>,
  config?: Pick<ReturnType<typeof configServidor>, "base" | "chave"> & { accessToken?: string },
): Promise<T> {
  if (!(FUNCOES as readonly string[]).includes(funcao)) throw new ErroRegistro("indisponivel");
  const { base, chave } = config ?? configServidor();
  let resposta: Response;
  try {
    resposta = await fetch(`${base}/rest/v1/rpc/${funcao}`, {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(8000),
      headers: {
        ...supabaseApiHeaders(chave),
        ...(config?.accessToken ? { Authorization: `Bearer ${config.accessToken}` } : {}),
        "Content-Type": "application/json", Accept: "application/json",
      },
      body: JSON.stringify(parametros),
    });
  } catch { throw new ErroRegistro("indisponivel"); }
  if (!resposta.ok) {
    let codigo: unknown;
    try { codigo = (await resposta.json() as { code?: unknown }).code; } catch { /* contrato externo */ }
    if (codigo === "P0002") throw new ErroRegistro("nao_encontrado", codigo);
    if (codigo === "22023" || codigo === "23505") throw new ErroRegistro("conflito", codigo);
    throw new ErroRegistro("indisponivel");
  }
  let corpo: unknown;
  try { corpo = await resposta.json(); } catch { throw new ErroRegistro("indisponivel"); }
  const valido = schema.safeParse(corpo);
  if (!valido.success) throw new ErroRegistro("indisponivel");
  return valido.data;
}
