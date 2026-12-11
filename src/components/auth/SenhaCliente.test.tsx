import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
import { SenhaCliente } from "./SenhaCliente";

const render = (emailConfirmadoParaSenha: string | null) => renderToStaticMarkup(createElement(SenhaCliente, {
  email: "pessoa@example.test",
  emailConfirmadoParaSenha,
}));

describe("configuração de senha da conta", () => {
  it("oferece a mesma ação de senha sem exibir o método da conta", () => {
    const semConfirmacao = render(null);
    const comConfirmacao = render("pessoa@example.test");

    for (const html of [semConfirmacao, comConfirmacao]) {
      expect(html).toContain("Acesso à conta");
      expect(html).toContain("Configure ou atualize uma senha");
      expect(html).toContain("Salvar senha");
      expect(html).not.toMatch(/Google|OAuth|provedor/i);
    }
  });
});
