export function destinoLocalAuth(valor: string | null): string {
  if (!valor?.startsWith("/") || valor.startsWith("//") || /[\\\u0000-\u0020\u007f]/.test(valor)) {
    return "/registrar";
  }
  return valor;
}

export function callbackAuth(origem: string, destino: string): string {
  const callback = new URL("/auth/callback", origem);
  callback.searchParams.set("next", destinoLocalAuth(destino));
  return callback.toString();
}

export function callbackCadastroSenha(origem: string, destino: string): string {
  const callback = new URL("/auth/confirmar-cadastro", origem);
  callback.searchParams.set("next", destinoLocalAuth(destino));
  return callback.toString();
}
