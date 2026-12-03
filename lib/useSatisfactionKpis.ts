"use client";
// lib/useSatisfactionKpis.ts
// Estado dos KPIs de pesquisa/WhatsApp (PRJ-2026-108), separado do Dashboard.
//
// Egress: carga completa da janela da pesquisa uma vez; depois só o delta por
// `last_updated` (vazio na maior parte do tempo). Aba oculta não consulta.
// O % WhatsApp do período atual sai dos tickets que o painel já tem em memória;
// o do mês anterior é só contagem (head), nenhuma linha trafega.
//
// Falha nunca vira número: cada bloco tem situação (ok / desatualizado / erro)
// que a tela mostra. O painel roda o dia todo numa TV, ninguém olha o console.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Ticket } from "@/types";
import { DateWindow, EPOCH_CURSOR, REFRESH_INTERVAL_MS, maxLastUpdated } from "@/lib/tickets";
import {
    deltaPp,
    surveyStats,
    technicianSatisfaction,
    whatsappShare,
    type GlpiUser,
    type TechnicianLink,
} from "@/lib/satisfaction";
import { fetchSurveys, fetchTechnicians, fetchWhatsappCounts, type SurveyRecord } from "@/lib/satisfactionData";

function mergeById(current: SurveyRecord[], incoming: SurveyRecord[]): SurveyRecord[] {
    if (!incoming.length) return current;
    const byId = new Map(current.map((r) => [r.id, r]));
    for (const r of incoming) byId.set(r.id, r);
    return [...byId.values()];
}

/** Falhas seguidas do refresh até o card avisar que o número está velho. */
const STALE_AFTER_FAILURES = 2;

/**
 *   ok    — dado em dia
 *   stale — já carregou, mas os refreshes seguintes estão falhando ("desatualizado desde")
 *   error — nunca carregou nesta janela
 */
export type DataStatus = "ok" | "stale" | "error";

type Loaded = { key: string; rows: SurveyRecord[]; error: boolean; okAt: number | null; failures: number };
type Techs = { key: string; links: TechnicianLink[]; users: GlpiUser[]; error: boolean };
type PrevWa = { key: string; pct: number | null; error: boolean };

const EMPTY_ROWS: SurveyRecord[] = [];
const windowKey = (w: DateWindow | null) => (w ? `${w.start}_${w.end}` : "");

export function useSatisfactionKpis(
    currentWindow: DateWindow,
    previousWindow: DateWindow | null,
    tickets: Ticket[],
    /** Janela a que `tickets` pertence (o Dashboard troca as linhas depois de trocar o período). */
    ticketsWindow: DateWindow | null,
    /** Só consulta com sessão: sem login o RLS recusa (42501). */
    enabled: boolean,
) {
    // Cada estado guarda a chave que o produziu: trocar o período não precisa de
    // "reset" — o que for de outra janela simplesmente não é usado.
    const curKey = windowKey(currentWindow);
    const prevKey = windowKey(previousWindow);
    const [loaded, setLoaded] = useState<Loaded>({ key: "", rows: [], error: false, okAt: null, failures: 0 });
    const [prevWa, setPrevWa] = useState<PrevWa>({ key: "", pct: null, error: false });
    const [techs, setTechs] = useState<Techs>({ key: "", links: [], users: [], error: false });
    /**
     * Contadores de nova tentativa, só incrementados pelo poll quando a leitura
     * correspondente está com erro. Monotônicos de propósito: se voltassem a 0
     * no sucesso, a mudança da dependência dispararia uma segunda leitura à toa.
     */
    const [prevWaRetry, setPrevWaRetry] = useState(0);
    const [techRetry, setTechRetry] = useState(0);
    const failedRef = useRef({ prevWa: false, tech: false });

    const surveysRef = useRef<SurveyRecord[]>([]);
    const cursorRef = useRef<string | null>(null);
    const windowRef = useRef(currentWindow);
    const inFlightRef = useRef(false);

    // Carga da janela
    useEffect(() => {
        if (!enabled) return;
        let cancelled = false;
        windowRef.current = currentWindow;
        surveysRef.current = [];
        cursorRef.current = null;
        const key = windowKey(currentWindow);
        fetchSurveys(currentWindow)
            .then((rows) => {
                if (cancelled) return;
                surveysRef.current = rows;
                // Janela vazia ou sem last_updated: cursor no epoch, senão o poll
                // releria a janela inteira a cada minuto.
                cursorRef.current = maxLastUpdated(rows, null) ?? EPOCH_CURSOR;
                setLoaded({ key, rows, error: false, okAt: Date.now(), failures: 0 });
            })
            .catch((err) => {
                console.error("Erro ao carregar a pesquisa de satisfação:", err);
                // cursor fica null: o próximo refresh relê a janela inteira (é a nova tentativa)
                if (!cancelled) setLoaded({ key, rows: [], error: true, okAt: null, failures: 1 });
            });
        return () => {
            cancelled = true;
        };
    }, [currentWindow, enabled]);

    const refresh = useCallback(async () => {
        const w = windowRef.current;
        if (inFlightRef.current) return;
        inFlightRef.current = true;
        const key = windowKey(w);
        try {
            const cursor = cursorRef.current;
            const delta = await fetchSurveys(w, cursor);
            if (windowRef.current !== w) return;
            const merged = cursor ? mergeById(surveysRef.current, delta) : delta;
            surveysRef.current = merged;
            cursorRef.current = maxLastUpdated(delta, cursor) ?? EPOCH_CURSOR;
            // Sucesso, mesmo vazio, limpa erro/atraso. Nada mudou e estava tudo bem → não re-renderiza.
            setLoaded((prev) =>
                delta.length || cursor === null || prev.key !== key || prev.error || prev.failures
                    ? { key, rows: merged, error: false, okAt: Date.now(), failures: 0 }
                    : prev,
            );
        } catch (err) {
            console.error("Erro no refresh da pesquisa de satisfação:", err);
            if (windowRef.current === w)
                setLoaded((prev) => (prev.key === key ? { ...prev, failures: prev.failures + 1 } : prev));
        } finally {
            inFlightRef.current = false;
        }
    }, []);

    useEffect(() => {
        if (!enabled) return;
        const poll = setInterval(() => {
            if (document.visibilityState !== "visible") return;
            void refresh();
            if (failedRef.current.prevWa) setPrevWaRetry((n) => n + 1);
            if (failedRef.current.tech) setTechRetry((n) => n + 1);
        }, REFRESH_INTERVAL_MS);
        const onVisibility = () => {
            if (document.visibilityState === "visible") void refresh();
        };
        document.addEventListener("visibilitychange", onVisibility);
        return () => {
            clearInterval(poll);
            document.removeEventListener("visibilitychange", onVisibility);
        };
    }, [refresh, enabled]);

    const surveys = loaded.key === curKey ? loaded.rows : EMPTY_ROWS;

    // Mês anterior do % WhatsApp. Com erro, tenta de novo a cada batida do poll.
    const prevWaFailed = prevWa.key === prevKey && prevWa.error;
    useEffect(() => {
        if (!previousWindow || !enabled) return;
        let cancelled = false;
        const key = windowKey(previousWindow);
        fetchWhatsappCounts(previousWindow)
            .then((c) => {
                if (!cancelled)
                    setPrevWa({ key, pct: c && c.total ? Math.round((c.whatsapp / c.total) * 1000) / 10 : null, error: false });
            })
            .catch((err) => {
                console.error("Erro na contagem de WhatsApp do mês anterior:", err);
                if (!cancelled) setPrevWa({ key, pct: null, error: true });
            });
        return () => {
            cancelled = true;
        };
    }, [previousWindow, enabled, prevWaRetry]);

    // Técnicos: só dos chamados com resposta; refaz quando o conjunto muda e,
    // com erro, a cada batida do poll.
    const answeredKey = useMemo(
        () => surveys.filter((s) => s.sat_score !== null).map((s) => s.id).sort((a, b) => a - b).join(","),
        [surveys],
    );
    const techFailed = !!answeredKey && techs.key === answeredKey && techs.error;
    // O poll (closure estável) lê daqui quais leituras precisam de nova tentativa.
    useEffect(() => {
        failedRef.current = { prevWa: prevWaFailed, tech: techFailed };
    }, [prevWaFailed, techFailed]);
    useEffect(() => {
        if (!answeredKey || !enabled) return;
        let cancelled = false;
        fetchTechnicians(answeredKey.split(",").map(Number))
            .then((t) => {
                if (!cancelled) setTechs({ key: answeredKey, ...t, error: false });
            })
            .catch((err) => {
                console.error("Erro ao carregar técnicos da pesquisa:", err);
                // mantém os vínculos anteriores; marca erro para a tela e para nova tentativa
                if (!cancelled) setTechs((prev) => ({ ...prev, key: answeredKey, error: true }));
            });
        return () => {
            cancelled = true;
        };
    }, [answeredKey, enabled, techRetry]);

    // Enquanto os técnicos de um conjunto novo carregam, usa os vínculos anteriores
    // (o chamado novo só entra quando chegar) em vez de piscar "Sem dados".
    // technicianSatisfaction só considera chamados da janela atual, então vínculo
    // de outra janela não contamina a média.
    const stats = useMemo(() => surveyStats(surveys), [surveys]);
    const byTechnician = useMemo(
        () => technicianSatisfaction(surveys, techs.links, techs.users),
        [surveys, techs],
    );
    // Enquanto as linhas ainda são da janela anterior, não calcula: mostraria o % de outro período.
    const ticketsReady = windowKey(ticketsWindow) === curKey;
    const whatsapp = useMemo(
        () => (ticketsReady ? whatsappShare(tickets) : { total: 0, whatsapp: 0, pct: null }),
        [tickets, ticketsReady],
    );
    const prevWhatsappPct = prevWa.key === prevKey ? prevWa.pct : null;
    const whatsappDeltaPp = deltaPp(whatsapp.pct, prevWhatsappPct);

    const mine = loaded.key === curKey;
    const surveyStatus: DataStatus =
        !mine || (!loaded.error && loaded.failures < STALE_AFTER_FAILURES)
            ? "ok"
            : loaded.okAt === null
              ? "error"
              : "stale";

    return {
        stats,
        byTechnician,
        whatsapp,
        whatsappDeltaPp,
        whatsappReady: ticketsReady,
        surveyStatus,
        /** Hora do último dado bom (para "desatualizado desde"). */
        surveyOkAt: mine ? loaded.okAt : null,
        techError: techFailed,
        prevWhatsappError: prevWaFailed,
    };
}
