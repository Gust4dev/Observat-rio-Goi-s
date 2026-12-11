export type MetodoSessaoCliente = "password" | "oauth" | "indisponivel";
export type CodigoElegibilidade = "email_nao_confirmado" | "telefone_obrigatorio" | "telefone_indisponivel";
export type ResultadoElegibilidade = { permitido: true } | { permitido: false; codigo: CodigoElegibilidade };

export interface EstadoClientePublicacao {
  emailAtual: string | null;
  emailConfirmadoPara: string | null;
  telefone: string | null;
  telefoneDisponivel: boolean;
}

export function elegibilidadePublicacao(
  cliente: EstadoClientePublicacao,
  sessao: { autenticada: boolean; metodo: MetodoSessaoCliente },
): ResultadoElegibilidade {
  if (!sessao.autenticada || sessao.metodo === "indisponivel") {
    return { permitido: false, codigo: "email_nao_confirmado" };
  }
  if (sessao.metodo === "oauth") return { permitido: true };

  const email = cliente.emailAtual?.trim().toLowerCase();
  const confirmado = cliente.emailConfirmadoPara?.trim().toLowerCase();
  if (!email || confirmado !== email) {
    return { permitido: false, codigo: "email_nao_confirmado" };
  }
  if (!cliente.telefone) return { permitido: false, codigo: "telefone_obrigatorio" };
  if (!cliente.telefoneDisponivel) return { permitido: false, codigo: "telefone_indisponivel" };
  return { permitido: true };
}

export function codigoElegibilidadeBanco(valor: unknown): ResultadoElegibilidade {
  if (valor === null) return { permitido: true };
  if (valor === "email_nao_confirmado" || valor === "telefone_obrigatorio" || valor === "telefone_indisponivel") {
    return { permitido: false, codigo: valor };
  }
  return { permitido: false, codigo: "email_nao_confirmado" };
}
