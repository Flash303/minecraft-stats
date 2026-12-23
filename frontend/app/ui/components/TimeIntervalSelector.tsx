import { useState } from "react"
import { Calendar as CalendarIcon, Check, ChevronDown, ChevronLeft } from "lucide-react"
import { fr, enUS } from "date-fns/locale"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue
} from "@/ui/components/select"
import { Button } from "@/ui/components/button"
import { Calendar } from "@/ui/components/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/components/popover"
import { useLanguage } from "@/core/contexts/LanguageContext"
import { useMediaQuery } from "@/core/hooks/useMediaQuery"
import { formatPeriod, orderDays } from "@/core/lib/period"
import { cn } from "@/core/lib/utils"

export type DateRange = {
    from: Date | undefined
    to?: Date | undefined
}

/** `selectedRange` value meaning "use `customRange`". */
const CUSTOM_RANGE = -1

interface TimeIntervalSelectorProps {
    selectedRange: number
    setSelectedRange: (v: number) => void
    selectedInterval: number
    setSelectedInterval: (v: number) => void
    customRange: DateRange | undefined
    setCustomRange: (v: DateRange | undefined) => void
    timeRanges: Array<{ value: number; label: string }>
    intervals: Array<{ value: number; label: string }>
    containerClassName?: string
    triggerClassName?: string
    t: (key: string) => string
}

export function TimeIntervalSelector({
    selectedRange,
    setSelectedRange,
    selectedInterval,
    setSelectedInterval,
    customRange,
    setCustomRange,
    timeRanges,
    intervals,
    containerClassName,
    triggerClassName,
    t
}: TimeIntervalSelectorProps) {
    return (
        <div className={cn("flex flex-col md:flex-row items-stretch md:items-center gap-2", containerClassName)}>
            <PeriodPicker
                selectedRange={selectedRange}
                setSelectedRange={setSelectedRange}
                customRange={customRange}
                setCustomRange={setCustomRange}
                timeRanges={timeRanges}
                triggerClassName={triggerClassName}
                t={t}
            />
            <Select
                value={String(selectedInterval)}
                onValueChange={(v: string) => setSelectedInterval(Number(v))}
            >
                <SelectTrigger className={cn("h-9 w-full md:w-[100px] text-xs bg-background/95 backdrop-blur-sm", triggerClassName)}>
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    {intervals.map((i) => (
                        <SelectItem
                            key={i.value}
                            value={String(i.value)}
                            className="text-xs"
                        >
                            {i.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    )
}

type PeriodPickerProps = Pick<
    TimeIntervalSelectorProps,
    "selectedRange" | "setSelectedRange" | "customRange" | "setCustomRange" | "timeRanges" | "triggerClassName" | "t"
>

/** Preset periods and the custom range calendar in a single popover. */
function PeriodPicker({
    selectedRange,
    setSelectedRange,
    customRange,
    setCustomRange,
    timeRanges,
    triggerClassName,
    t
}: PeriodPickerProps) {
    const { language } = useLanguage()
    const isDesktop = useMediaQuery("(min-width: 768px)")
    const [open, setOpen] = useState(false)
    const [showCalendar, setShowCalendar] = useState(false)

    const isCustom = selectedRange === CUSTOM_RANGE
    const label =
        isCustom && customRange?.from && customRange.to
            ? formatPeriod(customRange.from, customRange.to, language)
            : timeRanges.find((r) => r.value === selectedRange)?.label

    const handleOpenChange = (next: boolean) => {
        // Reopening lands directly on the calendar when a custom range is active.
        if (next) setShowCalendar(isCustom)
        setOpen(next)
    }

    return (
        <Popover open={open} onOpenChange={handleOpenChange}>
            <PopoverTrigger asChild>
                <Button
                    variant="outline"
                    className={cn(
                        "h-9 w-full md:w-auto md:min-w-[160px] justify-between gap-2 px-3 text-xs font-normal bg-background/95 backdrop-blur-sm",
                        triggerClassName
                    )}
                >
                    <span className="flex items-center gap-2">
                        {isCustom && <CalendarIcon className="size-4 text-muted-foreground" />}
                        {label}
                    </span>
                    <ChevronDown className="size-4 opacity-50" />
                </Button>
            </PopoverTrigger>
            <PopoverContent
                align="end"
                collisionPadding={8}
                className="flex w-auto max-h-(--radix-popover-content-available-height) max-w-[calc(100vw-1rem)] flex-row-reverse overflow-auto p-0"
            >
                {/* On small screens the calendar replaces the list instead of sitting beside it. */}
                {(isDesktop || !showCalendar) && (
                    <div className="flex min-w-[160px] flex-col gap-0.5 p-1">
                        {timeRanges.map((r) => (
                            <PeriodOption
                                key={r.value}
                                label={r.label}
                                selected={r.value === selectedRange}
                                onClick={() => {
                                    setSelectedRange(r.value)
                                    setOpen(false)
                                }}
                            />
                        ))}
                        <PeriodOption
                            label={t("serverDetail.custom")}
                            selected={isCustom}
                            expanded={showCalendar}
                            onClick={() => setShowCalendar(true)}
                        />
                    </div>
                )}
                {showCalendar && (
                    <div className="md:border-r">
                        {!isDesktop && (
                            <Button
                                variant="ghost"
                                size="sm"
                                className="m-1 text-xs"
                                onClick={() => setShowCalendar(false)}
                            >
                                <ChevronLeft className="size-4" />
                                {t("common.back")}
                            </Button>
                        )}
                        <RangeCalendar
                            value={customRange}
                            numberOfMonths={isDesktop ? 2 : 1}
                            hint={t("serverDetail.selectCustomRange")}
                            onComplete={(range) => {
                                setCustomRange(range)
                                setSelectedRange(CUSTOM_RANGE)
                                setOpen(false)
                            }}
                        />
                    </div>
                )}
            </PopoverContent>
        </Popover>
    )
}

interface PeriodOptionProps {
    label: string
    selected: boolean
    expanded?: boolean
    onClick: () => void
}

function PeriodOption({ label, selected, expanded, onClick }: PeriodOptionProps) {
    return (
        <button
            type="button"
            aria-pressed={selected}
            aria-expanded={expanded}
            onClick={onClick}
            className={cn(
                "flex w-full items-center justify-between gap-3 rounded-sm px-2 py-1.5 text-left text-xs outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground",
                expanded && "bg-accent text-accent-foreground"
            )}
        >
            {label}
            {selected && <Check className="size-4 shrink-0" />}
        </button>
    )
}

interface RangeCalendarProps {
    value: DateRange | undefined
    numberOfMonths: number
    hint: string
    onComplete: (range: { from: Date; to: Date }) => void
}

/**
 * Two-click range selection: the first click always starts a new range, the
 * second one completes it. Nothing is reported before that, so a half-picked
 * range never reaches the chart.
 */
function RangeCalendar({ value, numberOfMonths, hint, onComplete }: RangeCalendarProps) {
    const { language } = useLanguage()
    const [start, setStart] = useState<Date | undefined>()
    const [hovered, setHovered] = useState<Date | undefined>()
    const today = new Date()

    return (
        <div>
            <Calendar
                mode="range"
                autoFocus
                className="mx-auto"
                // With two months, keep the most recent one on the right.
                defaultMonth={value?.from ?? new Date(today.getFullYear(), today.getMonth() - numberOfMonths + 1)}
                endMonth={today}
                selected={start ? orderDays(start, hovered ?? start) : value}
                onSelect={(_range, day) => {
                    setHovered(day)
                    if (start) onComplete(orderDays(start, day))
                    else setStart(day)
                }}
                onDayMouseEnter={(day, modifiers) => {
                    if (!modifiers.disabled) setHovered(day)
                }}
                onDayFocus={(day) => setHovered(day)}
                numberOfMonths={numberOfMonths}
                disabled={{ after: today }}
                locale={language === "fr" ? fr : enUS}
            />
            <p className="border-t px-3 py-2 text-center text-xs text-muted-foreground">{hint}</p>
        </div>
    )
}
