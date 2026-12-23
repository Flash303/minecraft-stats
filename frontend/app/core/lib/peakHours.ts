import type { HourlyAverage } from "@/core/lib/api"

export const HOURS_PER_DAY = 24

/**
 * Average players indexed by local hour, from the UTC hours of the API.
 * Returns null until every hour of the day has data: a peak found on a
 * partial day would be misleading.
 *
 * @param timezoneOffset `Date#getTimezoneOffset()`, in minutes behind UTC.
 */
export function toLocalHours(averages: readonly HourlyAverage[], timezoneOffset: number): number[] | null {
    if (averages.length < HOURS_PER_DAY) return null

    const shift = Math.round(-timezoneOffset / 60)
    const players = new Array<number>(HOURS_PER_DAY).fill(0)
    for (const { hour, average_players } of averages) {
        players[(hour + shift + HOURS_PER_DAY) % HOURS_PER_DAY] = average_players
    }
    return players
}

export function formatHourSlot(hour: number): string {
    return `${formatHour(hour)} - ${formatHour((hour + 1) % HOURS_PER_DAY)}`
}

export function formatHour(hour: number): string {
    return `${String(hour).padStart(2, "0")}:00`
}
