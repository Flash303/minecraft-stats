import { useState, useEffect, useRef } from "react"
import { useParams } from "react-router"
import { useAuth } from "@clerk/react"
import { fetchRecords, fetchServer } from "@/core/lib/api"
import type { Server, ServerRecord } from "@/core/lib/api"
import { DEFAULT_INTERVAL_MS, DEFAULT_RANGE_MS } from "@/core/lib/time"


export type DateRange = {
    from: Date | undefined
    to?: Date | undefined
}

export function useServerData(initialServer: Server | null, initialRecords: ServerRecord[], initialFrom: number) {
    const { id } = useParams<{ id: string }>()
    const { getToken, isSignedIn, isLoaded } = useAuth()

    const [server, setServer] = useState<Server | null>(initialServer || null)
    const [loading, setLoading] = useState(!initialServer)
    const [loadingRecords, setLoadingRecords] = useState(
        !(initialRecords && initialRecords.length > 0)
    )
    const [isRateLimited, setIsRateLimited] = useState(false)
    const [refreshCount, setRefreshCount] = useState(0)
    const lastFetchParams = useRef<{
        id?: string
        range?: number
        interval?: number
        customFrom?: number
        customTo?: number
        isLoaded?: boolean
        refreshCount?: number
    }>({ refreshCount: 0 })

    const [selectedRange, setSelectedRange] = useState(DEFAULT_RANGE_MS)
    const [selectedInterval, setSelectedInterval] = useState(DEFAULT_INTERVAL_MS)
    const [appliedRange, setAppliedRange] = useState(DEFAULT_RANGE_MS)
    const [appliedInterval, setAppliedInterval] = useState(DEFAULT_INTERVAL_MS)
    const [customRange, setCustomRange] = useState<DateRange | undefined>()
    const [appliedCustomRange, setAppliedCustomRange] = useState<DateRange | undefined>()
    
    const [timeLimits, setTimeLimits] = useState<{ from: number; to: number }>({ from: 0, to: 0 })
    const [visibleRange, setVisibleRange] = useState<{ min: number; max: number } | null>(null)
    const [rawRecords, setRawRecords] = useState<{ date: number; value: number }[]>(initialRecords || [])
    const [loadedFrom, setLoadedFrom] = useState<number>(initialFrom || Infinity)
    const [records, setRecords] = useState<{ date: number; value: number }[]>([])
    
    const labyBackground = server?.client_infos?.laby?.background
    const lunarBackground = server?.client_infos?.lunar?.background
    const backgroundUrl = labyBackground || lunarBackground

    const isChartZoomed = useRef(false)
    const fetchGenerationRef = useRef(0)
    // Set when a foreground fetch succeeds; the loading overlay is only
    // cleared once the debounced records-processing effect has committed the
    // new `records` (avoids flashing an empty/no-data chart in between).
    const pendingRecordsReadyRef = useRef(false)
    // Mirror of `loadingRecords` readable from event listeners without stale
    // closures, so focus/visibility events don't start a competing fetch while
    // the initial foreground load is still in flight.
    const loadingRecordsRef = useRef(loadingRecords)
    const updateLoadingRecords = (value: boolean) => {
        loadingRecordsRef.current = value
        setLoadingRecords(value)
    }

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setServer(initialServer)
        setRawRecords(initialRecords || [])
        setLoadedFrom(initialFrom || Infinity)
        setRecords([])
        setLoading(!initialServer)
        setIsRateLimited(false)
        pendingRecordsReadyRef.current = false
        updateLoadingRecords(!(initialRecords && initialRecords.length > 0))
    }, [id, initialServer, initialRecords, initialFrom])

    useEffect(() => {
        if (!id) return

        const currentParams = {
            id,
            range: selectedRange,
            interval: selectedInterval,
            customFrom: customRange?.from?.getTime(),
            customTo: customRange?.to?.getTime(),
            isLoaded,
            refreshCount,
            serverId: server?.id,
            hasNoRecords: rawRecords.length === 0,
            loadedFrom
        }

        const paramsChanged = JSON.stringify(lastFetchParams.current) !== JSON.stringify(currentParams)
        if (!paramsChanged) return

        // Stale guard: only the last execution that actually fetches may write
        // state. The increment happens AFTER the early return above so in-flight
        // requests are not invalidated (e.g. StrictMode double invocation).
        const generation = ++fetchGenerationRef.current
        const isStale = () => generation !== fetchGenerationRef.current

        const prevParams = lastFetchParams.current
        lastFetchParams.current = currentParams

        let now = 0
        let from = 0

        if (selectedRange === -1) {
            if (!customRange?.from || !customRange?.to) return
            from = Math.floor(customRange.from.getTime() / 1000)
            now = Math.floor(customRange.to.getTime() / 1000) + 86399
        } else {
            now = Math.floor(Date.now() / 1000)
            from = now - Math.floor(selectedRange / 1000)
        }

        const isRefresh = prevParams.refreshCount !== currentParams.refreshCount
        const clerkJustLoaded = prevParams.isLoaded === false && currentParams.isLoaded
        // A refresh only runs in the background once initial records already
        // completed; otherwise it replaces the in-flight fetch and must own the
        // loading state (and clear it when done).
        const hasCompletedInitialRecords = loadedFrom !== Infinity
        const isBackground = (isRefresh || clerkJustLoaded) && hasCompletedInitialRecords

        if (!server || server.id !== Number(id) || isRefresh || clerkJustLoaded) {
            const fetchSrv = async () => {
                if (!isBackground && !server) setLoading(true)
                try {
                    const token = isLoaded && isSignedIn ? await getToken() : undefined
                    const data = await fetchServer(Number(id), token ?? undefined)
                    if (isStale()) return
                    if (data) setServer(data)
                } catch (error: unknown) {
                    if (isStale()) return
                    if (error instanceof Error && error.message === "RATE_LIMIT") setIsRateLimited(true)
                } finally {
                    if (!isBackground && !server && !isStale()) setLoading(false)
                }
            }
            fetchSrv()
        }

        if (from < loadedFrom || rawRecords.length === 0 || isRefresh || clerkJustLoaded) {
            const fetchRec = async () => {
                if (!isBackground) {
                    pendingRecordsReadyRef.current = false
                    updateLoadingRecords(true)
                }
                let succeeded = false
                try {
                    const token = isLoaded && isSignedIn ? await getToken() : undefined
                    const data = await fetchRecords(Number(id), from, undefined, token ?? undefined)
                    if (isStale()) return

                    if (isBackground && isChartZoomed.current) {
                        return
                    }

                    setIsRateLimited(false)
                    setRawRecords(data)
                    setLoadedFrom(from)
                    setTimeLimits((prev) => prev.from === from && prev.to === now ? prev : { from, to: now })
                    if (!isBackground) pendingRecordsReadyRef.current = true
                    succeeded = true
                } catch (error: unknown) {
                    if (isStale()) return
                    if (error instanceof Error && error.message === "RATE_LIMIT") {
                        setIsRateLimited(true)
                    } else {
                        setIsRateLimited(false)
                    }
                    if (rawRecords.length === 0 && !(isBackground && isChartZoomed.current)) {
                        setRawRecords([])
                    }
                } finally {
                    // On success, the processing effect below clears the loading
                    // state together with committing `records`. Errors have no
                    // records to commit, so clear immediately.
                    if (!isBackground && !isStale() && !succeeded) {
                        updateLoadingRecords(false)
                    }
                }
            }
            fetchRec()
        } else {
            setTimeLimits((prev) => prev.from === from && prev.to === now ? prev : { from, to: now })
        }
    }, [id, selectedRange, selectedInterval, customRange, isLoaded, isSignedIn, getToken, server, loadedFrom, rawRecords.length, refreshCount])

    useEffect(() => {
        if (rawRecords.length === 0) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setRecords([])
            setAppliedRange(selectedRange)
            setAppliedInterval(selectedInterval)
            setAppliedCustomRange(customRange)
            if (pendingRecordsReadyRef.current) {
                pendingRecordsReadyRef.current = false
                updateLoadingRecords(false)
            }
            return
        }

        if (selectedRange === -1 && (!customRange?.from || !customRange?.to)) {
            return
        }

        const timer = setTimeout(() => {
            let now = 0
            let from = 0

            if (selectedRange === -1 && customRange?.from && customRange?.to) {
                from = Math.floor(customRange.from.getTime() / 1000)
                now = Math.floor(customRange.to.getTime() / 1000) + 86399
            } else {
                now = Math.floor(Date.now() / 1000)
                from = now - Math.floor(selectedRange / 1000)
            }

            const filtered = rawRecords.filter((r) => r.date >= from && r.date <= now)

            if (selectedInterval && selectedInterval > 0) {
                const intervalSec = selectedInterval / 1000
                const buckets: { [bucketTime: number]: { sum: number; count: number } } = {}

                for (let i = 0; i < filtered.length; i++) {
                    const r = filtered[i]
                    const bucketTime = Math.floor(r.date / intervalSec) * intervalSec
                    if (!buckets[bucketTime]) {
                        buckets[bucketTime] = { sum: 0, count: 0 }
                    }
                    buckets[bucketTime].sum += r.value
                    buckets[bucketTime].count += 1
                }

                const newRecords = Object.keys(buckets)
                    .map((k) => {
                        const bucketTime = Number(k)
                        const b = buckets[bucketTime]
                        return { date: bucketTime, value: Math.round(b.sum / b.count) }
                    })
                    .sort((a, b) => a.date - b.date)

                setRecords(newRecords)
            } else {
                setRecords(filtered)
            }

            setAppliedRange(selectedRange)
            setAppliedInterval(selectedInterval)
            setAppliedCustomRange(customRange)
            if (pendingRecordsReadyRef.current) {
                pendingRecordsReadyRef.current = false
                updateLoadingRecords(false)
            }
        }, 10)

        return () => clearTimeout(timer)
    }, [rawRecords, selectedRange, selectedInterval, customRange])

    useEffect(() => {
        // Deduplication: visibilitychange and focus can fire almost simultaneously
        let lastRefreshAt = 0
        const handleVisibilityChange = () => {
            if (document.visibilityState !== "visible" || isChartZoomed.current) return
            // Do not start a competing refresh while records are still loading:
            // the new request would supersede the foreground fetch and could
            // leave the loading overlay stuck.
            if (loadingRecordsRef.current) return
            const now = Date.now()
            if (now - lastRefreshAt < 1000) return
            lastRefreshAt = now
            setRefreshCount((c) => c + 1)
        }
        window.addEventListener("visibilitychange", handleVisibilityChange)
        window.addEventListener("focus", handleVisibilityChange)
        return () => {
            window.removeEventListener("visibilitychange", handleVisibilityChange)
            window.removeEventListener("focus", handleVisibilityChange)
        }
    }, [])

    return {
        server, loading, loadingRecords, records, rawRecords,
        selectedRange, setSelectedRange,
        selectedInterval, setSelectedInterval,
        customRange, setCustomRange,
        appliedRange, appliedInterval, appliedCustomRange,
        timeLimits, visibleRange, setVisibleRange,
        isChartZoomed,
        backgroundUrl, labyBackground,
        isRateLimited,
        retry: () => setRefreshCount((c) => c + 1)
    }
}
