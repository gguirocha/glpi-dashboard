"use client"

import { useState } from "react"
import { AlertTriangle, CheckCircle, ChevronDown, Clock, Filter, Layers, MessageCircle, MonitorPlay, Star, TrendingUp, User as UserIcon, Volume2, ClipboardCheck } from "lucide-react"
import { KPICard } from "@/components/KPICard"
import { SatisfactionBadge, Stars } from "@/components/SatisfactionBadge"
import { TechnicianSatisfactionChart, type TechnicianSatisfaction } from "@/components/TechnicianSatisfactionChart"
import { ThemeToggle } from "@/components/ThemeToggle"

type Cenario = "exemplo" | "hoje" | "antes"

type Dados = {
    periodo: [string, string]
    total: number
    // pesquisa
    enviadas: number
    respondidas: number
    media: number | null
    distribuicao: number[] // notas 1..5
    baixas: { id: number; nota: number; nome: string }[]
    porTecnico: TechnicianSatisfaction[]
    // WhatsApp
    whatsapp: number
    whatsappAnterior: number | null // % do período anterior
    semDados: boolean
}

// "exemplo": volume real de nov/2026 com respostas ilustrativas (o que se espera com convites por e-mail + WhatsApp).
// "hoje": números reais de 01/12 a 02/12/2026.
// "antes": período inteiro antes do corte de 01/12/2026.
const CENARIOS: Record<Cenario, Dados> = {
    exemplo: {
        periodo: ["2026-12-01", "2026-12-31"], total: 179, enviadas: 164, respondidas: 58, media: 4.62,
        distribuicao: [1, 1, 3, 11, 42],
        baixas: [
            { id: 8612, nota: 1, nome: "Impressora do faturamento sem rede" },
            { id: 8598, nota: 2, nome: "Acesso ao Winthor rotina 1207" },
            { id: 8577, nota: 3, nome: "Lentidão no computador da expedição" },
        ],
        porTecnico: [
            { name: "RAIMUNDO.BARROS", avg: 4.9, answered: 19 },
            { name: "JOAO.ANTONIO", avg: 4.7, answered: 21 },
            { name: "GUILHERME.ROCHA", avg: 4.2, answered: 11 },
            { name: "FERNANDO.FALCON", avg: 3.6, answered: 5 },
            { name: "WENDER.MATHEUS", avg: 5.0, answered: 2 },
        ],
        whatsapp: 38, whatsappAnterior: 11.7, semDados: false,
    },
    hoje: {
        periodo: ["2026-12-01", "2026-12-02"], total: 17, enviadas: 2, respondidas: 0, media: null,
        distribuicao: [0, 0, 0, 0, 0], baixas: [], porTecnico: [],
        whatsapp: 0, whatsappAnterior: 11.7, semDados: false,
    },
    antes: {
        periodo: ["2026-11-01", "2026-11-30"], total: 179, enviadas: 0, respondidas: 0, media: null,
        distribuicao: [0, 0, 0, 0, 0], baixas: [], porTecnico: [],
        whatsapp: 0, whatsappAnterior: null, semDados: true,
    },
}

const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : 0)
const br = (n: number, casas = 1) => n.toFixed(casas).replace(".", ",")
const SEM_DADOS = "Sem dados no período"

export function IndicadoresDevClient() {
    const [cenario, setCenario] = useState<Cenario>("exemplo")
    const d = CENARIOS[cenario]
    const indice = pct(d.respondidas, d.enviadas)
    const waPct = pct(d.whatsapp, d.total)
    const waDiff = d.whatsappAnterior === null ? null : waPct - d.whatsappAnterior

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-900 p-4 sm:p-8 transition-colors">
            {/* Barra da prévia (não existe no painel) */}
            <div className="max-w-7xl mx-auto mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-indigo-300 bg-indigo-50/60 dark:bg-indigo-900/20 px-4 py-2 text-xs text-indigo-800 dark:text-indigo-200">
                <span className="font-semibold">Prévia (só desenvolvimento)</span>
                <span className="opacity-70">Cenário:</span>
                {([
                    ["exemplo", "Exemplo com respostas"],
                    ["hoje", "Real hoje (01–02/12)"],
                    ["antes", "Período antes do corte (nov)"],
                ] as [Cenario, string][]).map(([k, l]) => (
                    <button key={k} onClick={() => setCenario(k)} className={`rounded-full px-3 py-1 ${cenario === k ? "bg-indigo-600 text-white" : "bg-white dark:bg-slate-800 border border-indigo-200 dark:border-slate-600"}`}>
                        {l}
                    </button>
                ))}
                <span className="opacity-70">Cards antigos com valores ilustrativos; nada lê o Supabase.</span>
            </div>

            {/* Cabeçalho igual ao do painel */}
            <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        Dashboard de TI
                        <span className="opacity-20"><Volume2 className="w-4 h-4 text-slate-400" /></span>
                    </h1>
                    <div className="flex items-center space-x-2 mt-1">
                        <p className="text-slate-500">Indicadores de Desempenho GLPI</p>
                        <span className="bg-slate-100 text-slate-500 text-xs px-2 py-0.5 rounded-full flex items-center"><Clock className="w-3 h-3 mr-1" />Atualiza em 4:52</span>
                    </div>
                </div>
                <div className="flex flex-col xl:flex-row items-start xl:items-center gap-4">
                    <div className="flex items-center gap-4">
                        <ThemeToggle />
                        <span className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 shadow-sm"><MonitorPlay className="w-5 h-5" /></span>
                        <span className="flex items-center space-x-2 bg-white dark:bg-slate-800 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm">
                            <span className="bg-indigo-100 p-1 rounded-full"><UserIcon className="w-4 h-4 text-indigo-600" /></span>
                            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Gestor TI</span>
                            <ChevronDown className="w-4 h-4 text-slate-400" />
                        </span>
                    </div>
                    <div className="bg-white dark:bg-slate-800 p-2 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700 flex items-center gap-4 text-sm text-slate-600 dark:text-slate-300">
                        <span className="flex items-center"><Filter className="w-4 h-4 text-slate-400 mr-2" />Período Rápido</span>
                        <span className="h-4 w-px bg-slate-300 dark:bg-slate-600" />
                        <span>{d.periodo[0].split("-").reverse().join("/")}</span>
                        <span className="text-slate-300">-</span>
                        <span>{d.periodo[1].split("-").reverse().join("/")}</span>
                    </div>
                </div>
            </div>

            <div className="w-full mx-auto max-w-7xl">
                {/* Slide 0: cards — 5 de hoje + 3 novos = 2 linhas cheias de 4 */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                    <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700">
                        <div className="flex justify-between items-start mb-4">
                            <div>
                                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Chamados Vencidos (Aberto)</p>
                                <h3 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mt-1">3</h3>
                            </div>
                            <div className="p-2 rounded-lg bg-red-50 dark:bg-red-900/20"><AlertTriangle className="w-5 h-5 text-red-500" /></div>
                        </div>
                        <div className="flex items-center text-xs text-red-600 font-medium bg-red-50 p-2 rounded-md"><Clock className="w-3 h-3 mr-1" />Mais antigo: há 2 dias</div>
                    </div>
                    <KPICard title="Total de Chamados" value={d.total} icon={Layers} trend="+4,1% vs mês anterior" trendUp />
                    <KPICard title="Conformidade SLA" value="88%" icon={CheckCircle} goalValue={85} onGoalChange={() => {}} suffix="%" />
                    <KPICard title="Resolução 1º Nível (FCR)" value="64%" icon={TrendingUp} description="Resolvido c/ até 1 acomp. do técnico" goalValue={60} onGoalChange={() => {}} suffix="%" />
                    <KPICard title="Tempo Médio Resolução" value="21.4h" icon={Clock} goalValue={24} onGoalChange={() => {}} isTime suffix="h" />

                    {/* NOVO 1 — Índice de resposta */}
                    <KPICard
                        title="Respostas à Pesquisa"
                        value={d.semDados || d.enviadas === 0 ? "—" : `${Math.round(indice)}%`}
                        icon={ClipboardCheck}
                        subValue={d.semDados ? SEM_DADOS : d.enviadas === 0 ? "Nenhuma pesquisa enviada" : `${d.respondidas} de ${d.enviadas} pesquisas`}
                        goalValue={30}
                        onGoalChange={() => {}}
                        suffix="%"
                        tooltip="Pesquisas respondidas ÷ enviadas. A pesquisa nasce quando o chamado fecha (24h após a solução) e o convite vai por e-mail e WhatsApp. Só conta a partir de 01/12/2026."
                    />

                    {/* NOVO 2 — Nota média com selo */}
                    <KPICard
                        title="Nota Média da Pesquisa"
                        value={d.media === null ? "—" : br(d.media, 2)}
                        icon={Star}
                        badge={d.media === null ? undefined : <SatisfactionBadge avg={d.media} answered={d.respondidas} />}
                        subValue={
                            d.media === null ? (d.semDados ? SEM_DADOS : "Sem respostas ainda") : (
                                <span className="flex items-center gap-2"><Stars value={d.media} /><span>{d.respondidas} respostas</span></span>
                            )
                        }
                        detailTitle="Distribuição das notas"
                        detail={
                            d.respondidas === 0 ? <p className="text-slate-400">{d.semDados ? SEM_DADOS : "Sem respostas no período."}</p> : (
                                <>
                                    <ul className="space-y-1 mb-3">
                                        {[5, 4, 3, 2, 1].map((n) => {
                                            const q = d.distribuicao[n - 1]
                                            return (
                                                <li key={n} className="flex items-center gap-2">
                                                    <span className="w-4 text-right font-semibold">{n}</span>
                                                    <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                                                    <span className="flex-1 h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                                                        <span className={`block h-full ${n >= 4 ? "bg-emerald-500" : n === 3 ? "bg-amber-400" : "bg-rose-500"}`} style={{ width: `${pct(q, d.respondidas)}%` }} />
                                                    </span>
                                                    <span className="w-6 text-right">{q}</span>
                                                </li>
                                            )
                                        })}
                                    </ul>
                                    <p className="font-semibold mb-1 pt-2 border-t border-slate-100 dark:border-slate-800">Notas baixas (≤ 3)</p>
                                    <ul className="space-y-1">
                                        {d.baixas.map((b) => (
                                            <li key={b.id} className="flex justify-between gap-2">
                                                <span className="min-w-0 flex gap-1"><span className="font-mono text-indigo-600 dark:text-indigo-400">#{b.id}</span><span className="truncate" title={b.nome}>{b.nome}</span></span>
                                                <span className="font-semibold text-rose-600 whitespace-nowrap">nota {b.nota}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </>
                            )
                        }
                    />

                    {/* NOVO 3 — % WhatsApp */}
                    <KPICard
                        title="Abertos pelo WhatsApp"
                        value={d.semDados ? "—" : `${Math.round(waPct)}%`}
                        icon={MessageCircle}
                        subValue={d.semDados ? SEM_DADOS : `${d.whatsapp} de ${d.total} chamados`}
                        trend={waDiff === null || d.semDados ? undefined : `${waDiff >= 0 ? "+" : ""}${br(waDiff)} p.p. vs mês anterior`}
                        trendUp={(waDiff ?? 0) >= 0}
                        tooltip="Chamados com origem WhatsApp ÷ total de chamados abertos no período."
                    />
                </div>

                {/* Gráfico novo, separado: fica antes do ranking de técnicos (slide 4 do modo TV) */}
                <div className="mb-8">
                    <TechnicianSatisfactionChart data={d.semDados ? [] : d.porTecnico} />
                </div>

                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-600 p-6 text-center text-sm text-slate-400">
                    Gráficos de evolução, status, categorias, prioridade, localização, departamento, ranking e quadro de projetos continuam como estão.
                </div>
            </div>
        </div>
    )
}
