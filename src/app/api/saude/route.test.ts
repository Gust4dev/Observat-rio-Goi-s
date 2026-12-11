import { afterEach, beforeEach, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const request = () => new Request("https://app.test/api/saude");

it("informa configuração ausente sem consultar rede", async () => {
  const fetch = vi.fn(() => { throw new Error("não deve consultar rede"); });
  vi.stubGlobal("fetch", fetch);
  const { GET } = await import("./route");
  const response = await GET(request());
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ aplicacao: "ok", banco: "nao_configurado" });
  expect(fetch).not.toHaveBeenCalled();
});

it("consulta o banco com apenas a chave publicável e sem gate de projeto", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://public.supabase.co/");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  let target = "";
  let sent: RequestInit | undefined;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    target = url;
    sent = init;
    return new Response(null, { status: 200 });
  });
  const { GET } = await import("./route");
  const response = await GET(request());
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ aplicacao: "ok", banco: "ok" });
  expect(target).toBe("https://public.supabase.co/rest/v1/municipios?select=slug&limit=1");
  expect(sent).toMatchObject({ method: "HEAD", cache: "no-store", redirect: "error", headers: { apikey: "sb_publishable_test" } });
  expect(new Headers(sent?.headers).has("authorization")).toBe(false);
});

it.each(["rede", "http", "origem inválida"])("retorna falha genérica quando banco falha por %s", async (tipo) => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", tipo === "origem inválida" ? "https://supabase.com" : "https://public.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  vi.stubGlobal("fetch", async () => {
    if (tipo === "rede") throw new Error("senha=secret pessoa@example.test");
    return Response.json({ detalhe: "secret" }, { status: 500 });
  });
  const { GET } = await import("./route");
  const response = await GET(request());
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ aplicacao: "ok", banco: "indisponivel" });
});
