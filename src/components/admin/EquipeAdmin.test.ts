import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EquipeAdmin } from "./EquipeAdmin";

function tela(papel: string) {
  return renderToStaticMarkup(createElement(EquipeAdmin, {
    papel,
    ocupado: false,
    operar: () => Promise.reject(new Error("a renderização inicial não deve chamar a API")),
  }));
}

describe("equipe administrativa", () => {
  it("oferece convite de moderador sem gestão de papéis ao gestor", () => {
    expect(tela("gestor")).toContain("Convidar moderador");
    expect(tela("gestor")).not.toContain("Gestão de administradores");
  });

  it("não oferece convite ao moderador", () => {
    expect(tela("moderador")).not.toContain("Convidar moderador");
  });

  it("oferece a gestão de administradores ao Dev", () => {
    expect(tela("dev")).toContain("Convidar moderador");
    expect(tela("dev")).toContain("Gestão de administradores");
  });
});
