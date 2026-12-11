import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FatorAdmin, type EstadoSessaoAdmin } from "./FatorAdmin";

function tela(estado: EstadoSessaoAdmin) {
  return renderToStaticMarkup(createElement(FatorAdmin, { sessao: estado, aoConfirmar: async () => {} }));
}

describe("segundo fator administrativo", () => {
  it("oferece a escolha inicial de fator", () => {
    const html = tela({ autorizado: false, fator: null });
    expect(html).toContain("Configurar autenticador");
    expect(html).toContain("Criar código persistente");
  });

  it("pede o código existente quando há um desafio sem permitir nova emissão", () => {
    const html = tela({ autorizado: false, fator: "codigo", desafio_pendente: true });
    expect(html).toContain("Confirme seu acesso novamente");
    expect(html).toContain("Confirmar código");
    expect(html).not.toContain("Criar código persistente");
  });
});
