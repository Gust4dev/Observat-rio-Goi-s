const baseSintetica = "https://synthetic.supabase.co";
if (process.env.NEXT_PUBLIC_SUPABASE_URL !== baseSintetica) {
  throw new Error("O mock de build só pode ser usado com NEXT_PUBLIC_SUPABASE_URL sintética.");
}

const fetchOriginal = globalThis.fetch.bind(globalThis);
globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
  if (url.origin === baseSintetica && url.pathname.startsWith("/rest/v1/")) {
    return new Response("[]", {
      status: 200,
      headers: { "content-type": "application/json; charset=utf-8" },
    });
  }
  return fetchOriginal(input, init);
};
