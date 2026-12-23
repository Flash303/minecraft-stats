import { Users, TrendingUp, TrendingDown } from "lucide-react"
import { formatNumber } from "@/core/lib/utils"

interface StatsSectionProps {
    stats: {
        max: number
        min: number
        avg: number
    }
    /** Dates shown in the title, to tell compared periods apart. */
    period?: string
    language: string | null | undefined
    t: (key: string) => string
}

export function StatsSection({ stats, period, language, t }: StatsSectionProps) {
    return (
        <div className="flex flex-col gap-4">
            <h3 className="text-base font-semibold text-muted-foreground flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                {t("common.stats.title")}{period && ` (${period})`}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-card/50 border border-border/80 rounded-xl p-5 flex flex-col gap-1 shadow-sm backdrop-blur-sm hover:shadow-md transition-all duration-300">
                    <span className="text-xs text-muted-foreground uppercase font-bold tracking-wider">{t("common.stats.average")}</span>
                    <div className="flex items-center justify-between mt-1">
                        <span className="text-3xl font-extrabold text-foreground">{formatNumber(language, stats.avg)}</span>
                        <TrendingUp className="h-5 w-5 text-primary/80 opacity-80" />
                    </div>
                </div>
                <div className="bg-card/50 border border-border/80 rounded-xl p-5 flex flex-col gap-1 shadow-sm backdrop-blur-sm hover:shadow-md transition-all duration-300 text-success">
                    <span className="text-xs text-muted-foreground uppercase font-bold tracking-wider">{t("common.stats.max")}</span>
                    <div className="flex items-center justify-between mt-1">
                        <span className="text-3xl font-extrabold">{formatNumber(language, stats.max)}</span>
                        <TrendingUp className="h-5 w-5 opacity-80" />
                    </div>
                </div>
                <div className="bg-card/50 border border-border/80 rounded-xl p-5 flex flex-col gap-1 shadow-sm backdrop-blur-sm hover:shadow-md transition-all duration-300 text-destructive">
                    <span className="text-xs text-muted-foreground uppercase font-bold tracking-wider">{t("common.stats.min")}</span>
                    <div className="flex items-center justify-between mt-1">
                        <span className="text-3xl font-extrabold">{formatNumber(language, stats.min)}</span>
                        <TrendingDown className="h-5 w-5 opacity-80" />
                    </div>
                </div>
            </div>
        </div>
    )
}
