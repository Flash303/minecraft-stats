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
                "inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap",
                growth === 0 && "text-muted-foreground",
                growth > 0 && "text-success",
                growth < 0 && "text-destructive",
                className
            )}
        >
            {growth > 0 && <TrendingUp aria-hidden="true" className="h-3 w-3" />}
            {growth < 0 && <TrendingDown aria-hidden="true" className="h-3 w-3" />}
            {formatGrowth(language, growth)}
            <span className="font-medium text-muted-foreground">{t("common.days30")}</span>
        </span>
    )
}
