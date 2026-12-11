import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RegistrarForm, SemJavaScript } from "./RegistrarForm";
const props = { userId: "12345678-1234-4234-8234-123456789012", municipios: [{ slug: "goiania", nome: "Goiânia" }], categorias: [{ slug: "mobilidade", nome: "Mobilidade" }], fotosHabilitadas: true, publicacaoImediata: true };
describe("formulário de publicação de relato", () => {
  it("renderiza etapas acessíveis, sem captcha ou senha", () => {
    const html = renderToStaticMarkup(createElement(RegistrarForm, { ...props, municipioInicial: "goiania" }));
    expect(html).toContain("Etapa 1 de 5 · Local");
    expect(html).toContain('aria-label="Progresso: etapa 1 de 5"');
    expect(html).toContain('value="goiania" selected=""');
    expect(html).toContain('type="submit"');
    expect(html).not.toContain("challenges.cloudflare.com");
    expect(html).not.toMatch(/password|login|autenticador|token privado/i);
  });
  it("explica o que é publicado e quem pode consultar o vínculo com a conta", () => {
    const html = renderToStaticMarkup(createElement(RegistrarForm, props));
    expect(html).toContain("O título e a descrição ficam públicos ao enviar");
    expect(html).toContain("Visitantes não veem o vínculo do relato com sua conta");
    expect(html).toContain("Dados de contato só podem ser consultados por administradores autorizados");
    expect(html).not.toMatch(/registro anônimo|não coletamos nome, telefone ou contato|gestão está temporariamente aberta/i);
    expect(html).not.toContain("Registro indisponível no momento");
    expect(html).not.toContain('type="submit" disabled');
  });
  it("explica a necessidade de JavaScript", () => {
    expect(renderToStaticMarkup(createElement(SemJavaScript))).toContain("Para registrar um relato, ative o JavaScript");
  });
});
