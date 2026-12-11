import { handleEquipe } from "@/lib/admin/handlers/equipe";

export async function GET(req: Request) { return handleEquipe(req, "listar"); }
