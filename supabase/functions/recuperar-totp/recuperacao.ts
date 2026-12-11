const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const bearerJwt = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i;
const limiteCorpo = 1024;
type Erro = { code?: string } | null;
type Resultado = { data: unknown; error: Erro };

function idValido(id: unknown): id is string {
  return typeof id === "string" && uuid.test(id);
}

function json(body: unknown, status: number) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

async function lerSolicitacao(request: Request): Promise<string | 400 | 413> {
  const tamanho = request.headers.get("content-length");
  if (tamanho !== null && Number(tamanho) > limiteCorpo) return 413;
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return 400;
  const reader = request.body?.getReader();
  if (!reader) return 400;
  const buffer = new Uint8Array(limiteCorpo);
  let total = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (total + value.byteLength > limiteCorpo) {
        void reader.cancel().catch(() => {});
        return 413;
      }
      buffer.set(value, total);
      total += value.byteLength;
    }

    const texto = new TextDecoder("utf-8", { fatal: true }).decode(buffer.subarray(0, total));
    const body: unknown = JSON.parse(texto);
    if (body && typeof body === "object" && "usuario_id" in body &&
        Object.keys(body).length === 1 && idValido(body.usuario_id)) return body.usuario_id;
    return 400;
  } catch {
    return 400;
  } finally {
    reader.releaseLock();
  }
}

export async function atenderRecuperacaoTotp(
  request: Request,
  executar: (token: string, usuario: string) => Promise<number>,
) {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const token = request.headers.get("authorization")?.match(bearerJwt)?.[1];
  if (!token) return json({ error: "unauthorized" }, 401);
  const usuario = await lerSolicitacao(request);
  if (typeof usuario === "number") return json({ error: "invalid_request" }, usuario);

  const status = await executar(token, usuario).catch(() => 503);
  if (status === 200) return json({ ok: true }, 200);
  if (status === 401) return json({ error: "unauthorized" }, 401);
  if (status === 403) return json({ error: "forbidden" }, 403);
  return json({ error: "recovery_unavailable" }, status);
}

export async function recuperarTotp(usuario: string, deps: {
  iniciar: (usuario: string) => PromiseLike<Resultado>;
  excluir: (usuario: string, fator: string) => PromiseLike<{ error: Erro }>;
  finalizar: (usuario: string, fator: string) => PromiseLike<Resultado>;
}): Promise<200 | 403 | 404 | 503> {
  const inicio = await deps.iniciar(usuario);
  if (inicio.error?.code === "42501") return 403;
  if (inicio.error?.code === "P0002") return 404;
  if (inicio.error || !idValido(inicio.data)) return 503;

  const fator = inicio.data;
  const exclusao = await deps.excluir(usuario, fator);
  if (exclusao.error && exclusao.error.code !== "mfa_factor_not_found") return 503;

  const fim = await deps.finalizar(usuario, fator);
  return fim.error || fim.data !== true ? 503 : 200;
}
