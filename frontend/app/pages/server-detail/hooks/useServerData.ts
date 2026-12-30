import { useState, useEffect, useRef, useCallback } from "react"
import { useParams } from "react-router"
import { useAuth } from "@clerk/react"
import { fetchRecords, fetchServer } from "@/core/lib/api"
import type { Server } from "@/core/lib/api"
import { averageByInterval } from "@/core/lib/chartUtils"
import { CUSTOM_RANGE, resolveWindow, type DateRange } from "@/core/lib/period"
import { DEFAULT_INTERVAL_MS, DEFAULT_RANGE_MS, INTERVAL_10S_MS } from "@/core/lib/time"

export function useServerData(initialServer: Server | null) {
    const { id } = useParams<{ id: string }>()
    const { getToken, isSignedIn, isLoaded } = useAuth()

    const [server, setServer] = useState<Server | null>(initialServer)
    const [loading, setLoading] = useState(!initialServer)
    const [loadingRecords, setLoadingRecords] = useState(true)
    const [isRateLimited, setIsRateLimited] = useState(false)
    const [hasLoadFailed, setHasLoadFailed] = useState(false)
    const [refreshCount, setRefreshCount] = useState(0)
    const lastFetchParams = useRef<{
        id?: string
        range?: number
        interval?: number
        customFrom?: number
        customTo?: number
        isLoaded?: boolean
        isSignedIn?: boolean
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
    const [rawRecords, setRawRecords] = useState<{ date: number; value: number }[]>([])
    const [loadedFrom, setLoadedFrom] = useState(Infinity)
    // Infinity when the loaded records go up to now.
    const [loadedTo, setLoadedTo] = useState(Infinity)
    // Points of the chart, averaged beyond the shortest interval, and the pings they come from.
    const [records, setRecords] = useState<{ date: number; value: number }[]>([])
    const [pings, setPings] = useState<{ date: number; value: number }[]>([])
    
    const labyBackground = server?.client_infos?.laby?.background
    const lunarBackground = server?.client_infos?.lunar?.background
    const backgroundUrl = labyBackground || lunarBackground

    const isChartZoomed = useRef(false)
    const fetchGenerationRef = useRef(0)
    const pendingRecordsReadyRef = useRef(false)
    // Event listeners read loading state through a ref to avoid stale closures.
    const loadingRecordsRef = useRef(loadingRecords)
    const updateLoadingRecords = useCallback((value: boolean) => {
        loadingRecordsRef.current = value
        setLoadingRecords(value)
    }, [])
    const finishPendingRecordsLoad = useCallback(() => {
        if (!pendingRecordsReadyRef.current) return
        pendingRecordsReadyRef.current = false
        updateLoadingRecords(false)
    }, [updateLoadingRecords])

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setServer(initialServer)
        setRawRecords([])
        setLoadedFrom(Infinity)
        setLoadedTo(Infinity)
        setRecords([])
        setPings([])
        setLoading(!initialServer)
        setIsRateLimited(false)
        setHasLoadFailed(false)
        pendingRecordsReadyRef.current = false
        updateLoadingRecords(true)
    }, [id, initialServer, updateLoadingRecords])

    useEffect(() => {
        if (!id) return

        const currentParams = {
            id,
            range: selectedRange,
            interval: selectedInterval,
            customFrom: customRange?.from?.getTime(),
            customTo: customRange?.to?.getTime(),
            isLoaded,
            isSignedIn,
            refreshCount,
            serverId: server?.id,
            hasNoRecords: rawRecords.length === 0,
            loadedFrom,
            loadedTo
        }

        const prevParams = lastFetchParams.current
        const paramsChanged = JSON.stringify(prevParams) !== JSON.stringify(currentParams)
        if (!paramsChanged) return

        // Clerk finishing hydration only matters for private data (hidden
        // server). Never duplicate or supersede an already-loaded public page.
        const authChangedAfterMount =
            prevParams.isLoaded !== undefined &&
            (prevParams.isLoaded !== currentParams.isLoaded ||
                prevParams.isSignedIn !== currentParams.isSignedIn)
        if (authChangedAfterMount) {
            if (loadingRecords) return
            if (server || !(currentParams.isLoaded && currentParams.isSignedIn)) {
                lastFetchParams.current = currentParams
                return
            }
        }

        // Stale guard: only the last execution that actually fetches may write
        // state. The increment happens AFTER the early return above so in-flight
        // requests are not invalidated (e.g. StrictMode double invocation).
        const generation = ++fetchGenerationRef.current
        const isStale = () => generation !== fetchGenerationRef.current

        lastFetchParams.current = currentParams

        const now = Date.now()
        const window = resolveWindow(selectedRange, customRange, now)
        if (!window) return
        const { from, to } = window
        // A past period is loaded alone: everything since then can weigh 15 MB.
        const fetchTo = to < Math.floor(now / 1000) ? to : undefined

        const isRefresh = prevParams.refreshCount !== currentParams.refreshCount
        // Background refreshes must not take over the initial foreground load.
        const hasCompletedInitialRecords = loadedFrom !== Infinity
        const isBackground = isRefresh && hasCompletedInitialRecords

        if (!server || server.id !== Number(id) || isRefresh) {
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

        if (from < loadedFrom || (fetchTo ?? Infinity) > loadedTo || rawRecords.length === 0 || isRefresh) {
            const fetchRec = async () => {
                if (!isBackground) {
                    pendingRecordsReadyRef.current = false
                    updateLoadingRecords(true)
                    setHasLoadFailed(false)
                }
                let succeeded = false
                try {
                    const token = isLoaded && isSignedIn ? await getToken() : undefined
                    const data = await fetchRecords(Number(id), from, undefined, token ?? undefined, fetchTo)
                    if (isStale()) return

                    if (isBackground && isChartZoomed.current) {
                        return
                    }

                    setIsRateLimited(false)
                    setHasLoadFailed(false)
                    setRawRecords(data)
                    setLoadedFrom(from)
                    setLoadedTo(fetchTo ?? Infinity)
                    setTimeLimits((prev) => prev.from === from && prev.to === to ? prev : window)
                    if (!isBackground) pendingRecordsReadyRef.current = true
                    succeeded = true
                } catch (error: unknown) {
                    if (isStale()) return
                    setIsRateLimited(error instanceof Error && error.message === "RATE_LIMIT")
                    if (!isBackground) setHasLoadFailed(true)
                    if (rawRecords.length === 0 && !(isBackground && isChartZoomed.current)) {
                        setRawRecords([])
                    }
                } finally {
                    // Success clears loading once the processing effect commits records.
                    if (!isBackground && !isStale() && !succeeded) {
                        updateLoadingRecords(false)
                    }
                }
            }
            fetchRec()
        } else {
            // Going back to a loaded period drops the request in flight, if any:
            // nothing else would end its loading state.
            pendingRecordsReadyRef.current = true
            setTimeLimits((prev) => prev.from === from && prev.to === to ? prev : window)
        }
    }, [id, selectedRange, selectedInterval, customRange, isLoaded, isSignedIn, getToken, server, loadedFrom, loadedTo, rawRecords.length, refreshCount, loadingRecords, updateLoadingRecords])

    useEffect(() => {
        if (rawRecords.length === 0) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setRecords([])
            setPings([])
            setAppliedRange(selectedRange)
            setAppliedInterval(selectedInterval)
            setAppliedCustomRange(customRange)
            finishPendingRecordsLoad()
            return
        }

        const timer = setTimeout(() => {
            const now = Date.now()
            const window = resolveWindow(selectedRange, customRange, now)
            if (!window) return

            // The chart keeps the previous period until the new one is loaded.
            const isCovered = window.from >= loadedFrom &&
                (window.to < Math.floor(now / 1000) ? window.to : Infinity) <= loadedTo
            if (!isCovered && !hasLoadFailed) return

            const filtered = rawRecords.filter((r) => r.date >= window.from && r.date <= window.to)

            // The shortest interval shows every ping, one every 8 seconds or so.
            setRecords(selectedInterval > INTERVAL_10S_MS ? averageByInterval(filtered, selectedInterval) : filtered)
            setPings(filtered)

            setAppliedRange(selectedRange)
            setAppliedInterval(selectedInterval)
            setAppliedCustomRange(customRange)
            finishPendingRecordsLoad()
        }, 10)

        return () => clearTimeout(timer)
    }, [rawRecords, loadedFrom, loadedTo, hasLoadFailed, selectedRange, selectedInterval, customRange, finishPendingRecordsLoad])

    useEffect(() => {
        // Deduplication: visibilitychange and focus can fire almost simultaneously
        let lastRefreshAt = 0
        const handleVisibilityChange = () => {
            if (document.visibilityState !== "visible" || isChartZoomed.current) return
            // Don't supersede an in-flight foreground load.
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

    const retry = useCallback(() => setRefreshCount((c) => c + 1), [])

    const setChartZoomed = useCallback((zoomed: boolean) => {
        isChartZoomed.current = zoomed
    }, [])

    const isSelectionPending =
        selectedRange !== appliedRange ||
        selectedInterval !== appliedInterval ||
        (selectedRange === CUSTOM_RANGE &&
            (customRange?.from?.getTime() !== appliedCustomRange?.from?.getTime() ||
                customRange?.to?.getTime() !== appliedCustomRange?.to?.getTime()))

    return {
        server, loading, records, pings,
        isChartLoading: loadingRecords || isSelectionPending,
        selectedRange, setSelectedRange,
        selectedInterval, setSelectedInterval,
        customRange, setCustomRange,
        appliedInterval,
        /** Custom period on the chart, undefined for the ones ending now. */
        appliedCustomRange: appliedRange === CUSTOM_RANGE ? appliedCustomRange : undefined,
        timeLimits, visibleRange, setVisibleRange,
        setChartZoomed,
        backgroundUrl, labyBackground,
        isRateLimited,
        retry
    }
}
