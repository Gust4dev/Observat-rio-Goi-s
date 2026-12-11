import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { acompanharSchema, excluirSchema, registroSchema } from "./schemas";
import { bytea, hashSha256 } from "./seguranca";
import { ErroRegistro, respostaErro } from "./erros";
import { configServidor, rpc } from "./servidor";

const id = "7419b75e-86a9-4e4a-8a1a-9fb13f701a1e";
const entrada = {
  municipio: "anapolis", categoria: "saude", titulo: "Posto sem atendimento",
  descricao: "O posto está sem atendimento desde a semana passada.", chave_idempotencia: id,
};

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("entrada pública do registro", () => {
  it("normaliza espaços e acentos sem interpretar HTML", () => {
    const r = registroSchema.parse({ ...entrada, titulo: "  Praça <script>  ", descricao: "  A praça está sem iluminação há várias semanas.  " });
    expect(r.titulo).toBe("Praça <script>");
    expect(r.descricao).toBe("A praça está sem iluminação há várias semanas.");
  });
  it.each(["nome", "whatsapp", "anonimo", "moderacao", "situacao", "fotos", "token_hash", "turnstile", "aceite_publicacao_imediata"])("não aceita campo extra %s", (campo) => {
    expect(registroSchema.safeParse({ ...entrada, [campo]: "extra" }).success).toBe(false);
  });
  it.each([
    { titulo: "abcd" }, { titulo: "a".repeat(121) }, { descricao: "curta" },
    { descricao: "a".repeat(4001) }, { municipio: "a,b)" }, { categoria: 3 },
    { chave_idempotencia: "não-é-uuid" },
  ])("recusa entrada inválida %j", (invalida) => {
    expect(registroSchema.safeParse({ ...entrada, ...invalida }).success).toBe(false);
  });
  it.each(["\u0000", "\u202e", "\ud800", "\ufdd0", "\uffff"])("recusa Unicode de controle ou inválido", (c) => {
    expect(registroSchema.safeParse({ ...entrada, descricao: entrada.descricao + c }).success).toBe(false);
  });
  it("aceita Unicode válido, UUID público e confirmação sem credenciais", () => {
    expect(registroSchema.safeParse({ ...entrada, titulo: "🙂".repeat(120), descricao: "Texto válido\ncom nova linha e tabulação\tpara leitura." }).success).toBe(true);
    expect(acompanharSchema.parse({ id })).toEqual({ id });
    expect(excluirSchema.parse({ id })).toEqual({ id });
    expect(acompanharSchema.safeParse({ token: "token antigo" }).success).toBe(false);
  });
  it("preserva chave idempotente ao normalizar o texto", () => {
    expect(registroSchema.parse(entrada).chave_idempotencia).toBe(id);
  });
});

describe("hashes públicos", () => {
  it("gera SHA-256 e só converte hashes hexadecimais em bytea", () => {
    expect(hashSha256("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(bytea("a".repeat(64))).toBe("\\x" + "a".repeat(64));
    expect(() => bytea("abc")).toThrow();
  });
});

describe("erros públicos", () => {
  it("não ecoa erro desconhecido nem sua causa", async () => {
    const r = respostaErro(new Error("segredo-privado texto"));
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ erro: { codigo: "indisponivel", mensagem: "Não foi possível concluir agora. Tente novamente mais tarde." } });
  });
  it("expõe ausência do registro sem referência a token ou autenticação", async () => {
    const r = respostaErro(new ErroRegistro("nao_encontrado"));
    expect(r.status).toBe(404);
    expect(await r.json()).toEqual({ erro: { codigo: "nao_encontrado", mensagem: "Relato não encontrado." } });
  });
});

function ambiente() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://exemplo.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_fictitious");
}

describe("cliente público do Supabase", () => {
  it("exige somente URL e chave publicável", () => {
    ambiente();
    expect(configServidor()).toEqual({ base: "https://exemplo.supabase.co", chave: "sb_publishable_fictitious" });
    for (const nome of ["SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY", "TURNSTILE_SECRET", "HMAC_SEGREDO", "CRON_SECRET"]) vi.stubEnv(nome, "");
    expect(configServidor()).toEqual({ base: "https://exemplo.supabase.co", chave: "sb_publishable_fictitious" });
  });
  it("falha sem URL ou chave e rejeita URL malformada", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    expect(() => configServidor()).toThrow(ErroRegistro);
    ambiente(); vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "file:///secret");
    expect(() => configServidor()).toThrow(ErroRegistro);
  });
  it("envia RPC com chave pública e rejeita funções fora da allowlist", async () => {
    ambiente();
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      expect(url).toBe("https://exemplo.supabase.co/rest/v1/rpc/registrar_confirmacao");
      expect(init.method).toBe("POST");
      expect(init.cache).toBe("no-store");
      expect(JSON.parse(String(init.body))).toEqual({ p_ocorrencia_id: id });
      expect(new Headers(init.headers).get("apikey")).toBe("sb_publishable_fictitious");
      expect(new Headers(init.headers).has("authorization")).toBe(false);
      return Response.json(true);
    });
    expect(await rpc("registrar_confirmacao", { p_ocorrencia_id: id }, z.boolean())).toBe(true);
    await expect(rpc("consumir_limite" as never, {}, z.boolean())).rejects.toMatchObject({ codigo: "indisponivel" });
  });
  it("não inclui corpo do banco em erros e preserva SQLSTATE conhecido", async () => {
    ambiente();
    vi.stubGlobal("fetch", async () => Response.json({ code: "22023", message: "conteúdo privado" }, { status: 400 }));
    await expect(rpc("registrar_ocorrencia", {}, z.unknown())).rejects.toMatchObject({ codigo: "conflito", sqlstate: "22023" });
    try { await rpc("registrar_ocorrencia", {}, z.unknown()); } catch (e) { expect(String(e)).not.toContain("privado"); }
  });
});
