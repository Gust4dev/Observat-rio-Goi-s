import { z } from "zod";
import { ErroRegistro } from "@/lib/registro/erros";
import { rpc } from "@/lib/registro/servidor";
import { entradaHttp, falhaHttp, respostaPrivada } from "@/lib/registro/http";
import { SITUACOES } from "@/lib/situacao";

const entrada = z.strictObject({ id: z.uuid() });
const instante = z.string().datetime({ offset: true });
const schema = z.array(z.object({
  out_id: z.uuid(), out_protocolo: z.string(), out_titulo: z.string(), out_situacao: z.enum(SITUACOES),
  out_moderacao: z.enum(["pendente", "publicado", "retido", "removido"]), out_motivo_remocao: z.string().nullable(),
  out_publicado_em: instante.nullable(), out_criado_em: instante, out_atualizacoes: z.array(z.object({
    id: z.union([z.string(), z.number()]), tipo: z.string(), situacao_nova: z.enum(SITUACOES).nullable(), texto: z.string(), evidencia: z.string().nullable(), criado_em: instante,
  })), out_respostas: z.array(z.object({ id: z.union([z.string(), z.number()]), autor_vinculo: z.string(), texto: z.string(), criado_em: instante })),
})).max(1);

export async function POST(request: Request) {
  try {
    const { id } = await entradaHttp(request, entrada);
    const [r] = await rpc("acompanhar_ocorrencia", { p_id: id }, schema);
    if (!r) throw new ErroRegistro("nao_encontrado");
    return respostaPrivada({ id: r.out_id, protocolo: r.out_protocolo, titulo: r.out_titulo, situacao: r.out_situacao, moderacao: r.out_moderacao, publicado_em: r.out_publicado_em, criado_em: r.out_criado_em, atualizacoes: r.out_atualizacoes, respostas: r.out_respostas });
  } catch (erro) { return falhaHttp(erro, "acompanhar"); }
}
