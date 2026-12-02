import { Edit2, Info } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface KPICardProps {
    title: string;
    value: string | number;
    description?: string;
    icon: LucideIcon;
    trend?: string;
    trendUp?: boolean; // true = good (green), false = bad (red)
    className?: string;

    // Goal Props
    goalValue?: number;
    onGoalChange?: (val: number) => void;
    isTime?: boolean; // If true, Lower is better. If false, Higher is better.
    suffix?: string; // e.g. "%" or "h"
    tooltip?: React.ReactNode;
    detail?: React.ReactNode; // Conteúdo de um popover que abre ao CLICAR no ícone de info
    detailTitle?: string; // Cabeçalho do popover de detalhe
    badge?: React.ReactNode; // Selo ao lado do valor (ex.: faixa da nota de satisfação)
    subValue?: React.ReactNode; // Linha logo abaixo do valor (ex.: "9 de 73 pesquisas")
    goalCompareValue?: number | null; // Valor sem arredondar para comparar com a meta (senão usa o texto de `value`)
}

export function KPICard({ title, value, description, icon: Icon, trend, trendUp, className, goalValue, onGoalChange, isTime, suffix, detail, detailTitle, badge, subValue, goalCompareValue, ...props }: KPICardProps) {
    const [isEditing, setIsEditing] = useState(false);
    const [tempGoal, setTempGoal] = useState(goalValue?.toString() || "");
    const [showDetail, setShowDetail] = useState(false);

    const handleSave = () => {
        if (onGoalChange && tempGoal) {
            onGoalChange(parseFloat(tempGoal));
            setIsEditing(false);
        }
    };

    // Comparison Logic
    let metaStatus = null;
    let isMetaPositive = false;

    if (goalValue !== undefined && value !== undefined) {
        // Parse current value (remove non-numeric chars)
        const currentNum = typeof goalCompareValue === 'number'
            ? goalCompareValue
            : typeof value === 'string' ? parseFloat(value.replace(/[^0-9.]/g, '')) : value;

        if (!isNaN(currentNum)) {
            if (isTime) {
                // For Time: Lower is Better
                // User said: "Acima da meta" = Green. So if Lower (Better), we say "Acima da Meta".
                isMetaPositive = currentNum <= goalValue;
                metaStatus = isMetaPositive ? "Acima da Meta" : "Abaixo da Meta";
            } else {
                // For %: Higher is Better
                isMetaPositive = currentNum >= goalValue;
                metaStatus = isMetaPositive ? "Acima da Meta" : "Abaixo da Meta";
            }
        }
    }

    return (
        <div className={cn("bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-100 dark:border-slate-700 flex items-start justify-between transition-colors", className)}>
            <div>
                <h3 className="text-slate-500 dark:text-slate-400 text-sm font-medium mb-1">{title}</h3>
                <div className="flex items-center gap-2 flex-wrap">
                    <div className="text-3xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">{value}</div>
                    {badge}
                </div>
                {subValue && <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{subValue}</div>}

                {/* Goal Section */}
                {onGoalChange && (
                    <div className="mt-2">
                        {isEditing ? (
                            <div className="flex items-center space-x-2">
                                <input
                                    type="number"
                                    value={tempGoal}
                                    onChange={(e) => setTempGoal(e.target.value)}
                                    className="w-16 text-xs border rounded px-1 py-0.5"
                                    autoFocus
                                    onBlur={handleSave}
                                    onKeyDown={(e) => e.key === 'Enter' && handleSave()}
                                />
                                <span className="text-xs text-slate-400">{suffix}</span>
                            </div>
                        ) : (
                            <div
                                className="group flex items-center space-x-1 cursor-pointer"
                                onClick={() => { setTempGoal(goalValue?.toString() || ""); setIsEditing(true); }}
                            >
                                <span className="text-xs text-slate-400">Meta: {goalValue}{suffix}</span>
                                <Edit2 className="w-3 h-3 text-slate-300 opacity-0 group-hover:opacity-100" />
                            </div>
                        )}

                        {metaStatus && (
                            <div className={cn("text-xs font-bold mt-1", isMetaPositive ? "text-emerald-600" : "text-rose-600")}>
                                {metaStatus}
                            </div>
                        )}
                    </div>
                )}

                {description && <p className="text-slate-400 text-xs mt-1">{description}</p>}
                {trend && !onGoalChange && (
                    <div className={cn("text-xs font-medium mt-2 flex items-center", trendUp ? "text-emerald-600" : "text-rose-600")}>
                        {trend}
                    </div>
                )}
            </div>
            <div className="flex flex-col items-end space-y-2">
                <div className="p-3 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg">
                    <Icon className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
                </div>
                {props.tooltip && (
                    <div className="relative group/info">
                        <div className="p-1 rounded-full hover:bg-slate-100 cursor-help">
                            <Edit2 className="w-3 h-3 text-slate-300 opacity-0" /> {/* Spacer or use actual icon */}
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></svg>
                        </div>
                        <div className="absolute right-0 top-full mt-2 w-48 bg-slate-800 text-white text-xs p-2 rounded-lg shadow-xl z-50 hidden group-hover/info:block">
                            {props.tooltip}
                        </div>
                    </div>
                )}
                {detail && (
                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => setShowDetail((v) => !v)}
                            className={cn(
                                "p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition-colors",
                                showDetail && "bg-slate-100 dark:bg-slate-700"
                            )}
                            title="Ver detalhes"
                        >
                            <Info className="w-4 h-4 text-slate-400" />
                        </button>
                        {showDetail && (
                            <>
                                {/* Backdrop: clique fora fecha o popover */}
                                <div className="fixed inset-0 z-40" onClick={() => setShowDetail(false)} />
                                <div className="absolute right-0 top-full mt-2 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs p-3 rounded-lg shadow-2xl z-50">
                                    {detailTitle && (
                                        <div className="font-semibold mb-2 text-slate-800 dark:text-slate-100">{detailTitle}</div>
                                    )}
                                    {detail}
                                </div>
                            </>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
