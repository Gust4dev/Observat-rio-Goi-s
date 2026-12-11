/** Resolve the sole public Supabase key used by the open site. */
export function resolveSupabaseKeys(env) {
  return {
    publicKey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || "",
  };
}

/** The site makes anonymous requests with the publishable key only. */
export function supabaseApiHeaders(apiKey) {
  return { apikey: apiKey };
}
