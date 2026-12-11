const ERROS = {
  indisponivel: { status: 503, mensagem: "Não foi possível concluir agora. Tente novamente mais tarde." },
  autenticacao_necessaria: { status: 401, mensagem: "Entre na sua conta para enviar um relato." },
  email_nao_confirmado: { status: 403, mensagem: "Confirme o e-mail antes de enviar um relato." },
  telefone_obrigatorio: { status: 403, mensagem: "Informe um telefone antes de enviar um relato." },
  telefone_indisponivel: { status: 409, mensagem: "Esse telefone já está associado a outra conta." },
  entrada_invalida: { status: 422, mensagem: "Confira os campos e tente novamente." },
  corpo_invalido: { status: 400, mensagem: "Não foi possível ler o envio. Tente novamente." },
  corpo_grande: { status: 413, mensagem: "O envio ultrapassou o tamanho permitido." },
  nao_encontrado: { status: 404, mensagem: "Relato não encontrado." },
  conflito: { status: 409, mensagem: "Não foi possível confirmar este envio. Tente novamente com os mesmos dados." },
} as const;

export type CodigoErroRegistro = keyof typeof ERROS;
export class ErroRegistro extends Error {
  constructor(readonly codigo: CodigoErroRegistro, readonly sqlstate?: string) {
    super(ERROS[codigo].mensagem);
    this.name = "ErroRegistro";
  }
}

/** Nunca serializa mensagem, cause ou dados de um erro externo. */
export function respostaErro(erro: unknown): Response {
  const codigo = erro instanceof ErroRegistro ? erro.codigo : "indisponivel";
  const { status, mensagem } = ERROS[codigo];
  return Response.json({ erro: { codigo, mensagem } }, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex, nofollow" },
  });
}
