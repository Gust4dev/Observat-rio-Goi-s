import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/supabase/client", () => ({ criarClienteSupabaseNavegador: () => ({ rpc: vi.fn() }) }));

import { TelefoneCliente } from "./TelefoneCliente";

it("explica o telefone único sem SMS antes de liberar publicação por senha", () => {
  const html = renderToStaticMarkup(createElement(TelefoneCliente));

  expect(html).toContain("Para publicar com e-mail e senha, informe um telefone único.");
  expect(html).toContain("O número não será confirmado por SMS.");
  expect(html).toContain('type="tel"');
  expect(html).toContain("Salvar e continuar");
});
