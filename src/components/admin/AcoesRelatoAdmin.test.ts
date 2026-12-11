import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AcoesRelatoAdmin } from "./AcoesRelatoAdmin";

const operacoes = { comentar: async () => {}, remover: async () => {}, consultarContato: async () => {} };

function tela(papel: string, moderacao = "publicado") {
  return renderToStaticMarkup(createElement(AcoesRelatoAdmin, { papel, moderacao, ocupado: false, ...operacoes }));
}

describe("ações administrativas no relato", () => {
  it("identifica os métodos vinculados à conta consultada", () => {
    const html = renderToStaticMarkup(createElement(AcoesRelatoAdmin, {
      papel: "moderador",
      moderacao: "publicado",
      ocupado: false,
      ...operacoes,
      metodosConta: ["email", "google"],
    } as Parameters<typeof AcoesRelatoAdmin>[0]));
    expect(html).toContain("Métodos vinculados à conta: E-mail e senha, Google");
  });

  it("mantém consulta de dados em modo agregado e sem mutações", () => {
    expect(tela("consulta_dados")).not.toContain("Consultar contato privado");
    expect(tela("consulta_dados")).not.toContain("Publicar comentário");
    expect(tela("consulta_dados")).not.toContain("Marcar como falso");
  });

  it("oferece as ações aprovadas ao moderador de um relato publicado", () => {
    expect(tela("moderador")).toContain("Publicar comentário");
    expect(tela("moderador")).toContain("Marcar como falso e remover");
    expect(tela("moderador")).not.toContain("Mesclar");
    expect(tela("moderador")).not.toContain("Aprovar foto");
  });

  it("oculta mutações em relatos removidos e ações de papéis inválidos", () => {
    expect(tela("moderador", "removido")).not.toContain("Publicar comentário");
    expect(tela("moderador", "removido")).not.toContain("Marcar como falso");
    expect(tela("superadmin")).not.toContain("Consultar contato privado");
  });
});
