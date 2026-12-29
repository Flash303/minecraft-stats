import { useState } from "react"
import { useLanguage } from "@/core/contexts/LanguageContext"
import type { Server } from "@/core/lib/api"
import { getServerMood } from "@/core/lib/taupi-mood"
import { HOUR_MS, SECOND_MS } from "@/core/lib/time"
import { formatGrowth, formatNumber } from "@/core/lib/utils"
import { Taupi } from "@/ui/components/Taupi"
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/components/popover"

interface TaupiStatusProps {
    server: Server
    /** Highest count of the displayed period, unknown until the chart is loaded. */
    periodMax: number | undefined
    records: { date: number; value: number }[]
}

/** Taupi of a server, with a bubble that says why it looks like this. */
export function TaupiStatus({ server, periodMax, records }: TaupiStatusProps) {
    const { t, language } = useLanguage()
    const [isOpen, setIsOpen] = useState(false)
    const [openedAt] = useState(() => Date.now())

    const isOnline = server.last_status === "online"
    const players = server.last_connected ?? 0
    // The last record rather than the clock: the tab may stay open for hours.
    const lastRecordAt = (records.at(-1)?.date ?? 0) * SECOND_MS
    // A past period says nothing about how the server is doing now.
    const isCurrentPeriod = lastRecordAt > openedAt - HOUR_MS
    const currentMax = isCurrentPeriod ? periodMax : undefined
    const level = currentMax ? players / currentMax : undefined
    const mood = getServerMood({
        isOnline,
        players,
        periodMax: currentMax,
        growth30d: server.growth_30d,
        peakDate: server.peak_date,
        registeredDate: server.registered_date,
        records,
        now: isCurrentPeriod ? lastRecordAt : openedAt,
    })
    // Without growth data, nothing says that the server is stable.
    const isUnexplained = mood === "calm" && server.growth_30d == null

    return (
        <Popover open={isOpen} onOpenChange={setIsOpen}>
            <PopoverTrigger
                aria-label={t("serverDetail.taupi.label")}
                className="relative -m-1 shrink-0 cursor-pointer rounded-xl p-1 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                onPointerEnter={(event) => event.pointerType === "mouse" && setIsOpen(true)}
                onPointerLeave={(event) => event.pointerType === "mouse" && setIsOpen(false)}
                // The mouse already opened it: a click must not close it.
                onClick={(event) => (event.nativeEvent as PointerEvent).pointerType === "mouse" && event.preventDefault()}
            >
                <Taupi mood={mood} level={level} isActive={isOpen} className="w-16" />
                <span
                    aria-hidden="true"
                    className="absolute -top-0.5 right-0 flex size-4.5 items-center justify-center rounded-full border bg-card text-[11px] leading-none font-bold text-foreground"
                >
                    ?
                </span>
            </PopoverTrigger>
            <PopoverContent
                side="top"
                align="start"
                sideOffset={8}
                className="flex w-auto max-w-72 flex-col gap-0.5 px-4 py-3 text-sm"
                onOpenAutoFocus={(event) => event.preventDefault()}
            >
                <p className="font-bold text-foreground">{t(`serverDetail.taupi.${mood}.title`)}</p>
                <p className="text-muted-foreground">
                    {isUnexplained
                        ? t("serverDetail.growth.notEnoughData")
                        : t(`serverDetail.taupi.${mood}.reason`, {
                              growth: formatGrowth(language, server.growth_30d ?? 0),
                              peak: formatNumber(language, server.peak_players ?? 0),
                          })}
                </p>
            </PopoverContent>
        </Popover>
    )
}
