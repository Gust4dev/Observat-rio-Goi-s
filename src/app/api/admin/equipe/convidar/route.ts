import { handleEquipe } from "@/lib/admin/handlers/equipe";

export async function POST(req: Request) { return handleEquipe(req, "convidar"); }
