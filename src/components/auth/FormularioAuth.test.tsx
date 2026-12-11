import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ parametros: "", push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
  useSearchParams: () => new URLSearchParams(mocks.parametros),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: unknown; [key: string]: unknown }) =>
    createElement("a", { href, ...props }, children as never),
}));
vi.mock("@/lib/supabase/client", () => ({ criarClienteSupabaseNavegador: vi.fn() }));

import { FormularioAuth } from "./FormularioAuth";

afterEach(() => { mocks.parametros = ""; mocks.push.mockReset(); });

describe("formulário de entrada após confirmar cadastro", () => {
  it("explica que a pessoa deve entrar por senha e preserva o destino", () => {
    mocks.parametros = "email_confirmado=1&next=%2Fregistrar%3Fmunicipio%3Dgoiania";
    const html = renderToStaticMarkup(createElement(FormularioAuth, { modo: "entrar" }));

    expect(html).toContain("E-mail confirmado. Entre com sua senha para continuar.");
    expect(html).toContain("id=\"senha\"");
    expect(html).not.toContain("Peça um novo e-mail");
  });
});
