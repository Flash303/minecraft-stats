import type uPlot from "uplot"
import type { Server } from "./api"
import {
    RANGE_1H_MS,
    RANGE_6H_MS,
    RANGE_24H_MS,
    RANGE_7D_MS,
    RANGE_30D_MS,
    RANGE_60D_MS,
    INTERVAL_10S_MS,
    INTERVAL_1M_MS,
    INTERVAL_5M_MS,
    INTERVAL_30M_MS,
    INTERVAL_1H_MS,
} from "./time"

interface PlayerDataPoint {
    date: number
    value: number
}

const MAX_GAP_SECONDS = 30 * 60
const GAP_MULTIPLIER = 2
/** Servers are pinged every 8 seconds or so: one or two missed pings are not a gap. */
const MIN_GAP_SECONDS = 30

/**
 * Averages records (unix seconds) into fixed-size time buckets, sorted by date.
 */
export function averageByInterval(records: PlayerDataPoint[], intervalMs: number): PlayerDataPoint[] {
    const intervalSec = intervalMs / 1000
    const buckets = new Map<number, { sum: number; count: number }>()

    for (const record of records) {
        const bucketTime = Math.floor(record.date / intervalSec) * intervalSec
        const bucket = buckets.get(bucketTime)
        if (bucket) {
            bucket.sum += record.value
            bucket.count += 1
        } else {
            buckets.set(bucketTime, { sum: record.value, count: 1 })
        }
    }

    return Array.from(buckets, ([date, b]) => ({ date, value: Math.round(b.sum / b.count) }))
        .sort((a, b) => a.date - b.date)
}

/**
 * Max, min and average of the records (unix seconds) inside the visible range,
 * or of all of them without one. Null when there is nothing to summarize.
 */
export function computePlayerStats(
    records: PlayerDataPoint[],
    visibleRange?: { min: number; max: number } | null
): { max: number; min: number; avg: number } | null {
    let max = -Infinity
    let min = Infinity
    let sum = 0
    let count = 0

    for (const { date, value } of records) {
        if (visibleRange && (date < visibleRange.min || date > visibleRange.max)) continue
        if (value > max) max = value
        if (value < min) min = value
        sum += value
        count++
    }

    return count === 0 ? null : { max, min, avg: Math.round(sum / count) }
}

/**
 * Transforms records for a single server into uPlot.AlignedData.
 * Injects NULL values to represent gaps in data.
 */
export function prepareSingleChartData(data: PlayerDataPoint[], intervalMs?: number): uPlot.AlignedData {
    if (!data || data.length === 0) return [[], []]

    const sorted = [...data].sort((a, b) => a.date - b.date)

    const timestamps: number[] = []
    const values: (number | null)[] = []

    const gapThreshold = intervalMs
        ? Math.max(MIN_GAP_SECONDS, (intervalMs / 1000) * GAP_MULTIPLIER)
        : MAX_GAP_SECONDS

    for (let i = 0; i < sorted.length; i++) {
        const currentPoint = sorted[i]
        const currentX = currentPoint.date > 1000000000000 ? currentPoint.date / 1000 : currentPoint.date

        if (timestamps.length > 0) {
            const prevX = timestamps[timestamps.length - 1]
            const diff = currentX - prevX

            if (diff > gapThreshold) {
                timestamps.push(prevX + 1)
                values.push(null)
            }
        }

        timestamps.push(currentX)
        values.push(currentPoint.value)
    }

    return [timestamps, values]
}

/**
 * Transforms records for multiple servers into aligned uPlot.AlignedData.
 * Injects NULL values to represent gaps in data and aligns timestamps.
 */
export function prepareMultiChartData(
    selectedServers: Server[],
    recordsMap: { [serverId: number]: PlayerDataPoint[] },
    intervalMs?: number
): uPlot.AlignedData {
    if (selectedServers.length === 0) return [[], []]

    const gapThreshold = intervalMs ? (intervalMs / 1000) * GAP_MULTIPLIER : MAX_GAP_SECONDS

    // Collect all unique timestamps
    const allTimestampsSet = new Set<number>()
    selectedServers.forEach(s => {
        const records = recordsMap[s.id] || []
        const sortedRecords = [...records].sort((a, b) => a.date - b.date)
        
        for (let i = 0; i < sortedRecords.length; i++) {
            const r = sortedRecords[i]
            const t = r.date > 1000000000000 ? Math.floor(r.date / 1000) : r.date
            
            if (i > 0) {
                const prevR = sortedRecords[i - 1]
                const prevT = prevR.date > 1000000000000 ? Math.floor(prevR.date / 1000) : prevR.date
                if (t - prevT > gapThreshold) {
                    allTimestampsSet.add(prevT + 1)
                }
            }
            allTimestampsSet.add(t)
        }
    })

    const sortedTimestamps = Array.from(allTimestampsSet).sort((a, b) => a - b)
    const result: uPlot.AlignedData = [sortedTimestamps]

    // Create a lookup Map to find timestamp indices in O(1)
    const timestampToIndexMap = new Map<number, number>()
    sortedTimestamps.forEach((t, idx) => {
        timestampToIndexMap.set(t, idx)
    })

    selectedServers.forEach(s => {
        const records = recordsMap[s.id] || []
        const values: (number | null)[] = new Array(sortedTimestamps.length).fill(null)
        
        // Map records to timestamps in O(1) complexity per record
        records.forEach(r => {
            const t = r.date > 1000000000000 ? Math.floor(r.date / 1000) : r.date
            const idx = timestampToIndexMap.get(t)
            if (idx !== undefined) values[idx] = r.value
        })

        result.push(values)
    })

    return result
}

/**
 * Formats a timestamp value for uPlot axis ticks.
 */
export function formatAxisTick(v: number | null, language: string, locale: string): string {
    if (v == null) return ""
    const d = new Date(v * 1000)
    
    if (d.getHours() === 0 && d.getMinutes() === 0) {
        const day = d.getDate().toString().padStart(2, "0")
        const month = (d.getMonth() + 1).toString().padStart(2, "0")
        return language === "fr" ? `${day}/${month}` : `${month}/${day}`
    }

    return d.toLocaleTimeString(locale, {
        hour: "2-digit",
        minute: "2-digit",
        hour12: language !== "fr"
    })
}

/**
 * Formats a timestamp value for uPlot tooltips.
 */
export function formatTooltipDateTime(val: number, language: string, locale: string, timeWord: string): string {
    const d = new Date(val * 1000)
    const dateStr = d.toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric" })
    const timeStr = d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", hour12: language !== "fr" })
    return `${dateStr} ${timeWord} ${timeStr}`
}

/**
 * Returns available time ranges options.
 */
export function getTimeRanges(t: (key: string) => string) {
    return [
        { label: t("serverDetail.lastHour"), value: RANGE_1H_MS },
        { label: t("serverDetail.last6Hours"), value: RANGE_6H_MS },
        { label: t("serverDetail.last24Hours"), value: RANGE_24H_MS },
        { label: t("serverDetail.last7Days"), value: RANGE_7D_MS },
        { label: t("serverDetail.last30Days"), value: RANGE_30D_MS },
        { label: t("serverDetail.last60Days"), value: RANGE_60D_MS }
    ]
}

/**
 * Returns available data intervals options.
 */
export function getIntervals(t: (key: string) => string) {
    return [
        { label: t("serverDetail.interval10s"), value: INTERVAL_10S_MS },
        { label: t("serverDetail.interval1m"), value: INTERVAL_1M_MS },
        { label: t("serverDetail.interval5m"), value: INTERVAL_5M_MS },
        { label: t("serverDetail.interval30m"), value: INTERVAL_30M_MS },
        { label: t("serverDetail.interval1h"), value: INTERVAL_1H_MS }
    ]
}
