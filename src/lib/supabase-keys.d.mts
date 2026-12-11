export type SupabaseEnvironment = Readonly<Record<string, string | undefined>>;
export declare function resolveSupabaseKeys(env: SupabaseEnvironment): {
  publicKey: string;
};
export declare function supabaseApiHeaders(apiKey: string): Record<string, string>;
