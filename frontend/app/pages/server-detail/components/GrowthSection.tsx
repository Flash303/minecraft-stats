import { TrendingDown, TrendingUp } from "lucide-react"
import { cn, formatGrowth } from "@/core/lib/utils"

interface GrowthSectionProps {
    growth7d: number | null | undefined
    growth30d: number | null | undefined
    language: string | null | undefined
    t: (key: string, replacements?: Record<string, string>) => string
}

export function GrowthSection({ growth7d, growth30d, language, t }: GrowthSectionProps) {
    if (growth7d == null && growth30d == null) return null

    const periods = [
        { days: "7", label: t("serverDetail.last7Days"), growth: growth7d },
        { days: "30", label: t("serverDetail.last30Days"), growth: growth30d }
    ]

    return (
        <div className="flex flex-col gap-4">
            <h3 className="text-xl font-bold tracking-tight text-foreground">
                {t("serverDetail.growth.title")}
            </h3>
            <div className="grid grid-cols-2 divide-x rounded-2xl border bg-card shadow-card">
                {periods.map(({ days, label, growth }) => (
                    <div key={days} className="flex min-w-0 flex-col gap-1 p-5">
                        <span className="text-sm text-muted-foreground">{label}</span>
                        {growth == null ? (
                            <span className="mt-1 text-sm text-muted-foreground">{t("serverDetail.growth.notEnoughData")}</span>
                        ) : (
                            <>
                                <span
                                    className={cn(
                                        "flex items-center gap-2 font-display text-2xl font-extrabold tabular-nums sm:text-3xl",
                                        growth > 0 && "text-success",
                                        growth < 0 && "text-destructive"
                                    )}
                                >
                                    <span dir="ltr">{formatGrowth(language, growth)}</span>
                                    {growth > 0 && <TrendingUp aria-hidden="true" className="h-5 w-5 opacity-80" />}
                                    {growth < 0 && <TrendingDown aria-hidden="true" className="h-5 w-5 opacity-80" />}
                                </span>
                                <span className="text-xs text-muted-foreground">{t("serverDetail.growth.comparedTo", { days })}</span>
                            </>
                        )}
                    </div>
                ))}
            </div>
        </div>
    )
}
