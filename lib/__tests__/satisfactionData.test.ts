import { beforeEach, describe, expect, it, vi } from "vitest";

type Call = { method: string; args: unknown[] };
type Result = { data?: unknown; error?: unknown; count?: number | null };

// Mock do cliente Supabase: builder encadeável que registra as chamadas e
// resolve com o próximo resultado configurado (range = página; await direto = contagem).
const state = vi.hoisted(() => ({
    froms: [] as string[],
    builders: [] as { table: string; calls: Call[] }[],
    pages: [] as Result[],
    /** resultados de consultas aguardadas direto (contagens e usuários) */
    counts: [] as Result[],
}));

vi.mock("@/lib/supabaseClient", () => {
    const makeBuilder = (table: string) => {
        const rec = { table, calls: [] as Call[] };
        state.builders.push(rec);
        const b: Record<string, unknown> = {};
        for (const m of ["select", "gte", "lte", "gt", "eq", "in", "order", "abortSignal"]) {
            b[m] = (...args: unknown[]) => {
                rec.calls.push({ method: m, args });
                return b;
            };
        }
        b.range = (...args: unknown[]) => {
            rec.calls.push({ method: "range", args });
            return Promise.resolve(state.pages.shift() ?? { data: [], error: null });
        };
        b.then = (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) =>
            Promise.resolve(state.counts.shift() ?? { count: 0, error: null }).then(res, rej);
        return b;
    };
    return {
        supabase: {
            from: (table: string) => {
                state.froms.push(table);
                return makeBuilder(table);
            },
        },
    };
});

import { fetchSurveys, fetchTechnicians, fetchWhatsappCounts } from "@/lib/satisfactionData";
import { SURVEY_CUTOFF_ISO, WHATSAPP_REQUEST_TYPE } from "@/lib/satisfaction";
import { windowBoundsIso } from "@/lib/tickets";

const callsOf = (i: number, method: string) => state.builders[i].calls.filter((c) => c.method === method);

beforeEach(() => {
    state.froms.length = 0;
    state.builders.length = 0;
    state.pages.length = 0;
    state.counts.length = 0;
});

const BEFORE = { start: "2026-11-01", end: "2026-11-30" };
const AFTER = { start: "2026-12-05", end: "2026-12-10" };
const CROSSING = { start: "2026-11-15", end: "2026-12-10" };

describe("fetchSurveys", () => {
    it("janela inteira antes do corte → [] sem consultar o Supabase", async () => {
        expect(await fetchSurveys(BEFORE)).toEqual([]);
        expect(state.froms).toEqual([]);
    });

    it("data inválida (campo apagado) → [] sem consultar", async () => {
        expect(await fetchSurveys({ start: "", end: "2026-12-10" })).toEqual([]);
        expect(state.froms).toEqual([]);
    });

    it("filtra por sat_date_begin na janela e não aplica gt sem cursor", async () => {
        state.pages.push({ data: [{ id: 1 }] });
        const b = windowBoundsIso(AFTER)!;
        expect(await fetchSurveys(AFTER)).toEqual([{ id: 1 }]);
        expect(state.froms).toEqual(["dashboard_tickets"]);
        expect(callsOf(0, "gte")[0].args).toEqual(["sat_date_begin", b.startIso]);
        expect(callsOf(0, "lte")[0].args).toEqual(["sat_date_begin", b.endIso]);
        expect(callsOf(0, "gt")).toHaveLength(0);
    });

    it("janela que cruza o corte começa no corte", async () => {
        await fetchSurveys(CROSSING);
        expect(callsOf(0, "gte")[0].args).toEqual(["sat_date_begin", SURVEY_CUTOFF_ISO]);
    });

    it("com since aplica gt em last_updated", async () => {
        await fetchSurveys(AFTER, "2026-12-06T10:00:00Z");
        expect(callsOf(0, "gt")[0].args).toEqual(["last_updated", "2026-12-06T10:00:00Z"]);
    });

    it("pagina: página cheia (1000) pede a seguinte", async () => {
        state.pages.push({ data: Array.from({ length: 1000 }, (_, i) => ({ id: i })) }, { data: [{ id: 1000 }] });
        const rows = await fetchSurveys(AFTER);
        expect(rows).toHaveLength(1001);
        expect(callsOf(0, "range")[0].args).toEqual([0, 999]);
        expect(callsOf(1, "range")[0].args).toEqual([1000, 1999]);
    });

    it("erro do Supabase propaga (não vira lista vazia)", async () => {
        const err = new Error("boom");
        state.pages.push({ data: null, error: err });
        await expect(fetchSurveys(AFTER)).rejects.toBe(err);
    });
});

describe("fetchWhatsappCounts", () => {
    it("janela anterior ao corte → null sem consultar", async () => {
        expect(await fetchWhatsappCounts(BEFORE)).toBeNull();
        expect(state.froms).toEqual([]);
    });

    it("duas contagens: total e origem WhatsApp, por date_creation", async () => {
        state.counts.push({ count: 10, error: null }, { count: 4, error: null });
        expect(await fetchWhatsappCounts(AFTER)).toEqual({ total: 10, whatsapp: 4 });
        expect(state.builders).toHaveLength(2);
        expect(callsOf(0, "gte")[0].args[0]).toBe("date_creation");
        expect(callsOf(0, "eq")).toHaveLength(0);
        expect(callsOf(1, "eq")[0].args).toEqual(["request_type_id", WHATSAPP_REQUEST_TYPE]);
        expect(callsOf(0, "select")[0].args[1]).toEqual({ count: "exact", head: true });
    });

    it("count nulo vira 0", async () => {
        state.counts.push({ count: null, error: null }, { count: null, error: null });
        expect(await fetchWhatsappCounts(AFTER)).toEqual({ total: 0, whatsapp: 0 });
    });

    it("lança se a contagem total vier com erro", async () => {
        const err = { message: "total" };
        state.counts.push({ count: null, error: err }, { count: 1, error: null });
        await expect(fetchWhatsappCounts(AFTER)).rejects.toBe(err);
    });

    it("lança se a contagem WhatsApp vier com erro", async () => {
        const err = { message: "wa" };
        state.counts.push({ count: 5, error: null }, { count: null, error: err });
        await expect(fetchWhatsappCounts(AFTER)).rejects.toBe(err);
    });
});

describe("fetchTechnicians", () => {
    it("sem ids → vazio sem consultar", async () => {
        expect(await fetchTechnicians([])).toEqual({ links: [], users: [] });
        expect(state.froms).toEqual([]);
    });

    it("deduplica e divide os ids em lotes de 200", async () => {
        const ids = Array.from({ length: 450 }, (_, i) => i + 1);
        await fetchTechnicians([...ids, 1, 2, 3]);
        const inCalls = state.builders.filter((b) => b.table === "sync_ticket_technicians").map((b) => b.calls.find((c) => c.method === "in")!.args[1] as number[]);
        expect(inCalls.map((c) => c.length)).toEqual([200, 200, 50]);
        expect(inCalls.flat()).toEqual(ids);
    });

    it("pagina os vínculos de um lote (mais de 1000) e busca os usuários dos técnicos distintos", async () => {
        const page1 = Array.from({ length: 1000 }, (_, i) => ({ ticket_id: 1, technician_id: i % 2 ? 10 : 20 }));
        state.pages.push({ data: page1 }, { data: [{ ticket_id: 2, technician_id: 30 }] });
        state.counts.push({ data: [{ id: 10, name: "a", firstname: null, realname: null }], error: null });
        const r = await fetchTechnicians([1, 2]);
        expect(r.links).toHaveLength(1001);
        expect(callsOf(0, "range")[0].args).toEqual([0, 999]);
        expect(callsOf(1, "range")[0].args).toEqual([1000, 1999]);
        const userBuilder = state.builders.find((b) => b.table === "sync_glpi_users")!;
        expect(userBuilder.calls.find((c) => c.method === "in")!.args).toEqual(["id", [20, 10, 30]]);
        expect(r.users).toEqual([{ id: 10, name: "a", firstname: null, realname: null }]);
    });

    it("erro nos vínculos propaga", async () => {
        const err = new Error("links");
        state.pages.push({ data: null, error: err });
        await expect(fetchTechnicians([1])).rejects.toBe(err);
    });

    it("erro nos usuários propaga (não devolve nomes vazios calado)", async () => {
        const err = new Error("users");
        state.pages.push({ data: [{ ticket_id: 1, technician_id: 5 }] });
        state.counts.push({ data: null, error: err });
        await expect(fetchTechnicians([1])).rejects.toBe(err);
    });

    it("usuários em lotes de 200 quando há muitos técnicos", async () => {
        const links = Array.from({ length: 250 }, (_, i) => ({ ticket_id: 1, technician_id: i + 1 }));
        state.pages.push({ data: links });
        await fetchTechnicians([1]);
        const users = state.builders.filter((b) => b.table === "sync_glpi_users");
        expect(users).toHaveLength(2);
        expect((users[0].calls.find((c) => c.method === "in")!.args[1] as number[]).length).toBe(200);
        expect((users[1].calls.find((c) => c.method === "in")!.args[1] as number[]).length).toBe(50);
    });
});
