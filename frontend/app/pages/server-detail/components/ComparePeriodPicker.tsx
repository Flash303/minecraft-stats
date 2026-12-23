import { useState } from "react"
import { ArrowLeftRight, Loader2, X } from "lucide-react"
import { fr, enUS } from "date-fns/locale"
import { Button } from "@/ui/components/button"
import { Calendar } from "@/ui/components/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/components/popover"
import { useLanguage } from "@/core/contexts/LanguageContext"
import { useMediaQuery } from "@/core/hooks/useMediaQuery"
import { canCompareFromDay, formatWindow, shiftWindowToDay, type TimeWindow } from "@/core/lib/period"

interface ComparePeriodPickerProps {
    /** Period currently displayed on the chart. */
    period: TimeWindow
    /** Active comparison period, if any. */
    comparedWindow: TimeWindow | undefined
    isLoading: boolean
    onSelectDay: (day: Date | undefined) => void
    t: (key: string) => string
}

/** Picks the first day of a comparison period lasting as long as `period`. */
export function ComparePeriodPicker({ period, comparedWindow, isLoading, onSelectDay, t }: ComparePeriodPickerProps) {
    const { language } = useLanguage()
    const isDesktop = useMediaQuery("(min-width: 768px)")
    const [open, setOpen] = useState(false)

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <div className="flex w-full items-center gap-1 md:w-auto">
                <PopoverTrigger asChild>
                    <Button
                        variant="outline"
                        disabled={period.from === 0}
                        title={t("serverDetail.comparePeriod")}
                        className="h-9 min-w-0 flex-1 justify-start gap-2 px-3 text-xs font-normal bg-background/95 backdrop-blur-sm"
                    >
                        {isLoading ? (
                            <Loader2 className="size-4 animate-spin text-warning" />
                        ) : (
                            <ArrowLeftRight className={comparedWindow ? "size-4 text-warning" : "size-4 text-muted-foreground"} />
                        )}
                        <span className="truncate">
                            {comparedWindow ? formatWindow(comparedWindow, language) : t("common.compare")}
                        </span>
                    </Button>
                </PopoverTrigger>
                {comparedWindow && (
                    <Button
                        variant="ghost"
                        size="icon"
                        className="size-9 shrink-0"
                        aria-label={t("common.remove")}
                        title={t("common.remove")}
                        onClick={() => onSelectDay(undefined)}
                    >
                        <X className="size-4" />
                    </Button>
                )}
            </div>
            <PopoverContent
                align="end"
                collisionPadding={8}
                className="w-auto max-h-(--radix-popover-content-available-height) max-w-[calc(100vw-1rem)] overflow-auto p-0"
            >
                <p className="border-b px-3 py-2 text-sm font-medium">{t("serverDetail.comparePeriod")}</p>
                <CompareCalendar
                    period={period}
                    comparedWindow={comparedWindow}
                    numberOfMonths={isDesktop ? 2 : 1}
                    onSelectDay={(day) => {
                        onSelectDay(day)
                        setOpen(false)
                    }}
                />
                <p className="border-t px-3 py-2 text-center text-xs text-muted-foreground">
                    {t("serverDetail.comparePeriodHint")}
                </p>
            </PopoverContent>
        </Popover>
    )
}

interface CompareCalendarProps {
    period: TimeWindow
    comparedWindow: TimeWindow | undefined
    numberOfMonths: number
    onSelectDay: (day: Date) => void
}

/** Hovering or focusing a day previews the whole period it would start. */
function CompareCalendar({ period, comparedWindow, numberOfMonths, onSelectDay }: CompareCalendarProps) {
    const { language } = useLanguage()
    const [hovered, setHovered] = useState<Date | undefined>()
    const today = new Date()

    const preview = hovered ? shiftWindowToDay(period, hovered) : comparedWindow
    const shownFrom = new Date((comparedWindow ?? period).from * 1000)

    return (
        <Calendar
            mode="range"
            autoFocus
            className="mx-auto"
            // With two months, show the month before the reference period too.
            defaultMonth={new Date(shownFrom.getFullYear(), shownFrom.getMonth() - numberOfMonths + 1)}
            endMonth={today}
            selected={preview && { from: new Date(preview.from * 1000), to: new Date(preview.to * 1000) }}
            onSelect={(_range, day) => onSelectDay(day)}
            onDayMouseEnter={(day, modifiers) => setHovered(modifiers.disabled ? undefined : day)}
            onDayFocus={(day) => setHovered(day)}
            numberOfMonths={numberOfMonths}
            disabled={(day) => !canCompareFromDay(period, day, today)}
            locale={language === "fr" ? fr : enUS}
        />
    )
}
