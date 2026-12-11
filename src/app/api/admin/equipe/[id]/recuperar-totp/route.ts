import { handleEquipe } from "@/lib/admin/handlers/equipe";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  return handleEquipe(req, "recuperar-totp", (await context.params).id);
}
