import { addDays, differenceInCalendarDays } from "date-fns"

/** Time window in unix seconds, like record timestamps. */
export interface TimeWindow {
    from: number
    to: number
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
