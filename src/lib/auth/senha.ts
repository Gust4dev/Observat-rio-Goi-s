import { callbackAuth } from "@/lib/auth/destino";

type ClienteAuthSenha = {
  auth: {
    updateUser: (atributos: { password: string }) => Promise<{ error: unknown | null }>;
    signInWithOtp: (credenciais: {
      email: string;
      options: { shouldCreateUser: false; emailRedirectTo: string };
    }) => Promise<{ error: unknown | null }>;
  };
};

type OpcoesSenha = {
  email: string;
  senha: string;
  origem: string;
  emailConfirmadoParaSenha: string | null;
};

export type ResultadoSenha =
  | { ok: false; codigo: "senha_nao_atualizada" }
  | { ok: true; confirmacao: "dispensada" | "enviada" | "pendente" };

function emailConfirmado(email: string, confirmado: string | null) {
  return Boolean(email.trim()) && email.trim().toLowerCase() === confirmado?.trim().toLowerCase();
}

export async function solicitarConfirmacaoEmailSenha(
  cliente: ClienteAuthSenha,
  email: string,
  origem: string,
): Promise<boolean> {
  try {
    const { error } = await cliente.auth.signInWithOtp({
      email: email.trim(),
      options: {
        shouldCreateUser: false,
        emailRedirectTo: callbackAuth(origem, "/conta?senha_email_confirmado=1"),
      },
    });
    return !error;
  } catch {
    return false;
  }
}

export async function atualizarSenhaCliente(
  cliente: ClienteAuthSenha,
  opcoes: OpcoesSenha,
): Promise<ResultadoSenha> {
  try {
    const { error } = await cliente.auth.updateUser({ password: opcoes.senha });
    if (error) return { ok: false, codigo: "senha_nao_atualizada" };
  } catch {
    return { ok: false, codigo: "senha_nao_atualizada" };
  }

  if (emailConfirmado(opcoes.email, opcoes.emailConfirmadoParaSenha)) {
    return { ok: true, confirmacao: "dispensada" };
  }

  const enviada = await solicitarConfirmacaoEmailSenha(cliente, opcoes.email, opcoes.origem);
  return { ok: true, confirmacao: enviada ? "enviada" : "pendente" };
}
