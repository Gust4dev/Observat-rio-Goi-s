import { afterEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";
import { modoAtual } from "@/lib/modo/servidor";
import { handleAdmin } from "./http";

vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));
vi.unmock("@/lib/modo/servidor");

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it("permite navegação no Preview sem configuração de senha", async () => {
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("ACESSO_STAGING_USUARIO", "");
  vi.stubEnv("ACESSO_STAGING_SENHA", "");
  expect((await proxy(new NextRequest("https://app.example/admin"))).headers.get("x-middleware-next")).toBe("1");
});

it("inclui dados gerados sem consultar cookies", async () => {
  expect((await modoAtual()).gerados).toBe(true);
});

it("nega a antiga rota de ação em lote sem fazer chamada ao banco", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.example");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  const fetchMock = vi.fn().mockResolvedValue(Response.json(null));
  vi.stubGlobal("fetch", fetchMock);
  const response = await handleAdmin(new Request("https://app.example/api/admin/ocorrencias/lote", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids: ["12345678-1234-4234-8234-123456789012"], versoes_esperadas: [1], acao: "aprovar" }),
  }), "lote");
  expect(response.status).toBe(404);
  expect(fetchMock).not.toHaveBeenCalled();
});
