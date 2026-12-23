import { TrendingDown, TrendingUp } from "lucide-react"
import { useLanguage } from "@/core/contexts/LanguageContext"
import { cn, formatGrowth } from "@/core/lib/utils"

interface GrowthBadgeProps {
    growth: number | null | undefined
    className?: string
}

export function GrowthBadge({ growth, className }: GrowthBadgeProps) {
    const { t, language } = useLanguage()

    if (growth == null) return null

    return (
        <span
            dir="ltr"
            title={t("common.growth30d")}
            className={cn(
                "inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-2xs font-semibold shadow-xs whitespace-nowrap",
                growth === 0 && "border-border/50 bg-muted/50 text-muted-foreground",
                growth > 0 && "border-success/20 bg-success/10 text-success",
                growth < 0 && "border-destructive/20 bg-destructive/10 text-destructive",
                className
            )}
        >
            {growth > 0 && <TrendingUp aria-hidden="true" className="h-3 w-3" />}
            {growth < 0 && <TrendingDown aria-hidden="true" className="h-3 w-3" />}
            {formatGrowth(language, growth)}
            <span className="font-medium opacity-70">{t("common.days30")}</span>
        </span>
    )
}
