import { beforeEach, describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({ n: 0 }));
vi.mock("@/lib/supabaseClient", () => ({
    supabase: {
        from: () => {
            const b: Record<string, unknown> = {};
            for (const m of ["select", "lte", "gt", "order"]) b[m] = () => b;
            b.gte = () => {
                calls.n++; // filtro de janela aplicado = consulta de verdade
                return b;
            };
            b.range = () => Promise.resolve({ data: [], error: null });
            b.then = (res: (v: unknown) => unknown) => Promise.resolve({ count: 0, error: null }).then(res);
            return b;
        },
    },
}));

import { fetchTicketCount, fetchTicketIds, fetchTicketsDelta, fetchTicketsFull } from "@/lib/tickets";

const INVALID = { start: "", end: "2026-12-10" };

beforeEach(() => {
    calls.n = 0;
});

// applyWindow lança em data inválida (campo apagado). O Dashboard só chama estes
// fetches com janelas validadas por previousWindow e dentro de try/catch; aqui
// fica provado que o erro é uma rejeição (nunca consulta nem devolve vazio calado).
describe("janela inválida nas leituras de tickets", () => {
    it.each([
        ["fetchTicketsFull", () => fetchTicketsFull(INVALID)],
        ["fetchTicketsDelta", () => fetchTicketsDelta(INVALID, "2026-12-01T00:00:00Z")],
        ["fetchTicketCount", () => fetchTicketCount(INVALID)],
        ["fetchTicketIds", () => fetchTicketIds(INVALID)],
    ])("%s rejeita com mensagem clara sem aplicar a janela", async (_n, run) => {
        await expect(run()).rejects.toThrow(/Janela de datas inválida/);
        expect(calls.n).toBe(0);
    });

    it("janela válida passa", async () => {
        await expect(fetchTicketCount({ start: "2026-12-01", end: "2026-12-10" })).resolves.toBe(0);
        expect(calls.n).toBe(1);
    });
});
