import { cn, formatNumber } from "@/core/lib/utils"

interface StatsSectionProps {
    /** Undefined while loading: the cards keep their place. */
    stats: {
        max: number
        min: number
        avg: number
    } | undefined
    /** Dates shown in the title, to tell compared periods apart. */
    period?: string
    language: string | null | undefined
    t: (key: string) => string
}

export function StatsSection({ stats, period, language, t }: StatsSectionProps) {
    const figures = [
        { label: t("common.stats.average"), value: stats?.avg, dot: "bg-primary" },
        { label: t("common.stats.max"), value: stats?.max, dot: "bg-success" },
        { label: t("common.stats.min"), value: stats?.min, dot: "bg-destructive" }
    ]

    return (
        <div className="flex flex-col gap-4">
            <h3 className="text-xl font-bold tracking-tight text-foreground">
                {t("common.stats.title")}{period && ` (${period})`}
            </h3>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {figures.map(({ label, value, dot }) => (
                    <div key={label} className="flex flex-col gap-1 rounded-2xl border bg-card shadow-card p-5">
                        <dt className="flex items-center gap-2 text-sm text-muted-foreground">
                            <span aria-hidden="true" className={cn("size-2 rounded-full", dot)} />
                            {label}
                        </dt>
                        <dd className="font-display text-3xl font-extrabold text-foreground tabular-nums">
                            {value === undefined ? <span className="invisible">0</span> : formatNumber(language, value)}
                        </dd>
                    </div>
                ))}
            </dl>
        </div>
    )
}
