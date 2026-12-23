import { Clock } from "lucide-react"
import { formatHour, formatHourSlot } from "@/core/lib/peakHours"
import { cn, formatNumber } from "@/core/lib/utils"
import { usePeakHours } from "@/pages/server-detail/hooks/usePeakHours"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/components/tooltip"

const HOURS_BETWEEN_LABELS = 3

interface PeakHoursSectionProps {
    serverId: number
    language: string | null | undefined
    t: (key: string, replacements?: Record<string, string>) => string
}

export function PeakHoursSection({ serverId, language, t }: PeakHoursSectionProps) {
    const players = usePeakHours(serverId)
    if (!players) return null

    const peak = Math.max(...players)
    if (peak === 0) return null
    const peakHour = players.indexOf(peak)

    return (
        <div className="flex flex-col gap-4">
            <h3 className="text-base font-semibold text-muted-foreground flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary" />
                {t("serverDetail.peakHours.title")}
            </h3>
            <div className="bg-card/50 border border-border/80 rounded-xl p-5 flex flex-col gap-4 shadow-sm backdrop-blur-sm">
                <div className="flex flex-col gap-1">
                    <p className="font-semibold text-foreground">
                        {t("serverDetail.peakHours.summary", {
                            hours: formatHourSlot(peakHour),
                            players: formatNumber(language, peak)
                        })}
                    </p>
                    <p className="text-xs text-muted-foreground">{t("serverDetail.peakHours.hint")}</p>
                </div>
                <ol dir="ltr" className="flex gap-0.5">
                    {players.map((value, hour) => (
                        <li key={hour} className="flex min-w-0 flex-1 flex-col gap-1">
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <div
                                        role="img"
                                        aria-label={`${formatHourSlot(hour)}: ${formatNumber(language, value)} ${t("common.players")}`}
                                        className="group flex h-32 items-end border-b border-border"
                                    >
                                        <div
                                            className={cn(
                                                "w-full rounded-t transition-colors",
                                                hour === peakHour ? "bg-primary" : "bg-primary/30 group-hover:bg-primary/60"
                                            )}
                                            style={{ height: `${(value / peak) * 100}%` }}
                                        />
                                    </div>
                                </TooltipTrigger>
                                <TooltipContent>
                                    {formatHourSlot(hour)} · {formatNumber(language, value)} {t("common.players")}
                                </TooltipContent>
                            </Tooltip>
                            <span aria-hidden="true" className="h-4 text-2xs whitespace-nowrap text-muted-foreground">
                                {hour % HOURS_BETWEEN_LABELS === 0 && formatHour(hour)}
                            </span>
                        </li>
                    ))}
                </ol>
            </div>
        </div>
    )
}
