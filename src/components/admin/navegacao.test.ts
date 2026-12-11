import { describe, expect, it } from "vitest";
import { navegacaoAdmin } from "./navegacao";

describe("navegação administrativa baseada no catálogo canônico", () => {
  it.each([
    ["consulta_dados", { relatos: false, dadosBrutos: true, contatos: false, equipe: false }],
    ["moderador", { relatos: true, dadosBrutos: false, contatos: true, equipe: false }],
    ["gestor", { relatos: true, dadosBrutos: false, contatos: true, equipe: true }],
    ["dev", { relatos: true, dadosBrutos: true, contatos: true, equipe: true }],
    ["papel_desconhecido", { relatos: false, dadosBrutos: false, contatos: false, equipe: false }],
  ] as const)("deriva os painéis para %s", (papel, esperado) => {
    expect(navegacaoAdmin(papel)).toEqual(esperado);
  });
});
