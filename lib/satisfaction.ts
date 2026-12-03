// lib/satisfaction.ts
// Cálculos puros dos KPIs de pesquisa de satisfação e de canal WhatsApp (PRJ-2026-108).
//
// Regras:
//   - Data de corte 01/12/2026 (00:00 em Fortaleza = 03:00 UTC). Antes disso a
//     pesquisa só nascia em ~29% dos chamados (fechamento automático desligado),
//     então nada anterior entra em média nem aparece: o painel mostra
//     "Sem dados no período".
//   - KPIs da pesquisa são ancorados no ENVIO (sat_date_begin), não na abertura do
//     chamado: a pesquisa de um chamado antigo fechado hoje conta no período de hoje.
//   - % WhatsApp é ancorado na abertura (date_creation), como o resto do painel.

export const SURVEY_CUTOFF_ISO = "2026-12-01T03:00:00.000Z";
/** glpi_requesttypes.id da origem "WhatsApp". */
export const WHATSAPP_REQUEST_TYPE = 8;
/** Notas até este valor entram na lista de "notas baixas". */
export const LOW_SCORE_MAX = 3;

export type IsoWindow = { startIso: string; endIso: string };

export type SurveyRow = {
    id: number;
    /** Título do chamado (só para a lista de notas baixas). */
    name?: string | null;
    sat_score: number | null;
    sat_date_begin: string | null;
    sat_date_answered: string | null;
};

export type SurveyStats = {
    sent: number;
    answered: number;
    /** 0–100, ou null se nenhuma pesquisa foi enviada. */
    responseRate: number | null;
    /** Média das respondidas, ou null se nenhuma foi respondida. */
    avg: number | null;
    /** Quantidade de notas 1..5 (índice 0 = nota 1). */
    distribution: [number, number, number, number, number];
    /** Respondidas com nota ≤ LOW_SCORE_MAX, piores primeiro. */
    low: SurveyRow[];
};

export type TechnicianLink = { ticket_id: number; technician_id: number };
export type GlpiUser = { id: number; name: string | null; firstname: string | null; realname: string | null };
export type TechnicianScore = { id: number; name: string; avg: number; answered: number };

const ms = (iso: string | null | undefined) => (iso ? Date.parse(iso) : NaN);
const CUTOFF_MS = Date.parse(SURVEY_CUTOFF_ISO);
const afterCutoff = (iso: string | null | undefined) => ms(iso) >= CUTOFF_MS;
const round1 = (n: number) => Math.round(n * 10) / 10;
const isAnswered = (r: SurveyRow) => r.sat_score !== null && r.sat_score !== undefined;

/** Recorta a janela no corte. null = a janela inteira é anterior ao corte. */
export function clampToCutoff(w: IsoWindow): IsoWindow | null {
    if (ms(w.endIso) < CUTOFF_MS) return null;
    return ms(w.startIso) < CUTOFF_MS ? { startIso: SURVEY_CUTOFF_ISO, endIso: w.endIso } : w;
}

export function surveyStats(rows: SurveyRow[]): SurveyStats {
    const valid = rows.filter((r) => afterCutoff(r.sat_date_begin));
    const answered = valid.filter(isAnswered);
    const distribution: SurveyStats["distribution"] = [0, 0, 0, 0, 0];
    let sum = 0;
    for (const r of answered) {
        const s = r.sat_score as number;
        sum += s;
        if (s >= 1 && s <= 5) distribution[Math.round(s) - 1] += 1;
    }
    const low = answered
        .filter((r) => (r.sat_score as number) <= LOW_SCORE_MAX)
        .sort((a, b) => (a.sat_score as number) - (b.sat_score as number) || a.id - b.id);
    return {
        sent: valid.length,
        answered: answered.length,
        responseRate: valid.length ? round1((answered.length / valid.length) * 100) : null,
        avg: answered.length ? Math.round((sum / answered.length) * 100) / 100 : null,
        distribution,
        low,
    };
}

export function whatsappShare(
    tickets: { request_type_id?: number | null; date_creation: string }[],
): { total: number; whatsapp: number; pct: number | null } {
    const valid = tickets.filter((t) => afterCutoff(t.date_creation));
    const whatsapp = valid.filter((t) => t.request_type_id === WHATSAPP_REQUEST_TYPE).length;
    return { total: valid.length, whatsapp, pct: valid.length ? round1((whatsapp / valid.length) * 100) : null };
}

function displayName(id: number, u: GlpiUser | undefined): string {
    if (!u) return `Técnico #${id}`;
    const full = [u.firstname, u.realname].filter((x) => x && x.trim()).join(" ").trim();
    return full || u.name || `Técnico #${id}`;
}

/** Média da pesquisa por técnico atribuído. Chamado com vários técnicos conta para cada um. */
export function technicianSatisfaction(
    rows: SurveyRow[],
    links: TechnicianLink[],
    users: GlpiUser[],
): TechnicianScore[] {
    const scoreByTicket = new Map<number, number>();
    for (const r of rows) if (isAnswered(r) && afterCutoff(r.sat_date_begin)) scoreByTicket.set(r.id, r.sat_score as number);

    const seen = new Set<string>();
    const acc = new Map<number, { sum: number; n: number }>();
    for (const l of links) {
        const score = scoreByTicket.get(Number(l.ticket_id));
        if (score === undefined) continue;
        const key = `${l.ticket_id}:${l.technician_id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const tech = Number(l.technician_id);
        const a = acc.get(tech) ?? { sum: 0, n: 0 };
        a.sum += score;
        a.n += 1;
        acc.set(tech, a);
    }
    const byId = new Map(users.map((u) => [Number(u.id), u]));
    return [...acc.entries()]
        .map(([id, a]) => ({ id, name: displayName(id, byId.get(id)), avg: Math.round((a.sum / a.n) * 100) / 100, answered: a.n }))
        .sort((x, y) => y.avg - x.avg || y.answered - x.answered || x.id - y.id);
}

/** Variação em pontos percentuais (1 casa); null se faltar um dos lados. */
export function deltaPp(current: number | null, previous: number | null): number | null {
    if (current === null || previous === null) return null;
    return round1(current - previous);
}
