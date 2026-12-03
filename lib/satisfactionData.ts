// lib/satisfactionData.ts
// Leituras do Supabase para os KPIs de pesquisa/WhatsApp (PRJ-2026-108).
// Mesma regra de egress de lib/tickets.ts: só as colunas usadas, paginado, e
// contagem por head quando só o número interessa.

import { supabase } from "@/lib/supabaseClient";
import { DateWindow, fetchAllPages, windowBoundsIso } from "@/lib/tickets";
import {
    SURVEY_CUTOFF_ISO,
    WHATSAPP_REQUEST_TYPE,
    clampToCutoff,
    type GlpiUser,
    type SurveyRow,
    type TechnicianLink,
} from "@/lib/satisfaction";

export type SurveyRecord = SurveyRow & { last_updated: string | null };

const SURVEY_COLUMNS = "id,name,sat_score,sat_date_begin,sat_date_answered,last_updated";
/** Tamanho do lote de ids no filtro `in` (URL do PostgREST tem limite). */
const IN_CHUNK = 200;
/** Requisição pendurada não pode travar o poll para sempre (o lock de "em andamento" nunca soltaria). */
const TIMEOUT_MS = 15_000;
const timeout = () => AbortSignal.timeout(TIMEOUT_MS);

/**
 * Pesquisas ENVIADAS na janela (sat_date_begin), recortadas no corte.
 * Com `since`, só as linhas alteradas depois do cursor — pega a resposta de um
 * chamado antigo, que o delta de tickets (janela por date_creation) não vê.
 */
export async function fetchSurveys(w: DateWindow, since?: string | null): Promise<SurveyRecord[]> {
    const bounds = windowBoundsIso(w);
    const clamped = bounds && clampToCutoff(bounds);
    if (!clamped) return [];
    return fetchAllPages<SurveyRecord>(() => {
        let q = supabase
            .from("dashboard_tickets")
            .select(SURVEY_COLUMNS)
            .gte("sat_date_begin", clamped.startIso)
            .lte("sat_date_begin", clamped.endIso);
        if (since) q = q.gt("last_updated", since);
        return q.order("id", { ascending: true }).abortSignal(timeout());
    });
}

/** Total e WhatsApp abertos na janela (a partir do corte) — só contagens, nenhuma linha trafega. */
export async function fetchWhatsappCounts(w: DateWindow): Promise<{ total: number; whatsapp: number } | null> {
    const bounds = windowBoundsIso(w);
    const clamped = bounds && clampToCutoff(bounds);
    if (!clamped) return null;
    const base = () =>
        supabase
            .from("dashboard_tickets")
            .select("id", { count: "exact", head: true })
            .gte("date_creation", clamped.startIso)
            .lte("date_creation", clamped.endIso)
            .abortSignal(timeout());
    const [all, wa] = await Promise.all([base(), base().eq("request_type_id", WHATSAPP_REQUEST_TYPE)]);
    if (all.error) throw all.error;
    if (wa.error) throw wa.error;
    return { total: all.count ?? 0, whatsapp: wa.count ?? 0 };
}

async function inChunks<R>(ids: number[], read: (chunk: number[]) => Promise<R[]>): Promise<R[]> {
    const out: R[] = [];
    for (let i = 0; i < ids.length; i += IN_CHUNK) out.push(...(await read(ids.slice(i, i + IN_CHUNK))));
    return out;
}

/** Técnicos atribuídos aos chamados e os nomes deles. */
export async function fetchTechnicians(ticketIds: number[]): Promise<{ links: TechnicianLink[]; users: GlpiUser[] }> {
    const ids = [...new Set(ticketIds)].sort((a, b) => a - b);
    if (!ids.length) return { links: [], users: [] };
    // Paginado: 200 chamados podem ter mais de 1.000 vínculos e o PostgREST corta calado.
    const links = await inChunks<TechnicianLink>(ids, (chunk) =>
        fetchAllPages<TechnicianLink>(() =>
            supabase
                .from("sync_ticket_technicians")
                .select("ticket_id,technician_id")
                .in("ticket_id", chunk)
                .order("ticket_id", { ascending: true })
                .order("technician_id", { ascending: true })
                .abortSignal(timeout()),
        ),
    );
    const techIds = [...new Set(links.map((l) => Number(l.technician_id)))];
    const users = await inChunks<GlpiUser>(techIds, async (chunk) => {
        const { data, error } = await supabase
            .from("sync_glpi_users")
            .select("id,name,firstname,realname")
            .in("id", chunk)
            .abortSignal(timeout());
        if (error) throw error;
        return (data ?? []) as GlpiUser[];
    });
    return { links, users };
}

export { SURVEY_CUTOFF_ISO };
