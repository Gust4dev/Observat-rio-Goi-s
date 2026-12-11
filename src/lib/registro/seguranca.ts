import "server-only";
import { createHash } from "node:crypto";

export function hashSha256(texto: string): string {
  return createHash("sha256").update(texto, "utf8").digest("hex");
}

export function bytea(hash: string): string {
  if (!/^[a-f0-9]{64}$/.test(hash)) throw new Error("Hash inválido");
  return `\\x${hash}`;
}
