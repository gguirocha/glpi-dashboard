import { describe, expect, it } from "vitest";
import {
    SURVEY_CUTOFF_ISO,
    WHATSAPP_REQUEST_TYPE,
    clampToCutoff,
    surveyStats,
    whatsappShare,
    technicianSatisfaction,
    deltaPp,
    type SurveyRow,
} from "@/lib/satisfaction";

const S = (id: number, score: number | null, begin = "2026-12-02T12:00:00.000Z"): SurveyRow => ({
    id,
    sat_score: score,
    sat_date_begin: begin,
    sat_date_answered: score === null ? null : "2026-12-02T13:00:00.000Z",
});

describe("clampToCutoff", () => {
    it("janela toda antes do corte → null (sem dados no período)", () => {
        expect(clampToCutoff({ startIso: "2026-11-01T03:00:00.000Z", endIso: "2026-12-01T02:59:59.999Z" })).toBeNull();
    });
    it("janela que cruza o corte começa no corte", () => {
        expect(clampToCutoff({ startIso: "2026-11-15T03:00:00.000Z", endIso: "2026-12-10T02:59:59.999Z" })).toEqual({
            startIso: SURVEY_CUTOFF_ISO,
            endIso: "2026-12-10T02:59:59.999Z",
        });
    });
    it("janela depois do corte fica igual", () => {
        const w = { startIso: "2026-12-05T03:00:00.000Z", endIso: "2026-12-06T02:59:59.999Z" };
        expect(clampToCutoff(w)).toEqual(w);
    });
    it("corte é 01/12/2026 00:00 em Fortaleza (03:00 UTC)", () => {
        expect(Date.parse(SURVEY_CUTOFF_ISO)).toBe(new Date("2026-12-01T00:00:00-03:00").getTime());
    });
    it("endIso exatamente no corte ainda entra (janela de um instante)", () => {
        expect(clampToCutoff({ startIso: "2026-11-01T03:00:00.000Z", endIso: SURVEY_CUTOFF_ISO })).toEqual({
            startIso: SURVEY_CUTOFF_ISO,
            endIso: SURVEY_CUTOFF_ISO,
        });
    });
    it("endIso 1 ms antes do corte → null", () => {
        expect(clampToCutoff({ startIso: "2026-11-01T03:00:00.000Z", endIso: "2026-12-01T02:59:59.999Z" })).toBeNull();
    });
    it("startIso exatamente no corte fica igual (sem recorte)", () => {
        const w = { startIso: SURVEY_CUTOFF_ISO, endIso: "2026-12-10T02:59:59.999Z" };
        expect(clampToCutoff(w)).toEqual(w);
    });
});

describe("surveyStats", () => {
    it("sem pesquisas → tudo nulo, nada inventado", () => {
        expect(surveyStats([])).toEqual({
            sent: 0, answered: 0, responseRate: null, avg: null, distribution: [0, 0, 0, 0, 0], low: [],
        });
    });
    it("taxa = respondidas / enviadas; média só das respondidas", () => {
        const r = surveyStats([S(1, 5), S(2, 4), S(3, null), S(4, null)]);
        expect(r.sent).toBe(4);
        expect(r.answered).toBe(2);
        expect(r.responseRate).toBe(50);
        expect(r.avg).toBe(4.5);
        expect(r.distribution).toEqual([0, 0, 0, 1, 1]);
    });
    it("notas ≤ 3 vão para a lista de baixas, piores primeiro", () => {
        const r = surveyStats([S(1, 3), S(2, 1), S(3, 5), S(4, 2)]);
        expect(r.low.map((x) => x.id)).toEqual([2, 4, 1]);
    });
    it("nota 0 do GLPI conta como resposta mas fora da distribuição 1–5", () => {
        const r = surveyStats([S(1, 0), S(2, 5)]);
        expect(r.answered).toBe(2);
        expect(r.avg).toBe(2.5);
        expect(r.distribution).toEqual([0, 0, 0, 0, 1]);
        expect(r.low.map((x) => x.id)).toEqual([1]);
    });
    it("sat_date_begin exatamente no corte conta; 1 ms antes não", () => {
        const r = surveyStats([S(1, 4, SURVEY_CUTOFF_ISO), S(2, 1, "2026-12-01T02:59:59.999Z")]);
        expect(r.sent).toBe(1);
        expect(r.avg).toBe(4);
    });
    it("sat_date_begin nulo ou inválido não conta", () => {
        const r = surveyStats([{ ...S(1, 5), sat_date_begin: null }, { ...S(2, 5), sat_date_begin: "lixo" }]);
        expect(r.sent).toBe(0);
    });
    it("ignora pesquisa enviada antes do corte (defesa extra além do filtro do fetch)", () => {
        const r = surveyStats([S(1, 1, "2026-11-30T12:00:00.000Z"), S(2, 5)]);
        expect(r.sent).toBe(1);
        expect(r.avg).toBe(5);
    });
});

describe("whatsappShare", () => {
    const T = (id: number, type: number | null, created = "2026-12-02T12:00:00.000Z") => ({
        id, request_type_id: type, date_creation: created,
    });
    it("% dos chamados abertos pelo WhatsApp (origem 8)", () => {
        expect(WHATSAPP_REQUEST_TYPE).toBe(8);
        expect(whatsappShare([T(1, 8), T(2, 1), T(3, 8), T(4, 2)])).toEqual({ total: 4, whatsapp: 2, pct: 50 });
    });
    it("chamado criado antes do corte não entra", () => {
        expect(whatsappShare([T(1, 8, "2026-11-30T10:00:00.000Z"), T(2, 1)])).toEqual({ total: 1, whatsapp: 0, pct: 0 });
    });
    it("nada depois do corte → pct nulo", () => {
        expect(whatsappShare([T(1, 8, "2026-11-30T10:00:00.000Z")])).toEqual({ total: 0, whatsapp: 0, pct: null });
    });
    it("origem ainda não sincronizada (null) conta no total, não no WhatsApp", () => {
        expect(whatsappShare([T(1, null), T(2, 8)])).toEqual({ total: 2, whatsapp: 1, pct: 50 });
    });
});

describe("technicianSatisfaction", () => {
    const users = [
        { id: 10, name: "ana", firstname: "Ana", realname: "Silva" },
        { id: 20, name: "bruno", firstname: null, realname: null },
    ];
    it("média por técnico; chamado com 2 técnicos conta para os dois", () => {
        const rows = [S(1, 5), S(2, 3), S(3, 4), S(4, null)];
        const links = [
            { ticket_id: 1, technician_id: 10 },
            { ticket_id: 2, technician_id: 10 },
            { ticket_id: 2, technician_id: 20 },
            { ticket_id: 3, technician_id: 20 },
            { ticket_id: 4, technician_id: 20 },
        ];
        expect(technicianSatisfaction(rows, links, users)).toEqual([
            { id: 10, name: "Ana Silva", avg: 4, answered: 2 },
            { id: 20, name: "bruno", avg: 3.5, answered: 2 },
        ]);
    });
    it("técnico sem cadastro aparece como 'Técnico #id'; sem resposta não aparece", () => {
        const r = technicianSatisfaction([S(1, 4), S(2, null)], [
            { ticket_id: 1, technician_id: 99 },
            { ticket_id: 2, technician_id: 10 },
        ], users);
        expect(r).toEqual([{ id: 99, name: "Técnico #99", avg: 4, answered: 1 }]);
    });
    it("vínculo duplicado não conta a nota duas vezes", () => {
        const r = technicianSatisfaction([S(1, 5)], [
            { ticket_id: 1, technician_id: 10 },
            { ticket_id: 1, technician_id: 10 },
        ], users);
        expect(r[0].answered).toBe(1);
    });
});

describe("deltaPp", () => {
    it("diferença em pontos percentuais, 1 casa", () => {
        expect(deltaPp(12.34, 10)).toBe(2.3);
    });
    it("sem base de comparação → null", () => {
        expect(deltaPp(10, null)).toBeNull();
        expect(deltaPp(null, 10)).toBeNull();
    });
});
