import { DAY_MS, HOUR_MS, MINUTE_MS, SECOND_MS, WEEK_MS } from "@/core/lib/time"

/** What Le Pic can express about a server, always for a reason found in its data. */
export type ServerMood = "asleep" | "new" | "record" | "surprised" | "sleepy" | "happy" | "worried" | "calm"

/** Below this share of the busiest moment, the place looks empty. */
const QUIET_LEVEL = 0.4
/** Growth over 30 days, in percent. A slight dip is still "stable". */
const HAPPY_GROWTH = 1
const WORRIED_GROWTH = -5
/** A rush: half as many players again within an hour, and enough of them to matter. */
const RUSH_RATIO = 1.5
const RUSH_MIN_PLAYERS = 30

interface ServerActivity {
    isOnline: boolean
    players: number
    /** Highest count of the displayed period, unknown until the chart is loaded. */
    periodMax: number | undefined
    growth30d: number | null | undefined
    /** Unix seconds. */
    peakDate: number | null | undefined
    /** Unix seconds. */
    registeredDate: number | null | undefined
    /** Player counts of the displayed period, dates in unix seconds. */
    records: { date: number; value: number }[]
    now: number
}

/** The most telling mood wins, from the rarest to the most common. */
export function getServerMood(activity: ServerActivity): ServerMood {
    const { isOnline, players, periodMax, growth30d, peakDate, registeredDate, records, now } = activity

    if (!isOnline) return "asleep"
    if (registeredDate && now - registeredDate * SECOND_MS < WEEK_MS) return "new"
    if (peakDate && now - peakDate * SECOND_MS < DAY_MS) return "record"
    if (isRushing(records, players, now)) return "surprised"
    if (periodMax && players / periodMax < QUIET_LEVEL) return "sleepy"
    if (growth30d != null && growth30d >= HAPPY_GROWTH) return "happy"
    if (growth30d != null && growth30d <= WORRIED_GROWTH) return "worried"
    return "calm"
}

/** Compares the current count with the average of about an hour ago. */
function isRushing(records: ServerActivity["records"], players: number, now: number): boolean {
    const anHourAgo = records.filter(({ date }) => Math.abs(now - HOUR_MS - date * SECOND_MS) <= 15 * MINUTE_MS)
    if (anHourAgo.length === 0) return false
    const average = anHourAgo.reduce((sum, { value }) => sum + value, 0) / anHourAgo.length
    return players >= average * RUSH_RATIO && players - average >= RUSH_MIN_PLAYERS
}
