import { z } from "zod";
import { registroSchema } from "@/lib/registro/schemas";
import { configServidor, rpc } from "@/lib/registro/servidor";
import { entradaHttp, falhaHttp, resolverReferencia, respostaPrivada } from "@/lib/registro/http";
import { ErroRegistro } from "@/lib/registro/erros";
import { criarClienteSupabaseServidor } from "@/lib/supabase/server";
import { codigoElegibilidadeBanco } from "@/lib/auth/cliente";
import { mesmaOrigem } from "@/lib/seguranca/origem";
import { revalidateTag } from "next/cache";

const resultado = z.array(z.object({ out_id: z.uuid(), out_protocolo: z.string().min(1).max(100), out_repetida: z.boolean() })).length(1);

export async function POST(request: Request) {
  if (!mesmaOrigem(request)) return respostaPrivada({ erro: { codigo: "origem_invalida" } }, 403);
  let etapa = "entrada";
  try {
    const dados = await entradaHttp(request, registroSchema);
    const config = configServidor();
    etapa = "autenticacao";
    const supabase = await criarClienteSupabaseServidor();
    const { data: { user } } = await supabase.auth.getUser();
    const { data: { session } } = await supabase.auth.getSession();
    if (!user || !session?.access_token) throw new ErroRegistro("autenticacao_necessaria");
    etapa = "elegibilidade";
    const { data: codigo, error: erroElegibilidade } = await supabase.rpc("elegibilidade_publicacao");
    if (erroElegibilidade) throw new ErroRegistro("indisponivel");
    const elegibilidade = codigoElegibilidadeBanco(codigo);
    if (!elegibilidade.permitido) throw new ErroRegistro(elegibilidade.codigo);

    etapa = "referencias";
    const [municipio, categoria] = await Promise.all([
      resolverReferencia("municipios", dados.municipio, config), resolverReferencia("categorias", dados.categoria, config),
    ]);
    etapa = "registro";
    const [salvo] = await rpc("registrar_ocorrencia", {
      p_municipio_id: municipio, p_categoria_id: categoria, p_titulo: dados.titulo, p_descricao: dados.descricao,
      p_anonimo: true, p_nome: null, p_whatsapp: null, p_consentimento: false, p_consentimento_versao: null,
      p_moderacao: "publicado", p_retencao_dias: null, p_chave_idempotencia: dados.chave_idempotencia,
      p_origem_hash: null,
    }, resultado, { ...config, accessToken: session.access_token });
    revalidateTag("problemas", { expire: 0 });
    return respostaPrivada({ id: salvo.out_id, protocolo: salvo.out_protocolo, confirmacao: "Relato recebido." }, 201);
  } catch (erro) { return falhaHttp(erro, "registrar", etapa); }
}
