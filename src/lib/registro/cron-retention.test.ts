import { expect, it } from "vitest";
import { limparImagens } from "./limpeza-imagens.mjs";
it("limpeza repetida é idempotente depois de apagar os órfãos", async () => {
  const caminhoPrivado = `7419b75e-86a9-4e4a-8a1a-9fb13f701a1e/1/${"b".repeat(64)}.jpg`;
  const caminhoPublico = "11111111-1111-4111-8111-111111111111.jpg";
  const objetos = new Map([
    ["imagens-quarentena", new Set([caminhoPrivado])],
    ["imagens-publicas", new Set([caminhoPublico])],
  ]);
  const criado = "2026-10-01T00:00:00Z";
  const transportar = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    if (url.pathname.includes("/object/list/")) {
      const bucket = url.pathname.endsWith("imagens-quarentena") ? "imagens-quarentena" : "imagens-publicas";
      const prefix = JSON.parse(String(init?.body)).prefix as string;
      const paths = [...objetos.get(bucket)!].filter(path => path.startsWith(prefix));
      const rows = paths.map(path => ({
        name: path.slice(prefix ? prefix.length + 1 : 0),
        id: path.endsWith(".jpg") ? "object-id" : null,
        created_at: criado,
      }));
      return Response.json(rows);
    }
    if (url.pathname === "/rest/v1/imagens") return Response.json([]);
    if (init?.method === "DELETE") {
      const bucket = url.pathname.endsWith("imagens-quarentena") ? "imagens-quarentena" : "imagens-publicas";
      const [path] = JSON.parse(String(init.body)).prefixes as string[];
      objetos.get(bucket)!.delete(path);
      return Response.json([]);
    }
    throw new Error(`Unexpected request ${url.pathname}`);
  };

  const base = "https://hvekgzxuciyewtybwads.supabase.co";
  const key = "sb_secret_test";
  const now = Date.parse("2026-10-31T00:00:00Z");
  const primeira = await limparImagens({ base, key, apply: true, now, fetch: transportar });
  const segunda = await limparImagens({ base, key, apply: true, now, fetch: transportar });

  expect(primeira).toMatchObject({ candidates: 2, removed: 2, dryRun: false });
  expect(segunda).toMatchObject({ candidates: 0, removed: 0, dryRun: false });
});
