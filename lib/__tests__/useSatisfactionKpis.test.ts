// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { Ticket } from "@/types";

vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));
vi.mock("@/lib/satisfactionData", () => ({
    fetchSurveys: vi.fn(),
    fetchTechnicians: vi.fn(),
    fetchWhatsappCounts: vi.fn(),
}));

import { fetchSurveys, fetchTechnicians, fetchWhatsappCounts, type SurveyRecord } from "@/lib/satisfactionData";
import { useSatisfactionKpis } from "@/lib/useSatisfactionKpis";
import { EPOCH_CURSOR, REFRESH_INTERVAL_MS, type DateWindow } from "@/lib/tickets";

const mSurveys = vi.mocked(fetchSurveys);
const mTechs = vi.mocked(fetchTechnicians);
const mWa = vi.mocked(fetchWhatsappCounts);

const W1: DateWindow = { start: "2026-12-05", end: "2026-12-10" };
const W2: DateWindow = { start: "2026-12-11", end: "2026-12-20" };
const PREV: DateWindow = { start: "2026-11-01", end: "2026-11-30" };

const S = (id: number, score: number | null, lu: string): SurveyRecord => ({
    id,
    name: `t${id}`,
    sat_score: score,
    sat_date_begin: "2026-12-06T12:00:00.000Z",
    sat_date_answered: score === null ? null : "2026-12-06T13:00:00.000Z",
    last_updated: lu,
});
const T = (id: number, type: number): Ticket => ({ id, request_type_id: type, date_creation: "2026-12-06T12:00:00.000Z" }) as unknown as Ticket;

function deferred<R>() {
    let resolve!: (v: R) => void;
    let reject!: (e: unknown) => void;
    const promise = new Promise<R>((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return { promise, resolve, reject };
}

type Props = { cur: DateWindow; prev: DateWindow | null; tickets: Ticket[]; tw: DateWindow | null; enabled: boolean };
const base: Props = { cur: W1, prev: PREV, tickets: [], tw: W1, enabled: true };
const setup = (p: Partial<Props> = {}) =>
    renderHook((x: Props) => useSatisfactionKpis(x.cur, x.prev, x.tickets, x.tw, x.enabled), {
        initialProps: { ...base, ...p },
    });

const tickPoll = () => act(async () => { await vi.advanceTimersByTimeAsync(REFRESH_INTERVAL_MS); });
const flush = () => act(async () => { await vi.advanceTimersByTimeAsync(0); });

beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => {});
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
    mSurveys.mockReset().mockResolvedValue([]);
    mTechs.mockReset().mockResolvedValue({ links: [], users: [] });
    mWa.mockReset().mockResolvedValue(null);
});
afterEach(() => {
    cleanup(); // sem globals do vitest o RTL não desmonta sozinho
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe("carga inicial", () => {
    it("lê a janela inteira (sem cursor) e calcula as estatísticas", async () => {
        mSurveys.mockResolvedValueOnce([S(1, 5, "2026-12-06T14:00:00Z"), S(2, null, "2026-12-06T12:00:00Z")]);
        const { result } = setup();
        await flush();
        expect(mSurveys).toHaveBeenCalledTimes(1);
        expect(mSurveys.mock.calls[0]).toEqual([W1]);
        expect(result.current.stats).toMatchObject({ sent: 2, answered: 1, responseRate: 50, avg: 5 });
        expect(result.current.surveyStatus).toBe("ok");
        expect(result.current.surveyOkAt).not.toBeNull();
    });

    it("sem sessão (enabled=false) não consulta nada", async () => {
        const { result } = setup({ enabled: false });
        await tickPoll();
        expect(mSurveys).not.toHaveBeenCalled();
        expect(mWa).not.toHaveBeenCalled();
        expect(result.current.stats.sent).toBe(0);
    });

    it("busca os técnicos só dos chamados respondidos", async () => {
        mSurveys.mockResolvedValueOnce([S(1, 4, "2026-12-06T14:00:00Z"), S(2, null, "2026-12-06T12:00:00Z")]);
        mTechs.mockResolvedValueOnce({
            links: [{ ticket_id: 1, technician_id: 10 }],
            users: [{ id: 10, name: "ana", firstname: "Ana", realname: "Silva" }],
        });
        const { result } = setup();
        await flush();
        expect(mTechs).toHaveBeenCalledWith([1]);
        expect(result.current.byTechnician).toEqual([{ id: 10, name: "Ana Silva", avg: 4, answered: 1 }]);
    });
});

describe("delta pelo cursor since", () => {
    it("usa o maior last_updated como cursor e mescla por id (resposta de chamado antigo atualiza a taxa)", async () => {
        mSurveys.mockResolvedValueOnce([S(1, null, "2026-12-06T10:00:00Z"), S(2, null, "2026-12-06T11:00:00Z")]);
        const { result } = setup();
        await flush();
        expect(result.current.stats).toMatchObject({ sent: 2, answered: 0, responseRate: 0 });

        mSurveys.mockResolvedValueOnce([S(1, 2, "2026-12-06T15:00:00Z")]);
        await tickPoll();
        expect(mSurveys.mock.calls[1]).toEqual([W1, "2026-12-06T11:00:00Z"]);
        expect(result.current.stats).toMatchObject({ sent: 2, answered: 1, responseRate: 50, avg: 2 });
        expect(result.current.stats.low.map((r) => r.id)).toEqual([1]);

        mSurveys.mockResolvedValueOnce([]);
        await tickPoll();
        expect(mSurveys.mock.calls[2]).toEqual([W1, "2026-12-06T15:00:00Z"]); // cursor avançou
        expect(result.current.stats.sent).toBe(2);
    });

    it("janela vazia na carga: cursor no epoch (o poll não relê a janela)", async () => {
        setup();
        await flush();
        await tickPoll();
        expect(mSurveys.mock.calls[1]).toEqual([W1, EPOCH_CURSOR]);
    });

    it("delta vazio com tudo em dia mantém o estado (mesmas referências, mesmo okAt)", async () => {
        mSurveys.mockResolvedValueOnce([S(1, 5, "2026-12-06T10:00:00Z")]);
        const { result } = setup();
        await flush();
        await flush(); // leitura dos técnicos, encadeada à carga
        const { stats, byTechnician, surveyOkAt } = result.current;
        await tickPoll();
        expect(mSurveys).toHaveBeenCalledTimes(2);
        expect(result.current.surveyOkAt).toBe(surveyOkAt);
        expect(result.current.stats).toBe(stats);
        expect(result.current.byTechnician).toBe(byTechnician);
        expect(mTechs).toHaveBeenCalledTimes(1); // conjunto de respondidas igual: não relê técnicos
    });
});

describe("falhas e retry", () => {
    it("carga inicial falha → status error; o próximo poll relê a janela inteira e recupera", async () => {
        mSurveys.mockRejectedValueOnce(new Error("rede"));
        const { result } = setup();
        await flush();
        expect(result.current.surveyStatus).toBe("error");
        expect(result.current.surveyOkAt).toBeNull();
        expect(result.current.stats.sent).toBe(0);

        mSurveys.mockResolvedValueOnce([S(1, 5, "2026-12-06T10:00:00Z")]);
        await tickPoll();
        expect(mSurveys.mock.calls[1]).toEqual([W1, null]); // sem cursor → carga completa
        expect(result.current.surveyStatus).toBe("ok");
        expect(result.current.stats.sent).toBe(1);
    });

    it("1 falha de refresh ainda é ok; 2 seguidas viram stale mantendo os dados; sucesso limpa", async () => {
        mSurveys.mockResolvedValueOnce([S(1, 5, "2026-12-06T10:00:00Z")]);
        const { result } = setup();
        await flush();

        mSurveys.mockRejectedValueOnce(new Error("x"));
        await tickPoll();
        expect(result.current.surveyStatus).toBe("ok");

        mSurveys.mockRejectedValueOnce(new Error("y"));
        await tickPoll();
        expect(result.current.surveyStatus).toBe("stale");
        expect(result.current.surveyOkAt).not.toBeNull();
        expect(result.current.stats.sent).toBe(1); // dado velho preservado, não zerado

        mSurveys.mockResolvedValueOnce([]);
        await tickPoll();
        expect(result.current.surveyStatus).toBe("ok");
    });

    it("não dispara refresh sobreposto enquanto o anterior está em andamento", async () => {
        const d = deferred<SurveyRecord[]>();
        setup();
        await flush();
        mSurveys.mockReturnValueOnce(d.promise);
        await tickPoll();
        await tickPoll();
        expect(mSurveys).toHaveBeenCalledTimes(2); // carga + 1 refresh pendurado
        d.resolve([]);
        await flush();
    });

    it("aba oculta não consulta", async () => {
        Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
        setup();
        await flush();
        await tickPoll();
        expect(mSurveys).toHaveBeenCalledTimes(1);
    });

    it("voltar para a aba (visibilitychange) dispara um refresh imediato", async () => {
        setup();
        await flush();
        await act(async () => {
            document.dispatchEvent(new Event("visibilitychange"));
        });
        expect(mSurveys).toHaveBeenCalledTimes(2);
        expect(mSurveys.mock.calls[1][1]).toBe(EPOCH_CURSOR);
    });

    it("erro nos técnicos sinaliza techError e tenta de novo no poll seguinte", async () => {
        mSurveys.mockResolvedValueOnce([S(1, 4, "2026-12-06T10:00:00Z")]);
        mTechs.mockRejectedValueOnce(new Error("tech"));
        const { result } = setup();
        await flush();
        expect(result.current.techError).toBe(true);
        mTechs.mockResolvedValueOnce({ links: [{ ticket_id: 1, technician_id: 7 }], users: [] });
        await tickPoll();
        expect(mTechs).toHaveBeenCalledTimes(2);
        expect(result.current.techError).toBe(false);
        expect(result.current.byTechnician).toEqual([{ id: 7, name: "Técnico #7", avg: 4, answered: 1 }]);
    });
});

describe("previousWindow e delta de pontos percentuais", () => {
    it("% WhatsApp atual (tickets em memória) menos o do mês anterior (contagem)", async () => {
        mWa.mockResolvedValue({ total: 10, whatsapp: 2 }); // 20%
        const tickets = [T(1, 8), T(2, 8), T(3, 1), T(4, 1)]; // 50%
        const { result } = setup({ tickets });
        await flush();
        expect(mWa).toHaveBeenCalledWith(PREV);
        expect(result.current.whatsapp).toEqual({ total: 4, whatsapp: 2, pct: 50 });
        expect(result.current.whatsappDeltaPp).toBe(30);
        expect(result.current.prevWhatsappError).toBe(false);
    });

    it("mês anterior sem chamados (total 0) → delta nulo, nada inventado", async () => {
        mWa.mockResolvedValue({ total: 0, whatsapp: 0 });
        const { result } = setup({ tickets: [T(1, 8)] });
        await flush();
        expect(result.current.whatsappDeltaPp).toBeNull();
    });

    it("previousWindow nulo (data inválida) → não consulta e delta nulo", async () => {
        const { result } = setup({ prev: null, tickets: [T(1, 8)] });
        await flush();
        expect(mWa).not.toHaveBeenCalled();
        expect(result.current.whatsappDeltaPp).toBeNull();
    });

    it("tickets ainda de outra janela → whatsappReady=false e % não calculado", async () => {
        mWa.mockResolvedValue({ total: 10, whatsapp: 2 });
        const { result } = setup({ tickets: [T(1, 8)], tw: W2 });
        await flush();
        expect(result.current.whatsappReady).toBe(false);
        expect(result.current.whatsapp).toEqual({ total: 0, whatsapp: 0, pct: null });
        expect(result.current.whatsappDeltaPp).toBeNull();
    });

    it("erro na contagem do mês anterior sinaliza e refaz no próximo poll", async () => {
        mWa.mockRejectedValueOnce(new Error("count"));
        const { result } = setup({ tickets: [T(1, 8), T(2, 1)] });
        await flush();
        expect(result.current.prevWhatsappError).toBe(true);
        expect(result.current.whatsappDeltaPp).toBeNull();
        mWa.mockResolvedValueOnce({ total: 10, whatsapp: 4 }); // 40%
        await tickPoll();
        expect(mWa).toHaveBeenCalledTimes(2);
        expect(result.current.prevWhatsappError).toBe(false);
        expect(result.current.whatsappDeltaPp).toBe(10); // 50 - 40
    });
});

describe("cancelamento", () => {
    it("desmontar antes da resposta não atualiza estado nem agenda mais consultas", async () => {
        const d = deferred<SurveyRecord[]>();
        mSurveys.mockReturnValueOnce(d.promise);
        const { unmount } = setup();
        unmount();
        d.resolve([S(1, 5, "2026-12-06T10:00:00Z")]);
        await flush();
        expect(mTechs).not.toHaveBeenCalled(); // resposta descartada
        await tickPoll();
        expect(mSurveys).toHaveBeenCalledTimes(1); // poll parou
        expect(console.error).not.toHaveBeenCalled();
    });

    it("trocar o período descarta a resposta atrasada da janela antiga", async () => {
        const d1 = deferred<SurveyRecord[]>();
        mSurveys.mockReturnValueOnce(d1.promise);
        const { result, rerender } = setup();
        mSurveys.mockResolvedValueOnce([S(9, 3, "2026-12-12T10:00:00Z")]);
        rerender({ ...base, cur: W2, tw: W2 });
        await flush();
        d1.resolve([S(1, 5, "2026-12-06T10:00:00Z"), S(2, 5, "2026-12-06T10:00:00Z")]);
        await flush();
        expect(mSurveys.mock.calls[1]).toEqual([W2]);
        expect(result.current.stats).toMatchObject({ sent: 1, avg: 3 });
    });

    it("ao trocar de período o cursor da janela antiga não vaza para a nova", async () => {
        mSurveys.mockResolvedValueOnce([S(1, 5, "2026-12-06T10:00:00Z")]);
        const { result, rerender } = setup();
        await flush();
        mSurveys.mockResolvedValueOnce([]);
        rerender({ ...base, cur: W2, tw: W2 });
        await flush();
        expect(result.current.stats.sent).toBe(0); // linhas da janela anterior não aparecem
        await tickPoll();
        expect(mSurveys.mock.calls[2]).toEqual([W2, EPOCH_CURSOR]);
    });

    it("trocar o mês anterior descarta contagem atrasada", async () => {
        const d = deferred<{ total: number; whatsapp: number } | null>();
        mWa.mockReturnValueOnce(d.promise);
        const { result, rerender } = setup({ tickets: [T(1, 8), T(2, 1)] });
        mWa.mockResolvedValueOnce({ total: 10, whatsapp: 4 });
        rerender({ ...base, tickets: [T(1, 8), T(2, 1)], prev: { start: "2026-10-01", end: "2026-10-31" } });
        await flush();
        d.resolve({ total: 10, whatsapp: 9 });
        await flush();
        expect(result.current.whatsappDeltaPp).toBe(10); // 50 - 40, não 50 - 90
    });
});
