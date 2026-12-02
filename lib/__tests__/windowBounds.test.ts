import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/supabaseClient", () => ({ supabase: {} }));
import { windowBoundsIso } from "@/lib/tickets";
import { clampToCutoff } from "@/lib/satisfaction";

describe("windowBoundsIso", () => {
    it("data apagada ou pela metade → null (não lança durante o render)", () => {
        expect(windowBoundsIso({ start: "", end: "2026-12-31" })).toBeNull();
        expect(windowBoundsIso({ start: "2026-12-01", end: "2026-1" })).toBeNull();
    });
    it("janela válida vira bordas ISO, fim no último ms do dia", () => {
        const b = windowBoundsIso({ start: "2026-12-01", end: "2026-12-31" });
        expect(b).not.toBeNull();
        expect(b!.endIso.endsWith(".999Z")).toBe(true);
        expect(Date.parse(b!.endIso) - Date.parse(b!.startIso)).toBe(31 * 86400000 - 1);
    });
    it("dezembro inteiro cruza o corte e fica com dados", () => {
        // borda do dia é local; em qualquer fuso do Brasil o dia 31/12 é depois do corte
        expect(clampToCutoff(windowBoundsIso({ start: "2026-12-01", end: "2026-12-31" })!)).not.toBeNull();
    });
});
