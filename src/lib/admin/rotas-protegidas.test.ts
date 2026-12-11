import { describe, expect, it, vi, beforeEach } from "vitest";
import { readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const chamadas = vi.hoisted(() => [] as string[]);
const fetchSpy = vi.hoisted(() => vi.fn());
const chamadasMfa = vi.hoisted(() => [] as string[]);
const chamadasFunctions = vi.hoisted(() => [] as string[]);
const estado = vi.hoisted(() => ({ valor: "inativo" as "inativo" | "revogada" | "fator" | "desafio" | "bloqueado" | "sem-capacidade" }));
vi.mock("@/lib/supabase/server", () => ({ criarClienteSupabaseServidor: vi.fn(async () => ({
  auth: { getUser: vi.fn(async () => ({ data: { user: { id: "00000000-0000-0000-0000-000000000001" } }, error: null })), getSession: vi.fn(async () => ({ data: { session: { access_token: "token" } }, error: null })), mfa: { listFactors: vi.fn(async () => { chamadasMfa.push("listFactors"); return { data: { all: [], totp: [] }, error: null }; }), enroll: vi.fn(async () => { chamadasMfa.push("enroll"); return { data: null, error: null }; }), unenroll: vi.fn(async () => { chamadasMfa.push("unenroll"); return { error: null }; }), challenge: vi.fn(async () => { chamadasMfa.push("challenge"); return { data: null, error: null }; }), verify: vi.fn(async () => { chamadasMfa.push("verify"); return { error: null }; }) }, signOut: vi.fn(async () => { chamadasMfa.push("signOut"); return { error: null }; }) },
  functions: { invoke: vi.fn(async (nome: string) => { chamadasFunctions.push(nome); return { data: null, error: null }; }) },
  rpc: vi.fn(async (nome: string) => { chamadas.push(nome); const base = { user_id: "00000000-0000-0000-0000-000000000001", session_id: "s", papel: estado.valor === "sem-capacidade" ? "consulta_dados" : "gestor", fator: estado.valor === "fator" ? null : "totp", autorizado: estado.valor !== "fator", desafio_pendente: estado.valor === "desafio" }; if (nome === "admin_estado_sessao") return { data: (estado.valor === "inativo" || estado.valor === "revogada") ? { autorizado: false } : estado.valor === "bloqueado" ? { ...base, bloqueado_ate: "2999-01-01T00:00:00Z" } : base, error: null }; if (nome === "admin_contabilizar_requisicao") return { data: estado.valor === "bloqueado" ? { ...base, papel: "gestor", bloqueado_ate: "2999-01-01T00:00:00Z" } : base, error: null }; if (nome === "admin_ativar_codigo") return { data: "a".repeat(32), error: null }; if (nome === "admin_verificar_codigo") return { data: true, error: null }; return { data: null, error: null }; }),
})) }));

import { GET as sessao } from "@/app/api/admin/sessao/route";
import { GET as dados } from "@/app/api/admin/dados/route";
import { GET as equipe } from "@/app/api/admin/equipe/route";
import { POST as convidar } from "@/app/api/admin/equipe/convidar/route";
import { POST as cota } from "@/app/api/admin/equipe/[id]/cota/route";
import { POST as desativar } from "@/app/api/admin/equipe/[id]/desativar/route";
import { POST as papel } from "@/app/api/admin/equipe/[id]/papel/route";
import { POST as recuperar } from "@/app/api/admin/equipe/[id]/recuperar-totp/route";
import { POST as rotacionar } from "@/app/api/admin/equipe/[id]/rotacionar-codigo/route";
import { POST as fator } from "@/app/api/admin/fator/route";
import { POST as sair } from "@/app/api/admin/sair/route";
import { GET as fila } from "@/app/api/admin/fila/route";
import { GET as detalhe } from "@/app/api/admin/ocorrencias/[id]/route";
import { POST as comentario } from "@/app/api/admin/ocorrencias/[id]/comentarios/route";
import { GET as contato } from "@/app/api/admin/ocorrencias/[id]/contato/route";
import { POST as remover } from "@/app/api/admin/ocorrencias/[id]/remover-falso/route";

const id = "00000000-0000-4000-8000-000000000002";
const req = (method: string, body?: unknown) => new Request("https://example.test/admin", { method, headers: { host: "example.test", origin: "https://example.test", "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
const ctx = { params: Promise.resolve({ id }) };
const rotas: Array<[string, () => Promise<Response>]> = [
  ["dados", () => dados(req("GET"))], ["equipe", () => equipe(req("GET"))], ["convidar", () => convidar(req("POST", { email: "a@example.test", chave_idempotencia: id }))], ["cota", () => cota(req("POST", { cota: 1 }), ctx)], ["desativar", () => desativar(req("POST", {}), ctx)], ["papel", () => papel(req("POST", { papel: "moderador" }), ctx)], ["recuperar-totp", () => recuperar(req("POST", {}), ctx)], ["rotacionar-codigo", () => rotacionar(req("POST", {}), ctx)], ["fila", () => fila(req("GET"))], ["detalhe", () => detalhe(req("GET"), ctx)], ["comentarios", () => comentario(req("POST", { texto: "x" }), ctx)], ["contato", () => contato(req("GET"), ctx)], ["remover-falso", () => remover(req("POST", { motivo: "x" }), ctx)],
];
const autorizacao = ["admin_estado_sessao", "admin_contabilizar_requisicao"];
const raiz = fileURLToPath(new URL("../../app/api/admin/", import.meta.url));
function descobrirRotas(diretorio: string): string[] { return readdirSync(diretorio, { withFileTypes: true }).flatMap((entrada) => { const caminho = join(diretorio, entrada.name); return entrada.isDirectory() ? descobrirRotas(caminho) : entrada.name === "route.ts" ? [relative(raiz, caminho).replaceAll("\\", "/")] : []; }); }
const excecoes = ["fator/route.ts", "sair/route.ts", "sessao/route.ts"];

describe("matriz HTTP das rotas administrativas protegidas", () => {
  beforeEach(() => { chamadas.length = 0; chamadasMfa.length = 0; fetchSpy.mockClear(); chamadasFunctions.length = 0; vi.stubGlobal("fetch", fetchSpy); });
  it("falha se surgir rota sem inventário explícito", () => { const descobertas = descobrirRotas(raiz).sort(); const caminhos: Record<string, string> = { comentarios: "ocorrencias/[id]/comentarios/route.ts", convidar: "equipe/convidar/route.ts", contato: "ocorrencias/[id]/contato/route.ts", cota: "equipe/[id]/cota/route.ts", dados: "dados/route.ts", desativar: "equipe/[id]/desativar/route.ts", detalhe: "ocorrencias/[id]/route.ts", equipe: "equipe/route.ts", fila: "fila/route.ts", papel: "equipe/[id]/papel/route.ts", "recuperar-totp": "equipe/[id]/recuperar-totp/route.ts", "remover-falso": "ocorrencias/[id]/remover-falso/route.ts", "rotacionar-codigo": "equipe/[id]/rotacionar-codigo/route.ts" }; const esperadas = [...rotas.map(([nome]) => caminhos[nome]), ...excecoes].sort(); expect(descobertas).toEqual(esperadas); });
  for (const modo of ["inativo", "revogada", "fator", "desafio", "bloqueado"] as const) it(`nega todas as ações de negócio em estado ${modo}`, async () => { estado.valor = modo; for (const [nome, invoke] of rotas) { chamadas.length = 0; chamadasMfa.length = 0; chamadasFunctions.length = 0; fetchSpy.mockClear(); const resposta = await invoke(); const esperado = (modo === "inativo" || modo === "revogada") ? [403, "administrador_inativo"] : modo === "fator" ? [428, "fator_admin_necessario"] : modo === "desafio" ? [428, "desafio_admin_pendente"] : [403, "acesso_admin_bloqueado"]; expect([resposta.status, (await resposta.clone().json()).erro.codigo], nome).toEqual(esperado); expect(chamadas.filter(nomeRpc => !autorizacao.includes(nomeRpc)), nome).toEqual([]); expect(fetchSpy).not.toHaveBeenCalled(); expect(chamadasMfa, nome).toEqual([]); expect(chamadasFunctions, nome).toEqual([]); } });
  it("mantém ativação de código como operação legítima quando o fator falta", async () => { estado.valor = "fator"; chamadas.length = 0; const resposta = await fator(req("POST", { acao: "ativar_codigo" })); expect(resposta.status).toBe(200); expect(await resposta.json()).toHaveProperty("codigo", "a".repeat(32)); expect(chamadas).toContain("admin_ativar_codigo"); });
  it("nega setup de fator bloqueado", async () => { estado.valor = "bloqueado"; const resposta = await fator(req("POST", { acao: "ativar_codigo" })); expect([resposta.status, (await resposta.json()).erro.codigo]).toEqual([403, "acesso_admin_bloqueado"]); });
  it("permite concluir desafio de código quando há desafio pendente", async () => { estado.valor = "desafio"; const resposta = await fator(req("POST", { acao: "verificar_codigo", codigo: "a".repeat(32) })); expect(resposta.status).toBe(200); expect(await resposta.json()).toEqual({ ok: true }); expect(chamadas).toContain("admin_verificar_codigo"); });
  it("consulta estado da sessão e lista fator para sessão pendente", async () => { estado.valor = "fator"; chamadas.length = 0; chamadasMfa.length = 0; const resposta = await sessao(); expect(resposta.status).toBe(200); expect((await resposta.json()).fator).toBeNull(); expect(chamadas).toContain("admin_estado_sessao"); expect(chamadas.filter(nome => !autorizacao.includes(nome))).toEqual([]); expect(chamadasMfa).toContain("listFactors"); });
  it("revoga a sessão e encerra o cliente em /sair", async () => { estado.valor = "fator"; chamadas.length = 0; chamadasMfa.length = 0; const resposta = await sair(req("POST")); expect(resposta.status).toBe(200); expect(chamadas).toContain("admin_revogar_sessao"); expect(chamadasMfa).toContain("signOut"); });
  it("nega a capacidade ausente sem executar operação", async () => { estado.valor = "sem-capacidade"; chamadas.length = 0; const resposta = await remover(req("POST", { motivo: "x" }), ctx); expect(resposta.status).toBe(403); expect(await resposta.json()).toEqual({ erro: { codigo: "permissao_insuficiente" } }); expect(chamadas.filter(nome => !autorizacao.includes(nome))).toEqual([]); });
});
