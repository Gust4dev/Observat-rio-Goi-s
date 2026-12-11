import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { AcoesRelatoAdmin } from "./AcoesRelatoAdmin";

it.each([
  ["consulta_dados", false],
  ["moderador", true],
  ["gestor", true],
  ["dev", true],
] as const)("controla a consulta de contatos para %s", (papel, permitido) => {
  const html = renderToStaticMarkup(<AcoesRelatoAdmin
    papel={papel}
    moderacao="publicado"
    ocupado={false}
    comentar={async () => {}}
    remover={async () => {}}
    consultarContato={async () => {}}
  />);
  expect(html.includes("Consultar contato privado")).toBe(permitido);
});

it.each([
  ["consulta_dados", false],
  ["moderador", true],
  ["gestor", true],
  ["dev", true],
] as const)("controla comentário e remoção por capacidade canônica para %s", (papel, permitido) => {
  const html = renderToStaticMarkup(<AcoesRelatoAdmin
    papel={papel}
    moderacao="publicado"
    ocupado={false}
    comentar={async () => {}}
    remover={async () => {}}
    consultarContato={async () => {}}
  />);
  expect(html.includes("Publicar comentário")).toBe(permitido);
  expect(html.includes("Marcar como falso e remover")).toBe(permitido);
});
