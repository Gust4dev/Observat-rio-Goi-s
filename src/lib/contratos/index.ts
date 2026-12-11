import { z } from "zod";

export const erroApiSchema = z.object({ erro: z.union([z.string(), z.object({ codigo: z.string(), mensagem: z.string() })]) });
export const respostaOkSchema = z.object({ ok: z.literal(true) });
export const filaQuerySchema = z.object({ limite: z.coerce.number().int().min(1).max(100).default(50), moderacao: z.enum(["pendente", "publicado", "retido", "removido"]).optional(), situacao: z.string().optional(), municipio_id: z.coerce.number().int().positive().optional(), categoria_id: z.coerce.number().int().positive().optional(), ordem: z.enum(["antigos", "recentes"]).default("antigos"), cursor: z.string().max(1024).optional() });
export const moderarSchema = z.object({ acao: z.enum(["aprovar", "reter", "remover", "restaurar"]), motivo: z.string().min(1).max(1000).optional(), motivo_codigo: z.enum(["dados_pessoais", "conteudo_ofensivo", "fora_escopo", "spam", "duplicidade", "outro"]).optional() });
export const loteSchema = z.object({ ids: z.array(z.uuid()).min(1).max(50), acao: z.enum(["aprovar", "reter"]), motivo: z.string().min(1).max(1000).optional() });
export const exportacaoQuerySchema = z.object({ municipio: z.string().optional(), categoria: z.string().optional(), formato: z.enum(["json", "csv"]).default("json") });
export const dadosJsonSchema = z.object({ dados: z.array(z.record(z.string(), z.unknown())), total_linhas: z.number().int().nonnegative() });
export const denunciaInputSchema = z.object({ ocorrencia_id: z.uuid(), motivo: z.enum(["dado_pessoal", "acusacao_sem_base", "ameaca", "conteudo_ilegal", "spam", "duplicado", "outro"]), texto: z.string().min(1).max(1000).optional() });
export const respostaInputSchema = z.object({ ocorrencia_id: z.uuid(), vinculo: z.string().min(2).max(120), contato: z.string().min(3).max(254), texto: z.string().min(10).max(4000) });
export const acompanharInputSchema = z.object({ id: z.uuid() });
export const excluirInputSchema = z.object({ id: z.uuid() });
export const situacaoSchema = z.enum(["registrado", "em_analise", "encaminhado", "aguardando_resposta", "em_atendimento", "resolvido", "encerrado_sem_solucao"]);
export const moderacaoSchema = z.enum(["pendente", "publicado", "retido", "removido"]);
export const situacaoPublicaSchema = z.object({ protocolo: z.string(), titulo: z.string(), situacao: situacaoSchema, moderacao: moderacaoSchema, publicado_em: z.iso.datetime({ offset: true }).nullable(), criado_em: z.iso.datetime({ offset: true }), atualizacoes: z.array(z.object({ id: z.union([z.string(), z.number()]), tipo: z.string(), situacao_nova: situacaoSchema.nullable(), texto: z.string(), evidencia: z.string().nullable(), criado_em: z.iso.datetime({ offset: true }) })), respostas: z.array(z.object({ id: z.union([z.string(), z.number()]), autor_vinculo: z.string(), texto: z.string(), criado_em: z.iso.datetime({ offset: true }) })) });
export const denunciaAdminQuerySchema = z.object({ limite: z.coerce.number().int().min(1).max(100).default(50), offset: z.coerce.number().int().min(0).max(100000).default(0), ocorrencia_id: z.uuid().optional(), status: z.enum(["aberta", "em_analise", "procedente", "improcedente"]).optional() });
export const respostaAdminQuerySchema = z.object({ limite: z.coerce.number().int().min(1).max(100).default(50), offset: z.coerce.number().int().min(0).max(100000).default(0), ocorrencia_id: z.uuid().optional(), status: z.enum(["pendente", "publicada", "rejeitada"]).optional() });
export const filaAdminQuerySchema = filaQuerySchema.extend({ idade_min_dias: z.coerce.number().int().min(0).max(36500).optional(), idade_max_dias: z.coerce.number().int().min(0).max(36500).optional(), denuncia: z.enum(["true", "false"]).optional(), foto_pendente: z.enum(["true", "false"]).optional() });
export const saudeSchema = z.object({ aplicacao: z.literal("ok"), banco: z.enum(["ok", "indisponivel", "nao_configurado"]) });
export const auditoriaAdminSchema = z.object({ ocorrencia_id: z.uuid().optional(), admin_id: z.uuid().optional(), acao: z.string().regex(/^[a-z_]{1,80}$/).optional(), desde: z.iso.datetime({ offset: true }).optional(), ate: z.iso.datetime({ offset: true }).optional(), limite: z.coerce.number().int().min(1).max(100).default(50), offset: z.coerce.number().int().min(0).max(100000).default(0) });

export type ErroApi = z.infer<typeof erroApiSchema>;
export type FilaQuery = z.infer<typeof filaQuerySchema>;
export type ModerarInput = z.infer<typeof moderarSchema>;
export type LoteInput = z.infer<typeof loteSchema>;
export type ExportacaoQuery = z.infer<typeof exportacaoQuerySchema>;
export type DadosJson = z.infer<typeof dadosJsonSchema>;
export type DenunciaInput = z.infer<typeof denunciaInputSchema>;
export type RespostaInput = z.infer<typeof respostaInputSchema>;
export type AcompanharInput = z.infer<typeof acompanharInputSchema>;
export type ExcluirInput = z.infer<typeof excluirInputSchema>;
export type FilaAdminQuery = z.infer<typeof filaAdminQuerySchema>;
export type DenunciaAdminQuery = z.infer<typeof denunciaAdminQuerySchema>;
export type RespostaAdminQuery = z.infer<typeof respostaAdminQuerySchema>;
export type Saude = z.infer<typeof saudeSchema>;
export type AuditoriaAdminQuery = z.infer<typeof auditoriaAdminSchema>;

export const exemplosContrato = {
  erro: { erro: { codigo: "operacao_admin_falhou", mensagem: "Não foi possível concluir a operação administrativa." } },
  fila: { itens: [], total: 0, proximo_cursor: null },
  dados: { dados: [], total_linhas: 0 },
} as const;

/** Inventário HTTP intencionalmente explícito, verificado contra os Route Handlers. */
export const rotasContrato = [
  ["DELETE", "/api/cliente/conta"],
  ["GET", "/api/admin/dados"],
  ["GET", "/api/admin/equipe"],
  ["GET", "/api/admin/fila"],
  ["GET", "/api/admin/ocorrencias/{id}"],
  ["GET", "/api/admin/ocorrencias/{id}/contato"],
  ["GET", "/api/admin/sessao"],
  ["GET", "/api/cliente/relatos/{id}/motivo-remocao"],
  ["GET", "/api/dados"],
  ["GET", "/api/saude"],
  ["POST", "/api/acompanhar"],
  ["POST", "/api/admin/equipe/convidar"],
  ["POST", "/api/admin/equipe/{id}/cota"],
  ["POST", "/api/admin/equipe/{id}/desativar"],
  ["POST", "/api/admin/equipe/{id}/papel"],
  ["POST", "/api/admin/equipe/{id}/recuperar-totp"],
  ["POST", "/api/admin/equipe/{id}/rotacionar-codigo"],
  ["POST", "/api/admin/fator"],
  ["POST", "/api/admin/ocorrencias/{id}/comentarios"],
  ["POST", "/api/admin/ocorrencias/{id}/remover-falso"],
  ["POST", "/api/admin/sair"],
  ["POST", "/api/afeta"],
  ["POST", "/api/cliente/sair"],
  ["POST", "/api/denunciar"],
  ["POST", "/api/imagem"],
  ["POST", "/api/registrar"],
  ["POST", "/api/resposta"],
] as const;
