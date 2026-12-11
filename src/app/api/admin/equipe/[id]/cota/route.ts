import { handleEquipe } from "@/lib/admin/handlers/equipe";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  return handleEquipe(req, "cota", (await context.params).id);
}
