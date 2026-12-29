import { ArrowLeft, CalendarSearch, Trophy } from "lucide-react"
import { MINUTE_MS, SECOND_MS } from "@/core/lib/time"
import { formatDate, formatNumber } from "@/core/lib/utils"
import { Button } from "@/ui/components/button"
import { ClientOnly } from "@/ui/components/ClientOnly"

interface RecordSectionProps {
    players: number
    /** Unix seconds. */
    date: number
    /** Whether the chart currently shows the day of the record. */
    isShown: boolean
    onShow: () => void
    onBack: () => void
    language: string
    t: (key: string) => string
}

/** All-time player record, with a shortcut to its day on the chart. */
export function RecordSection({ players, date, isShown, onShow, onBack, language, t }: RecordSectionProps) {
    return (
        <section className="flex flex-wrap items-center gap-x-4 gap-y-5 rounded-2xl border bg-card p-5 shadow-card">
            <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Trophy className="size-6" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
                <h3 className="font-sans text-sm text-muted-foreground">{t("serverDetail.record.title")}</h3>
                <p className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                    <span className="font-display text-3xl font-extrabold text-foreground tabular-nums">
                        {formatNumber(language, players)}
                    </span>
                    <span className="text-sm text-muted-foreground">
                        {/* The server does not know the visitor's time zone, which can change the day. */}
                        <ClientOnly fallback={formatDate(date * SECOND_MS, language)}>
                            <LocalDateTime date={date} language={language} />
                        </ClientOnly>
                    </span>
                </p>
            </div>
            <Button variant="outline" className="h-11 w-full sm:w-auto" onClick={isShown ? onBack : onShow}>
                {isShown ? <ArrowLeft className="rtl:rotate-180" /> : <CalendarSearch />}
                {t(isShown ? "common.back" : "serverDetail.record.view")}
            </Button>
        </section>
    )
}

function LocalDateTime({ date, language }: { date: number; language: string }) {
    const local = new Date(date * SECOND_MS)
    // `formatDate` reads UTC: shift the date to get the visitor's day.
    const day = formatDate(local.getTime() - local.getTimezoneOffset() * MINUTE_MS, language)
    const time = local.toLocaleTimeString(language === "fr" ? "fr-FR" : "en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: language !== "fr"
    })
    return <>{day} · <bdi>{time}</bdi></>
}
