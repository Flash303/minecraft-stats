import { addDays, differenceInCalendarDays, isSameDay, startOfDay } from "date-fns"
import { SECOND_MS } from "@/core/lib/time"

/** Time window in unix seconds, like record timestamps. */
export interface TimeWindow {
    from: number
    to: number
}

export interface DateRange {
    from: Date | undefined
    to?: Date | undefined
}

/** Selected range value meaning "use the custom range". */
export const CUSTOM_RANGE = -1

const LAST_SECOND_OF_DAY = 86_399

/** Window covered by the selected range, or null while the custom range is incomplete. */
export function resolveWindow(rangeMs: number, customRange: DateRange | undefined, nowMs: number): TimeWindow | null {
    if (rangeMs === CUSTOM_RANGE) {
        if (!customRange?.from || !customRange.to) return null
        return {
            from: Math.floor(customRange.from.getTime() / 1000),
            to: Math.floor(customRange.to.getTime() / 1000) + LAST_SECOND_OF_DAY
        }
    }
    const to = Math.floor(nowMs / 1000)
    return { from: to - Math.floor(rangeMs / 1000), to }
}

/** Custom range covering the local day of a date (unix seconds). */
export function dayRange(date: number): { from: Date; to: Date } {
    const day = startOfDay(date * SECOND_MS)
    return { from: day, to: day }
}

export function isDayRange(range: DateRange | undefined, date: number): boolean {
    const day = date * SECOND_MS
    return !!range?.from && !!range.to && isSameDay(range.from, day) && isSameDay(range.to, day)
}

/**
 * Moves a window so that it starts on `day`, keeping its local times of day.
 * Both bounds move by whole calendar days, so a DST change inside the target
 * window never spills it over an extra day.
 */
export function shiftWindowToDay(window: TimeWindow, day: Date): TimeWindow {
    const start = new Date(window.from * 1000)
    const offset = differenceInCalendarDays(day, start)
    const shift = (seconds: number) =>
        Math.floor(addDays(new Date(seconds * 1000), offset).getTime() / 1000)
    return { from: shift(window.from), to: shift(window.to) }
}

/**
 * Whether the window moved to `day` is a usable comparison: a different
 * period that does not extend past today.
 */
export function canCompareFromDay(window: TimeWindow, day: Date, now: Date): boolean {
    const offset = differenceInCalendarDays(day, new Date(window.from * 1000))
    if (offset === 0) return false
    return differenceInCalendarDays(addDays(new Date(window.to * 1000), offset), now) <= 0
}

/** Orders two picked days into a range, whichever was clicked first. */
export function orderDays(a: Date, b: Date): { from: Date; to: Date } {
    return a <= b ? { from: a, to: b } : { from: b, to: a }
}

/** Human readable period; a single date when it starts and ends the same day. */
export function formatPeriod(from: Date, to: Date, language: string): string {
    const locale = language === "fr" ? "fr-FR" : "en-US"
    const format = (date: Date) =>
        date.toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric" })
    const start = format(from)
    const end = format(to)
    return start === end ? start : `${start} - ${end}`
}

export function formatWindow(window: TimeWindow, language: string): string {
    return formatPeriod(new Date(window.from * 1000), new Date(window.to * 1000), language)
}
