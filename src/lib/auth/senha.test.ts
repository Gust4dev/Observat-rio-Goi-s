import { beforeEach, describe, expect, it, vi } from "vitest";
import { atualizarSenhaCliente, solicitarConfirmacaoEmailSenha } from "./senha";

const auth = {
  updateUser: vi.fn(),
  signInWithOtp: vi.fn(),
};

beforeEach(() => {
  vi.resetAllMocks();
  auth.updateUser.mockResolvedValue({ error: null });
  auth.signInWithOtp.mockResolvedValue({ error: null });
});

describe("acesso por senha na conta do cliente", () => {
  it("salva a senha e pede confirmação por link antes de habilitar publicação por senha", async () => {
    const resultado = await atualizarSenhaCliente({ auth }, {
      email: "pessoa@example.test",
      senha: "senha-longa-segura",
      origem: "https://observatorio.example",
      emailConfirmadoParaSenha: null,
    });

    expect(resultado).toEqual({ ok: true, confirmacao: "enviada" });
    expect(auth.updateUser).toHaveBeenCalledWith({ password: "senha-longa-segura" });
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      email: "pessoa@example.test",
      options: {
        shouldCreateUser: false,
        emailRedirectTo: "https://observatorio.example/auth/callback?next=%2Fconta%3Fsenha_email_confirmado%3D1",
      },
    });
  });

  it("não pede confirmação adicional quando o mesmo endereço já foi comprovado para senha", async () => {
    const resultado = await atualizarSenhaCliente({ auth }, {
      email: "Pessoa@example.test",
      senha: "senha-longa-segura",
      origem: "https://observatorio.example",
      emailConfirmadoParaSenha: "pessoa@example.test",
    });

    expect(resultado).toEqual({ ok: true, confirmacao: "dispensada" });
    expect(auth.updateUser).toHaveBeenCalledOnce();
    expect(auth.signInWithOtp).not.toHaveBeenCalled();
  });

  it("não envia link quando o Supabase não conseguiu atualizar a senha", async () => {
    auth.updateUser.mockResolvedValue({ error: new Error("auth failure") });

    const resultado = await atualizarSenhaCliente({ auth }, {
      email: "pessoa@example.test",
      senha: "senha-longa-segura",
      origem: "https://observatorio.example",
      emailConfirmadoParaSenha: null,
    });

    expect(resultado).toEqual({ ok: false, codigo: "senha_nao_atualizada" });
    expect(auth.signInWithOtp).not.toHaveBeenCalled();
  });

  it("informa confirmação pendente se a senha foi salva mas o envio do link falhou", async () => {
    auth.signInWithOtp.mockResolvedValue({ error: new Error("mail unavailable") });

    const resultado = await atualizarSenhaCliente({ auth }, {
      email: "pessoa@example.test",
      senha: "senha-longa-segura",
      origem: "https://observatorio.example",
      emailConfirmadoParaSenha: null,
    });

    expect(resultado).toEqual({ ok: true, confirmacao: "pendente" });
  });

  it("reenvia confirmação sem criar outra conta", async () => {
    const resultado = await solicitarConfirmacaoEmailSenha({ auth }, "pessoa@example.test", "https://observatorio.example");

    expect(resultado).toBe(true);
    expect(auth.updateUser).not.toHaveBeenCalled();
    expect(auth.signInWithOtp).toHaveBeenCalledWith(expect.objectContaining({
      options: expect.objectContaining({ shouldCreateUser: false }),
    }));
  });
});
