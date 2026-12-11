import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
vi.mock("server-only", () => ({}));
import { consultar } from "./rest";
const schema = z.object({ id: z.string() }); const query = { select: ["id"] } as const;
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  vi.stubGlobal("fetch", vi.fn(async () => Response.json([{ id: "publico" }])));
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
describe("leituras públicas abertas", () => {
  it("consulta com a chave publicável sem gates de ambiente", async () => {
    vi.stubEnv("VERCEL_ENV", "production"); vi.stubEnv("SUPABASE_PRODUCTION_DATA_APPROVED", "");
    await expect(consultar("municipios", query, schema)).resolves.toEqual([{ id: "publico" }]);
    expect(fetch).toHaveBeenCalledWith("https://example.supabase.co/rest/v1/municipios?select=id", expect.objectContaining({ headers: { apikey: "sb_publishable_test", Accept: "application/json" } }));
  });
  it("inclui os registros gerados sem usar chave de serviço", async () => {
    vi.stubEnv("SUPABASE_SECRET_KEY", "");
    await consultar("v_ocorrencias_publicas", { ...query, gerados: true }, schema);
    expect(fetch).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ headers: { apikey: "sb_publishable_test", Accept: "application/json", "x-modo-gerados": "1" } }));
  });
  it("aceita somente a fixture HTTP de loopback na compilação local", async () => {
    vi.stubEnv("VERCEL_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
    await expect(consultar("municipios", query, schema)).resolves.toEqual([{ id: "publico" }]);
    vi.stubEnv("VERCEL_ENV", "production");
    await expect(consultar("municipios", query, schema)).rejects.toThrow();
    expect(fetch).toHaveBeenCalledOnce();
  });
  it.each(["http://example.supabase.co", "https://example.supabase.co.evil.test", "https://example.supabase.co/rest/v1"])("rejeita configuração inválida por estrutura: %s", async url => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", url);
    await expect(consultar("municipios", query, schema)).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
  });
});
