import { describe, expect, it } from "vitest";
import { codigoElegibilidadeBanco, elegibilidadePublicacao } from "./cliente";

const cliente = {
  emailAtual: "Pessoa@exemplo.test",
  emailConfirmadoPara: "pessoa@exemplo.test",
  telefone: "+5562999990000",
  telefoneDisponivel: true,
};

describe("elegibilidade de publicação do cliente", () => {
  it("permite OAuth sem exigir telefone", () => {
    expect(elegibilidadePublicacao({ ...cliente, telefone: null }, { autenticada: true, metodo: "oauth" }))
      .toEqual({ permitido: true });
  });

  it("exige confirmação de e-mail antes do telefone na sessão por senha", () => {
    expect(elegibilidadePublicacao({ ...cliente, emailConfirmadoPara: null }, { autenticada: true, metodo: "password" }))
      .toEqual({ permitido: false, codigo: "email_nao_confirmado" });
  });

  it("exige telefone único para senha", () => {
    expect(elegibilidadePublicacao({ ...cliente, telefone: null }, { autenticada: true, metodo: "password" }))
      .toEqual({ permitido: false, codigo: "telefone_obrigatorio" });
    expect(elegibilidadePublicacao({ ...cliente, telefoneDisponivel: false }, { autenticada: true, metodo: "password" }))
      .toEqual({ permitido: false, codigo: "telefone_indisponivel" });
  });

  it("nega sessão ausente, método desconhecido e resposta RPC desconhecida", () => {
    expect(elegibilidadePublicacao(cliente, { autenticada: false, metodo: "password" }))
      .toEqual({ permitido: false, codigo: "email_nao_confirmado" });
    expect(elegibilidadePublicacao(cliente, { autenticada: true, metodo: "indisponivel" }))
      .toEqual({ permitido: false, codigo: "email_nao_confirmado" });
    expect(codigoElegibilidadeBanco("qualquer_coisa"))
      .toEqual({ permitido: false, codigo: "email_nao_confirmado" });
    expect(codigoElegibilidadeBanco(null)).toEqual({ permitido: true });
  });
});
