import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"
import { useAuth } from "@clerk/react"
import { endOfDay, startOfDay } from "date-fns"
import { fetchRecords } from "@/core/lib/api"
import type { ServerRecord } from "@/core/lib/api"
import { averageByInterval } from "@/core/lib/chartUtils"
import { shiftWindowToDay, type TimeWindow } from "@/core/lib/period"
import { COMPARISON_RECORDS_QUERY_KEY } from "@/core/lib/query-keys"

const EMPTY_RECORDS: ServerRecord[] = []

const isRateLimitError = (error: unknown) => error instanceof Error && error.message === "RATE_LIMIT"

/**
 * Records of the same server over another period of the same duration,
 * starting on `day` and aligned on the time axis of `period`.
 * Returns undefined while no comparison is active.
 */
export function usePeriodComparison(
    serverId: number | undefined,
    period: TimeWindow,
    day: Date | undefined,
    intervalMs: number
) {
    const { getToken, isLoaded, isSignedIn } = useAuth()

    const window = useMemo(
        () => (day && period.from > 0 ? shiftWindowToDay(period, day) : undefined),
        [day, period]
    )

    // Whole days are fetched so the key stays stable while a live period
    // slides: only a new day or duration triggers a request (rate limit).
    const fetchFrom = window && Math.floor(startOfDay(window.from * 1000).getTime() / 1000)
    const fetchTo = window && Math.floor(endOfDay(window.to * 1000).getTime() / 1000)

    const { data, isPending, error, refetch } = useQuery({
        queryKey: [...COMPARISON_RECORDS_QUERY_KEY, serverId, fetchFrom, fetchTo],
        queryFn: async () => {
            const token = isLoaded && isSignedIn ? await getToken() : undefined
            return fetchRecords(serverId!, fetchFrom, undefined, token ?? undefined, fetchTo)
        },
        enabled: serverId !== undefined && window !== undefined,
        retry: (failureCount, err) => !isRateLimitError(err) && failureCount < 1
    })

    const shift = window ? period.from - window.from : 0

    // Pings keep their own dates: only the points of the chart are aligned.
    const pings = useMemo(
        () => data && window ? data.filter((r) => r.date >= window.from && r.date <= window.to) : EMPTY_RECORDS,
        [data, window]
    )
    const records = useMemo(
        () => averageByInterval(pings, intervalMs).map((r) => ({ date: r.date + shift, value: r.value })),
        [pings, intervalMs, shift]
    )

    if (!window) return undefined
    return {
        window,
        shift,
        records,
        pings,
        isLoading: isPending,
        isRateLimited: isRateLimitError(error),
        retry: () => void refetch()
    }
}
