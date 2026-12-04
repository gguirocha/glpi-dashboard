// POST /api/projetos — abre um projeto (PRJ-2026-092 / E2).
// Corpo: { "project": { "title": "...", ...campos opcionais }, "event"?: { "kind", "summary" } }
// Sem evento informado, o banco registra "aberto" na linha do tempo. Autor = dono da chave.
import { NextRequest } from "next/server";
import { requireApiKey } from "@/lib/requireApiKey";
import { parseCreate } from "@/lib/projects/validate";
import { erro, erroDoBanco, gravarProjeto, lerCorpo, responder } from "@/lib/projects/apiRoute";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// GET /api/projetos?titulo=<trecho> — busca por título (PRJ-2026-106, mudança nº 2).
// Existe para ninguém precisar consultar card por card (id 1, 2, 3...): a rede da empresa sai por um IP só,
// e uma varredura assim estoura o limite por IP e tira o Dash do ar para todos.
const COLUNAS_BUSCA = "id, code, title, owner, phase";
const LIMITE_BUSCA = 20;

export async function GET(req: NextRequest) {
    const check = await requireApiKey(req);
    if (!check.ok) return check.response;

    const params = req.nextUrl.searchParams;
    for (const k of params.keys()) if (k !== "titulo") return erro("Parâmetro desconhecido: use só ?titulo=", 400);
    if (params.getAll("titulo").length > 1) return erro("Informe ?titulo= uma vez só", 400);
    const titulo = (params.get("titulo") ?? "").trim();
    if (titulo.length < 2 || titulo.length > 80) return erro("Informe ?titulo= com 2 a 80 caracteres", 400);
    // "*" é curinga no PostgREST (vira %): "**" listaria tudo. Caractere de controle faria o banco falhar (500).
    if (/[*\u0000-\u001f\u007f]/.test(titulo)) return erro("O ?titulo= não aceita * nem caracteres de controle", 400);

    const padrao = `%${titulo.replace(/[\\%_]/g, (c) => "\\" + c)}%`;
    const { data, error } = await check.admin
        .from("dashboard_projects")
        .select(COLUNAS_BUSCA)
        .ilike("title", padrao)
        .order("id", { ascending: false })
        .limit(LIMITE_BUSCA);
    if (error) return erroDoBanco(error, "buscar projetos");
    if (!Array.isArray(data)) {
        console.error("[api/projetos] buscar projetos: resposta sem lista e sem erro");
        return erro("Erro interno", 500);
    }
    return responder({ projects: data });
}

export async function POST(req: NextRequest) {
    const check = await requireApiKey(req);
    if (!check.ok) return check.response;

    const corpo = await lerCorpo(req);
    if (!corpo.ok) return corpo.response;
    const parsed = parseCreate(corpo.body);
    if (!parsed.ok) return erro(parsed.error, 400);

    const { data, error } = await gravarProjeto(check.admin, {
        id: null,
        project: parsed.value.project,
        event: parsed.value.event ?? null,
        author: check.author,
        keyId: check.keyId,
    });
    if (error) return erroDoBanco(error, "abrir projeto");
    return responder({ project: data }, 201);
}
