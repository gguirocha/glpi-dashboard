"use client";
// Cards de pesquisa de satisfação e canal WhatsApp (PRJ-2026-108).
// Mesmo visual aprovado na prévia /dev/indicadores.
//
// Falha nunca aparece como número: "error" mostra "Não foi possível carregar";
// "stale" mantém o último número bom com "desatualizado desde HH:MM".

import { memo } from "react";
import { AlertTriangle, ClipboardCheck, MessageCircle, Star } from "lucide-react";
import { KPICard } from "./KPICard";
import { SatisfactionBadge, Stars } from "./SatisfactionBadge";
import type { SurveyStats } from "@/lib/satisfaction";
import type { DataStatus } from "@/lib/useSatisfactionKpis";

export const SEM_DADOS = "Sem dados no período";
const FALHA = "Não foi possível carregar";

const br = (n: number, casas = 1) => n.toFixed(casas).replace(".", ",");
const hhmm = (t: number) => new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

type Props = {
    stats: SurveyStats;
    /** A janela inteira é anterior ao corte de 01/12/2026 (ou a data é inválida). */
    beforeCutoff: boolean;
    whatsapp: { total: number; whatsapp: number; pct: number | null };
    whatsappDeltaPp: number | null;
    /** false enquanto os chamados do período novo ainda não chegaram. */
    whatsappReady: boolean;
    prevWhatsappError: boolean;
    responseGoal: number;
    onResponseGoalChange: (val: number) => void;
    status: DataStatus;
    /** Hora do último dado bom da pesquisa. */
    okAt: number | null;
};

function Falha({ children }: { children: React.ReactNode }) {
    return (
        <span role="status" className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium">
            <AlertTriangle className="w-3 h-3" aria-hidden="true" />
            {children}
        </span>
    );
}

export const SatisfactionKPICards = memo(function SatisfactionKPICards({
    stats,
    beforeCutoff,
    whatsapp,
    whatsappDeltaPp,
    whatsappReady,
    prevWhatsappError,
    responseGoal,
    onResponseGoalChange,
    status,
    okAt,
}: Props) {
    const semDados = beforeCutoff;
    const falha = !semDados && status === "error";
    const atrasado = !semDados && status === "stale" && okAt !== null ? <Falha>desatualizado desde {hhmm(okAt)}</Falha> : null;
    const semNumero = semDados || falha;

    const respostasSub = falha ? (
        <Falha>{FALHA}</Falha>
    ) : semDados ? (
        SEM_DADOS
    ) : (
        <span className="flex flex-col">
            <span>{stats.sent === 0 ? "Nenhuma pesquisa enviada" : `${stats.answered} de ${stats.sent} pesquisas`}</span>
            {atrasado}
        </span>
    );

    const notaSub = falha ? (
        <Falha>{FALHA}</Falha>
    ) : semDados ? (
        SEM_DADOS
    ) : (
        <span className="flex flex-col">
            {stats.avg === null ? (
                <span>Sem respostas ainda</span>
            ) : (
                <span className="flex items-center gap-2">
                    <Stars value={stats.avg} />
                    <span>
                        {stats.answered} {stats.answered === 1 ? "resposta" : "respostas"}
                    </span>
                </span>
            )}
            {atrasado}
        </span>
    );

    const waTrend =
        semDados || !whatsappReady
            ? undefined
            : whatsappDeltaPp !== null
              ? `${whatsappDeltaPp >= 0 ? "+" : ""}${br(whatsappDeltaPp)} p.p. vs mês anterior`
              : prevWhatsappError
                ? "comparação indisponível"
                : undefined;

    return (
        <>
            <KPICard
                title="Respostas à Pesquisa"
                value={semNumero || stats.responseRate === null ? "—" : `${Math.round(stats.responseRate)}%`}
                goalCompareValue={semNumero ? null : stats.responseRate}
                icon={ClipboardCheck}
                subValue={respostasSub}
                goalValue={responseGoal}
                onGoalChange={onResponseGoalChange}
                suffix="%"
                tooltip="Pesquisas respondidas ÷ enviadas. A pesquisa nasce quando o chamado fecha (24h após a solução) e o convite vai por e-mail e WhatsApp. Só conta a partir de 01/12/2026."
            />

            <KPICard
                title="Nota Média da Pesquisa"
                value={semNumero || stats.avg === null ? "—" : br(stats.avg, 2)}
                icon={Star}
                badge={semNumero || stats.avg === null ? undefined : <SatisfactionBadge avg={stats.avg} answered={stats.answered} />}
                subValue={notaSub}
                detailTitle="Distribuição das notas"
                detail={
                    falha ? (
                        <p className="text-amber-700 dark:text-amber-400">{FALHA}</p>
                    ) : semDados || stats.answered === 0 ? (
                        <p className="text-slate-400">{semDados ? SEM_DADOS : "Sem respostas no período."}</p>
                    ) : (
                        <>
                            <ul className="space-y-1 mb-3">
                                {[5, 4, 3, 2, 1].map((n) => {
                                    const q = stats.distribution[n - 1];
                                    return (
                                        <li key={n} className="flex items-center gap-2">
                                            <span className="w-4 text-right font-semibold">{n}</span>
                                            <Star className="w-3 h-3 text-amber-400 fill-amber-400" aria-hidden="true" />
                                            <span className="flex-1 h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                                                <span
                                                    className={`block h-full ${n >= 4 ? "bg-emerald-500" : n === 3 ? "bg-amber-400" : "bg-rose-500"}`}
                                                    style={{ width: `${(q / stats.answered) * 100}%` }}
                                                />
                                            </span>
                                            <span className="w-6 text-right">{q}</span>
                                        </li>
                                    );
                                })}
                            </ul>
                            <p className="font-semibold mb-1 pt-2 border-t border-slate-100 dark:border-slate-800">Notas baixas (≤ 3)</p>
                            {stats.low.length === 0 ? (
                                <p className="text-slate-400">Nenhuma no período.</p>
                            ) : (
                                <ul className="space-y-1">
                                    {stats.low.slice(0, 8).map((b) => (
                                        <li key={b.id} className="flex justify-between gap-2">
                                            <span className="min-w-0 flex gap-1">
                                                <span className="font-mono text-indigo-600 dark:text-indigo-400">#{b.id}</span>
                                                <span className="truncate" title={b.name ?? undefined}>
                                                    {b.name}
                                                </span>
                                            </span>
                                            <span className="font-semibold text-rose-600 whitespace-nowrap">nota {b.sat_score}</span>
                                        </li>
                                    ))}
                                    {stats.low.length > 8 && <li className="text-slate-400">+ {stats.low.length - 8} chamados</li>}
                                </ul>
                            )}
                        </>
                    )
                }
            />

            <KPICard
                title="Abertos pelo WhatsApp"
                value={semDados || !whatsappReady || whatsapp.pct === null ? "—" : `${Math.round(whatsapp.pct)}%`}
                icon={MessageCircle}
                subValue={
                    semDados || (whatsappReady && whatsapp.pct === null)
                        ? SEM_DADOS
                        : !whatsappReady
                          ? "Carregando…"
                          : `${whatsapp.whatsapp} de ${whatsapp.total} chamados`
                }
                trend={waTrend}
                trendUp={(whatsappDeltaPp ?? 0) >= 0}
                tooltip="Chamados com origem WhatsApp ÷ total de chamados abertos no período (a partir de 01/12/2026)."
            />
        </>
    );
});
