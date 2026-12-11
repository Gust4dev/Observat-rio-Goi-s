import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/client", () => ({ criarClienteSupabaseNavegador: vi.fn() }));

import { ReenviarConfirmacao } from "./ReenviarConfirmacao";

it("avisa que o endereço precisa ser confirmado antes de publicar por senha", () => {
  const html = renderToStaticMarkup(createElement(ReenviarConfirmacao, { email: "pessoa@example.test" }));

  expect(html).toContain("Abra o link enviado para pessoa@example.test para confirmar sua conta.");
  expect(html).toContain("Reenviar confirmação");
});

it("não permite pedir o link enquanto falta informar o e-mail", () => {
  const html = renderToStaticMarkup(createElement(ReenviarConfirmacao, { email: "" }));

  expect(html).toContain("Informe acima o e-mail da conta para pedir um novo link.");
  expect(html).toContain("disabled=\"\"");
});
