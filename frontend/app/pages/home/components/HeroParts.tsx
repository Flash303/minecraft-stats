import { useLanguage } from "@/core/contexts/LanguageContext"
import { cn } from "@/core/lib/utils"
import type { HeroTotals } from "@/pages/home/hooks/useHeroTotals"
import { Button } from "@/ui/components/button"
import { RollingNumber } from "@/ui/components/RollingNumber"

export function HeroTitle() {
    const { t } = useLanguage()
    return (
        <h1 className="text-4xl leading-[1.05] font-extrabold tracking-tight text-balance text-foreground sm:text-5xl lg:text-6xl">
            {t("hero.title1")} <span className="text-chart-1">{t("hero.title2")}</span>
        </h1>
    )
}

function scrollToList() {
    document.getElementById("server-list-section")?.scrollIntoView({ behavior: "smooth", block: "start" })
}

/** On a phone only the first sentence shows, to keep the drawing above the fold. */
export function HeroDescription() {
    const { t } = useLanguage()
    const description = t("hero.description")
    const end = description.search(/[.。]/) + 1
    return (
        <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
            {description.slice(0, end)}
            <span className="max-sm:hidden">{description.slice(end)}</span>
        </p>
    )
}

export function HeroAction() {
    const { t } = useLanguage()
    return (
        <Button size="lg" onClick={scrollToList} className="cursor-pointer">
            {t("hero.cta")}
        </Button>
    )
}

interface HeroStatsProps {
    totals: HeroTotals
    className?: string
}

export function HeroStats({ totals, className }: HeroStatsProps) {
    const { t } = useLanguage()
    return (
        <dl className={cn("grid grid-flow-col justify-between gap-x-3 sm:flex sm:justify-start sm:flex-wrap sm:gap-x-10 sm:gap-y-5", className)}>
            <HeroStat label={t("hero.stats.servers")} value={totals.servers} />
            <HeroStat label={t("hero.stats.online")} value={totals.online} isLive />
        </dl>
    )
}

function HeroStat({ label, value, isLive = false }: { label: string; value: number; isLive?: boolean }) {
    return (
        <div className="flex flex-col-reverse justify-end">
            <dt className="text-xs text-muted-foreground sm:text-sm">
                {isLive && <LiveDot className="mr-2 max-sm:hidden" />}
                {label}
            </dt>
            <dd className="font-display text-2xl font-extrabold text-foreground tabular-nums sm:text-3xl">
                {isLive && <LiveDot className="mr-1.5 align-middle sm:hidden" />}
                <RollingNumber value={value} rollIn />
            </dd>
        </div>
    )
}

function LiveDot({ className }: { className?: string }) {
    return <span aria-hidden="true" className={cn("inline-block size-2 rounded-full bg-success motion-safe:animate-pulse", className)} />
}
