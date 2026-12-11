export class AdminApiError extends Error {
  constructor(readonly status: number, message: string, readonly codigo?: string) { super(message); }
}

export function mensagemErroAdmin(status: number): string {
  if (status === 401) return "Sua sessão expirou ou foi encerrada. Entre novamente.";
  if (status === 403) return "Sua sessão não está autorizada a realizar esta operação.";
  if (status === 428) return "Confirme seu fator administrativo novamente para continuar.";
  if (status === 429) return "Confirme seu fator administrativo ou aguarde antes de tentar novamente.";
  if (status === 409) return "O item mudou desde que foi carregado. Recarregue o estado, confira a decisão atual e confirme novamente.";
  if (status === 503 || status >= 500) return "O serviço administrativo está indisponível. Tente novamente mais tarde.";
  if (status === 404) return "O item não foi encontrado ou já foi removido.";
  return "Não foi possível concluir a operação. Confira os dados e tente novamente.";
}

export async function adminRequest<T = unknown>(path: string, body?: unknown): Promise<T> {
  if (!path.startsWith("/api/admin/")) throw new Error("Rota administrativa inválida.");
  const response = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    credentials: "same-origin",
    cache: "no-store",
    headers: body === undefined ? undefined : { "Content-Type": "application/json", "X-Observatorio-CSRF": "1" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const codigo = typeof data?.erro?.codigo === "string" ? data.erro.codigo : undefined;
    throw new AdminApiError(response.status, mensagemErroAdmin(response.status), codigo);
  }
  return data as T;
}
