import { afterEach, beforeEach, expect, it, vi } from "vitest";
import sharp from "sharp";
import { POST } from "../../app/api/imagem/route";
const id = "7419b75e-86a9-4e4a-8a1a-9fb13f701a1e";
const auth = vi.hoisted(() => ({ logado: true, elegibilidade: null as string | null }));
vi.mock("@/lib/supabase/server", () => ({
  criarClienteSupabaseServidor: async () => ({
    auth: {
      getUser: async () => ({ data: { user: auth.logado ? { id: "cliente" } : null } }),
      getSession: async () => ({ data: { session: auth.logado ? { access_token: "jwt-cliente" } : null } }),
    },
    rpc: async () => ({ data: auth.elegibilidade, error: null }),
  }),
}));
let bloqueado = false;
let calls: { url: string; init?: RequestInit }[]; let retry = false;
beforeEach(() => {
  calls = []; retry = false; bloqueado = false; auth.logado = true; auth.elegibilidade = null;
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.example"); vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  vi.stubGlobal("fetch", async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input); calls.push({ url, init });
    if (url.endsWith("/rpc/consultar_slot_imagem")) return bloqueado ? Response.json({ code: "P0002" }, { status: 404 }) : Response.json(retry ? [{ out_id: id }] : []);
    if (url.includes("/storage/v1/object/")) return new Response(null, { status: 200 });
    if (url.endsWith("/rpc/registrar_imagem")) return Response.json(id);
    throw new Error(`Unexpected request ${url}`);
  });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
async function upload(origin = "https://app.test") {
  const bytes = await sharp({ create: { width: 4, height: 4, channels: 3, background: "red" } }).jpeg().toBuffer();
  const form = new FormData(); form.set("id", id); form.set("ordem", "1"); form.set("contexto", "Buraco na calçada"); form.set("foto", new File([new Uint8Array(bytes)], "foto.jpg", { type: "image/jpeg" }));
  return POST(new Request("https://app.test/api/imagem", { method: "POST", headers: { origin }, body: form }));
}
it("envia a foto privada com o token do titular", async () => {
  expect((await upload()).status).toBe(201);
  expect(calls.every(call => new Headers(call.init?.headers).get("Authorization") === "Bearer jwt-cliente")).toBe(true);
  expect(calls.some(call => call.url.includes(`/imagens-quarentena/${id}/1/`))).toBe(true);
  const reserva = calls.find(call => call.url.endsWith("/rpc/consultar_slot_imagem"));
  expect(JSON.parse(String(reserva?.init?.body)).p_caminho).toMatch(new RegExp(`^${id}/1/[a-f0-9]{64}\\.jpg$`));
  const registration = calls.find(call => call.url.endsWith("/rpc/registrar_imagem"));
  expect(JSON.parse(String(registration?.init?.body))).toMatchObject({ p_ocorrencia_id: id, p_ordem: 1 });
  expect(calls.some(call => call.url.endsWith("consumir_limite") || call.url.endsWith("acompanhar_por_token"))).toBe(false);
});
it("mantém retry idempotente do mesmo slot sem reenviar o objeto", async () => {
  retry = true;
  expect((await upload()).status).toBe(201);
  expect(calls.some(call => call.url.includes("/storage/v1/object/"))).toBe(false);
  expect(calls.some(call => call.url.endsWith("/rpc/registrar_imagem"))).toBe(false);
});
it("exige login e elegibilidade antes de acessar Storage", async () => {
  auth.logado = false;
  expect((await upload()).status).toBe(401);
  auth.logado = true;
  auth.elegibilidade = "telefone_obrigatorio";
  expect((await upload()).status).toBe(403);
  expect(calls).toEqual([]);
});
it("trata relato alheio e ausente como 404 sem gravar objeto", async () => {
  bloqueado = true;
  expect((await upload()).status).toBe(404);
  expect(calls).toHaveLength(1);
});
it("rejeita POST de outra origem antes de acessar o banco", async () => {
  expect((await upload("https://outro.test")).status).toBe(403);
  expect(calls).toEqual([]);
});
