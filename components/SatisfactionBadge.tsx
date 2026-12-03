import { cn } from "@/lib/utils"

/** Amostra mínima para o selo ter cor; abaixo disso aparece "amostra pequena". */
export const MIN_SAMPLE = 5

export type SatisfactionTier = {
    label: string
    /** classes do selo (fundo + texto) */
    badge: string
    /** cor sólida para gráficos */
    color: string
}

export const SATISFACTION_TIERS = {
    excelente: { label: "Excelente", badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-900/30 dark:text-emerald-300", color: "#10b981" },
    bom: { label: "Bom", badge: "bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-900/30 dark:text-sky-300", color: "#0ea5e9" },
    regular: { label: "Regular", badge: "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-900/30 dark:text-amber-300", color: "#f59e0b" },
    critico: { label: "Crítico", badge: "bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-900/30 dark:text-rose-300", color: "#f43f5e" },
    amostra: { label: "Amostra pequena", badge: "bg-slate-100 text-slate-500 ring-slate-400/20 dark:bg-slate-700 dark:text-slate-300", color: "#94a3b8" },
} satisfies Record<string, SatisfactionTier>

/** Faixas: ≥4,5 Excelente · ≥4,0 Bom · ≥3,0 Regular · <3,0 Crítico. */
export function satisfactionTier(avg: number | null, answered: number): SatisfactionTier {
    if (avg === null || answered < MIN_SAMPLE) return SATISFACTION_TIERS.amostra
    if (avg >= 4.5) return SATISFACTION_TIERS.excelente
    if (avg >= 4.0) return SATISFACTION_TIERS.bom
    if (avg >= 3.0) return SATISFACTION_TIERS.regular
    return SATISFACTION_TIERS.critico
}

export function SatisfactionBadge({ avg, answered, className }: { avg: number | null; answered: number; className?: string }) {
    const tier = satisfactionTier(avg, answered)
    return (
        <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset", tier.badge, className)}>
            {tier.label}
        </span>
    )
}

/** Cinco estrelas com preenchimento proporcional (ex.: 4,6 = 4 cheias + 60% da quinta). */
export function Stars({ value }: { value: number }) {
    return (
        <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${value.toFixed(1)} de 5 estrelas`}>
            {[0, 1, 2, 3, 4].map((i) => {
                const fill = Math.max(0, Math.min(1, value - i))
                return (
                    <span key={i} className="relative inline-block h-3.5 w-3.5">
                        <svg aria-hidden="true" viewBox="0 0 24 24" className="absolute inset-0 h-3.5 w-3.5 text-slate-200 dark:text-slate-600" fill="currentColor"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" /></svg>
                        <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5 text-amber-400" fill="currentColor"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" /></svg>
                        </span>
                    </span>
                )
            })}
        </span>
    )
}
