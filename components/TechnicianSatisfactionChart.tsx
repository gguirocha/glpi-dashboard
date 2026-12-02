"use client"

import { memo, useMemo } from "react"
import { AlertTriangle, Star } from "lucide-react"
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip as RechartsTooltip, XAxis, YAxis } from "recharts"
import { MIN_SAMPLE, SATISFACTION_TIERS, satisfactionTier } from "./SatisfactionBadge"

export type TechnicianSatisfaction = { id?: number; name: string; avg: number; answered: number }

const nota = (n: number) => n.toFixed(2).replace(".", ",")

/** Nota média da pesquisa de satisfação por técnico atribuído ao chamado. */
export const TechnicianSatisfactionChart = memo(function TechnicianSatisfactionChart({
    data,
    error = false,
}: {
    data: TechnicianSatisfaction[]
    /** Leitura dos técnicos falhou: não pode parecer "sem dados". */
    error?: boolean
}) {
    // Amostra pequena vai para o fim: um 5,0 com 2 respostas não deve encabeçar a lista.
    // `key` único por técnico: dois nomes iguais não podem virar uma barra só no eixo.
    const rows = useMemo(
        () =>
            [...data]
                .sort((a, b) => Number(b.answered >= MIN_SAMPLE) - Number(a.answered >= MIN_SAMPLE) || b.avg - a.avg || b.answered - a.answered)
                .map((r, i) => ({ ...r, key: r.id !== undefined ? `t${r.id}` : `n${i}` })),
        [data],
    )
    const nameByKey = useMemo(() => new Map(rows.map((r) => [r.key, r.name])), [rows])
    const legend = [SATISFACTION_TIERS.excelente, SATISFACTION_TIERS.bom, SATISFACTION_TIERS.regular, SATISFACTION_TIERS.critico, SATISFACTION_TIERS.amostra]

    return (
        <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700 transition-colors">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
                <h3 className="text-lg font-semibold flex items-center dark:text-slate-100">
                    <Star className="w-5 h-5 mr-2 text-indigo-500" />
                    Nota Média da Pesquisa por Técnico
                </h3>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                    {legend.map((t) => (
                        <span key={t.label} className="flex items-center gap-1">
                            <span className="h-2.5 w-2.5 rounded-full" style={{ background: t.color }} />
                            {t.label}
                        </span>
                    ))}
                </div>
            </div>

            {error && (
                <div role="status" className="mb-3 flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                    <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                    {rows.length ? "Técnicos não atualizados — tentando de novo" : "Não foi possível carregar os técnicos — tentando de novo"}
                </div>
            )}
            {rows.length === 0 ? (
                !error && <div className="h-64 flex items-center justify-center text-sm text-slate-400">Sem dados no período</div>
            ) : (
                <>
                <ul className="sr-only">
                    {rows.map((r) => (
                        <li key={r.key}>
                            {r.name}: nota média {nota(r.avg)}, {r.answered} respostas, {satisfactionTier(r.avg, r.answered).label}
                        </li>
                    ))}
                </ul>
                <div className="w-full" aria-hidden="true" style={{ height: Math.max(160, rows.length * 44) }}>
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={rows} layout="vertical" margin={{ right: 140 }}>
                            <CartesianGrid strokeDasharray="3 3" horizontal={false} vertical={true} />
                            <XAxis type="number" domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} tick={{ fontSize: 12 }} />
                            <YAxis dataKey="key" type="category" width={130} tick={{ fontSize: 12 }} tickFormatter={(k: string) => nameByKey.get(k) ?? k} />
                            <RechartsTooltip
                                cursor={{ fill: "transparent" }}
                                contentStyle={{ borderRadius: "8px", border: "none", boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)" }}
                                labelFormatter={(k) => nameByKey.get(String(k)) ?? String(k)}
                                formatter={(v, _n, p) => [`${nota(Number(v))} (${(p.payload as TechnicianSatisfaction).answered} respostas)`, "Nota média"]}
                            />
                            <Bar dataKey="avg" radius={[0, 4, 4, 0]} barSize={20} isAnimationActive={false}>
                                {rows.map((r) => (
                                    <Cell key={r.key} fill={satisfactionTier(r.avg, r.answered).color} />
                                ))}
                                <LabelList
                                    dataKey="avg"
                                    position="right"
                                    content={(props) => {
                                        const { x, y, width, height, index } = props as { x: number; y: number; width: number; height: number; index: number }
                                        const r = rows[index]
                                        return (
                                            <text x={x + width + 8} y={y + height / 2} dominantBaseline="central" className="fill-slate-700 dark:fill-slate-200" fontSize={12}>
                                                <tspan fontWeight={700}>{nota(r.avg)}</tspan>
                                                <tspan className="fill-slate-400" dx={6}>{r.answered} resp.</tspan>
                                            </text>
                                        )
                                    }}
                                />
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </div>
                </>
            )}
            <p className="mt-3 text-[11px] text-slate-400">
                Técnico atribuído ao chamado avaliado. Com menos de {MIN_SAMPLE} respostas a barra fica cinza (amostra pequena). Só pesquisas a partir de 01/12/2026.
            </p>
        </div>
    )
})
