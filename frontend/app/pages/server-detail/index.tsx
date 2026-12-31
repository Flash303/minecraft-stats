import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useLoaderData, useRouteError } from "react-router"
import type { LoaderFunctionArgs, MetaFunction } from "react-router"
import { fetchServer, getServerIconUrl } from "@/core/lib/api"
import type { Server } from "@/core/lib/api"
import { APP_URL } from "@/core/lib/config"
import { alternateLanguageLinks, applyDocumentMeta, canonicalLink, getServerDocumentMeta, localizedUrl, serverOgImageUrl, urlLanguage, type RouteMetaHandle } from "@/core/lib/seo-meta"
import type { Language } from "@/core/lib/i18n"

// Keep static: lazy loading shows an empty Suspense fallback on hydration refresh.
import { PlayerChart } from "@/pages/server-detail/components/PlayerChart"
import { ServerDetailHeader } from "@/pages/server-detail/components/ServerDetailHeader"
import { TimeIntervalSelector } from "@/ui/components/TimeIntervalSelector"
import { ComparePeriodPicker } from "@/pages/server-detail/components/ComparePeriodPicker"
import { StatsSection } from "@/pages/server-detail/components/StatsSection"
import { GrowthSection } from "@/pages/server-detail/components/GrowthSection"
import { PeakHoursSection } from "@/pages/server-detail/components/PeakHoursSection"
import { RecordSection } from "@/pages/server-detail/components/RecordSection"
import { TaupiStatus } from "@/pages/server-detail/components/TaupiStatus"
import { AlertsSection } from "@/pages/server-detail/components/AlertsSection"
import { Button } from "@/ui/components/button"
import { Taupi } from "@/ui/components/Taupi"
import { ChartLoadingOverlay, ChartLoadingSpinner } from "@/ui/components/ChartLoadingOverlay"

import { useLanguage } from "@/core/contexts/LanguageContext"
import { averageByInterval, computePlayerStats, getTimeRanges, getIntervals } from "@/core/lib/chartUtils"
import { findRecordPingDate } from "@/core/hooks/charts"
import { RollingNumber } from "@/ui/components/RollingNumber"

import { ServerSidebar } from "@/pages/server-detail/components/ServerSidebar"
import { PageContainer } from "@/ui/layout/PageContainer"
import { CUSTOM_RANGE, dayRange, formatWindow, isDayRange } from "@/core/lib/period"
import { DEFAULT_RANGE_MS } from "@/core/lib/time"
import { useServerData } from "./hooks/useServerData"
import { usePeriodComparison } from "./hooks/usePeriodComparison"

export async function loader({ request, params }: LoaderFunctionArgs) {
    const forwardedFor =
        request.headers.get("x-forwarded-for") ||
        request.headers.get("cf-connecting-ip") ||
        request.headers.get("x-real-ip")
    return loadServer(params.id, forwardedFor)
}

export async function clientLoader({ params }: LoaderFunctionArgs) {
    return loadServer(params.id)
}

async function loadServer(id: string | undefined, forwardedFor?: string | null) {
    try {
        // `loadedAt` is serialized with the page: meta() gives the same result on both sides.
        return { initialServer: await fetchServer(Number(id), undefined, forwardedFor), loadedAt: Date.now() }
    } catch {
        return { initialServer: null, loadedAt: Date.now() }
    }
}

export const meta: MetaFunction<typeof loader> = (args) => {
    const { loaderData: data } = args

    const rootData = args.matches?.find((m) => m.id === "root")?.loaderData as
        | { serverLanguage?: Language }
        | undefined
    const lang: Language = rootData?.serverLanguage ?? "fr"

    if (!data || !data.initialServer) {
        const { title, description } = getServerDocumentMeta(null, lang)
        return [
            { title },
            { name: "description", content: description },
            { name: "robots", content: "noindex" }
        ]
    }
    const server = data.initialServer
    const { title, description, socialDescription } = getServerDocumentMeta(server, lang)
    const image = serverOgImageUrl(server.id, lang, data.loadedAt)
    const path = `/server/${server.id}`
    const urlLang = urlLanguage(args.location)
    return [
        { title },
        { name: "description", content: description },
        canonicalLink(path, urlLang),
        ...alternateLanguageLinks(path),
        { property: "og:type", content: "website" },
        { property: "og:site_name", content: "Minecraft-Stats" },
        { property: "og:title", content: title },
        { property: "og:description", content: socialDescription },
        { property: "og:url", content: localizedUrl(path, urlLang) },
        { property: "og:image", content: image },
        { property: "og:image:type", content: "image/png" },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { property: "twitter:card", content: "summary_large_image" },
        { property: "twitter:title", content: title },
        { property: "twitter:description", content: socialDescription },
        { property: "twitter:image", content: image }
    ]
}

export const handle: RouteMetaHandle = {
    syncLiveTitle: true,
    getDocumentMeta: (data: unknown, lang: Language) => {
        const server =
            (data as { initialServer?: Server | null } | undefined)?.initialServer ?? null
        return getServerDocumentMeta(server, lang)
    },
}

export default function ServerDetail() {
    const { t, language } = useLanguage()

    const { initialServer } = useLoaderData<typeof loader>()
    const {
        server, loading, isChartLoading, records, pings,
        selectedRange, setSelectedRange,
        selectedInterval, setSelectedInterval,
        customRange, setCustomRange,
        appliedInterval, appliedCustomRange,
        timeLimits, visibleRange, setVisibleRange,
        setChartZoomed,
        backgroundUrl, labyBackground, isRateLimited, retry
    } = useServerData(initialServer)
    const [comparisonDay, setComparisonDay] = useState<Date | undefined>()
    const comparison = usePeriodComparison(server?.id, timeLimits, comparisonDay, appliedInterval)
    const chartRef = useRef<HTMLDivElement>(null)
    const [periodBeforeRecord, setPeriodBeforeRecord] = useState({ range: DEFAULT_RANGE_MS, customRange })
    const timeRanges = useMemo(() => getTimeRanges(t), [t])
    const intervals = useMemo(() => getIntervals(t), [t])

    useEffect(() => {
        if (server) applyDocumentMeta(getServerDocumentMeta(server, language))
    }, [server, language])

    // Structured data rendered in the JSX (so it is present in the SSR HTML),
    // from the loader data so SSR and client stay identical.
    // Replaces the former useEffect injection, invisible to crawlers without JS.
    const schemaData = useMemo(() => {
        if (!initialServer) return null
        const url = `${APP_URL}/server/${initialServer.id}`
        return {
            "@context": "https://schema.org",
            "@graph": [
                {
                    "@type": "SoftwareApplication",
                    name: initialServer.name,
                    applicationCategory: "GameApplication",
                    operatingSystem: initialServer.type === "java" ? "Java" : "Bedrock",
                    url,
                    image: getServerIconUrl(initialServer.id)
                },
                {
                    "@type": "BreadcrumbList",
                    itemListElement: [
                        { "@type": "ListItem", position: 1, name: t("footer.home"), item: APP_URL },
                        { "@type": "ListItem", position: 2, name: initialServer.name, item: url }
                    ]
                }
            ]
        }
    }, [initialServer, t])

    // From the pings: the averaged points of the chart would flatten the extremes.
    // The chart never zooms on an empty range: when nothing is visible, the range
    // is still the one of the previous period.
    const stats = useMemo(() => computePlayerStats(pings, visibleRange) ?? computePlayerStats(pings), [pings, visibleRange])
    const periodMax = useMemo(() => computePlayerStats(pings)?.max, [pings])
    // Two periods never have pings at the same instants: averages share theirs,
    // for the tooltip to show both.
    const isComparing = comparison !== undefined
    const chartRecords = useMemo(
        () => isComparing ? averageByInterval(records, appliedInterval) : records,
        [isComparing, records, appliedInterval]
    )
    const recordPlayers = server?.peak_players
    const recordDate = server?.peak_date
    const recordPingDate = useMemo(
        () => recordPlayers && recordDate ? findRecordPingDate(pings, { players: recordPlayers, date: recordDate }) : undefined,
        [pings, recordPlayers, recordDate]
    )
    // The visible range is on the main time axis, a zoom applies to both periods.
    const comparisonPings = comparison?.pings
    const comparisonShift = comparison?.shift ?? 0
    const comparisonStats = useMemo(
        () => comparisonPings
            ? computePlayerStats(comparisonPings, visibleRange && {
                min: visibleRange.min - comparisonShift,
                max: visibleRange.max - comparisonShift
            })
            : null,
        [comparisonPings, comparisonShift, visibleRange]
    )

    if (loading) {
        return (
            <div className="flex min-h-[60vh] items-center justify-center">
                <p className="text-muted-foreground animate-pulse">
                    {t("serverDetail.loading")}
                </p>
            </div>
        )
    }

    if (!server) {
        return (
            <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
                <Taupi mood="lost" className="w-32" />
                <p className="text-destructive font-semibold">
                    {t("serverDetail.notFound")}
                </p>
                <Link to={"/"}>
                    <Button>{t("common.backToHome")}</Button>
                </Link>
            </div>
        )
    }

    const isOnline = server.last_status === "online"
    const record = server.peak_players && server.peak_date
        ? { players: server.peak_players, date: server.peak_date }
        : undefined

    const showPeriod = (period: typeof periodBeforeRecord) => {
        setCustomRange(period.customRange)
        setSelectedRange(period.range)
        // The chart is above the button, often out of the screen on phones.
        const isCalm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        chartRef.current?.scrollIntoView({ block: "nearest", behavior: isCalm ? "auto" : "smooth" })
    }

    return (
        <>
            {schemaData && (
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{
                        // Escape "<" to prevent breaking out of the script context (e.g. "</script>")
                        __html: JSON.stringify(schemaData).replace(/</g, "\\u003c")
                    }}
                />
            )}
            {labyBackground && (
                <div 
                    className="absolute inset-x-0 top-0 h-[50vh] pointer-events-none opacity-15 dark:opacity-20 z-0"
                    style={{
                        backgroundImage: `url(${labyBackground})`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        maskImage: 'linear-gradient(to bottom, black 0%, transparent 100%)',
                        WebkitMaskImage: 'linear-gradient(to bottom, black 0%, transparent 100%)'
                    }}
                />
            )}
            <PageContainer size="full" className="relative z-10 flex flex-col gap-8 pt-6 pb-12">
                <ServerDetailHeader
                    server={server}
                    t={t}
                    language={language}
                    backgroundUrl={backgroundUrl}
                />

                <div ref={chartRef} className="scroll-mt-20 scroll-mb-4">
                    <PlayerChart
                        isLoading={isChartLoading}
                        overlay={
                            isChartLoading && (
                                <ChartLoadingOverlay>
                                    <ChartLoadingSpinner label={t("serverDetail.chartLoading")} />
                                </ChartLoadingOverlay>
                            )
                        }
                        data={chartRecords}
                        record={record && { players: record.players, date: recordPingDate ?? record.date }}
                        serverName={server.name}
                        interval={appliedInterval}
                        timeRange={timeLimits}
                        isRateLimited={isRateLimited}
                        onRetry={retry}
                        drawId={`${appliedCustomRange?.from?.getTime()}-${appliedCustomRange?.to?.getTime()}`}
                        zoomResetId={`${selectedRange}-${customRange?.from?.getTime()}-${customRange?.to?.getTime()}`}
                        onVisibleRangeChange={(min, max) =>
                            setVisibleRange({ min, max })
                        }
                        onZoomChange={setChartZoomed}
                        comparison={
                            comparison && {
                                data: comparison.records,
                                shift: comparison.shift,
                                label: formatWindow(comparison.window, language),
                                mainLabel: formatWindow(timeLimits, language)
                            }
                        }
                        notice={
                            comparison && !comparison.isLoading && comparison.records.length === 0 && (
                                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                                    <span>
                                        {formatWindow(comparison.window, language)} :{" "}
                                        {t(comparison.isRateLimited ? "common.rateLimited" : "common.noDataForRange")}
                                    </span>
                                    {comparison.isRateLimited && (
                                        <Button variant="outline" size="sm" onClick={comparison.retry}>
                                            {t("common.retry")}
                                        </Button>
                                    )}
                                </div>
                            )
                        }
                        timeSelector={
                            <div className="flex flex-wrap gap-2">
                                <TimeIntervalSelector
                                    selectedRange={selectedRange}
                                    setSelectedRange={setSelectedRange}
                                    selectedInterval={selectedInterval}
                                    setSelectedInterval={setSelectedInterval}
                                    customRange={customRange}
                                    setCustomRange={setCustomRange}
                                    timeRanges={timeRanges}
                                    intervals={intervals}
                                    containerClassName="grow-[2]"
                                    t={t}
                                />
                                <ComparePeriodPicker
                                    period={timeLimits}
                                    comparedWindow={comparison?.window}
                                    isLoading={comparison?.isLoading ?? false}
                                    onSelectDay={setComparisonDay}
                                    t={t}
                                />
                            </div>
                        }
                        header={
                            <div className="flex min-h-[53px] items-center gap-3">
                                {/* Only one Taupi at a time: the refused chart shows its own. */}
                                {!(isRateLimited && records.length === 0) && (
                                    <TaupiStatus
                                        server={server}
                                        periodMax={periodMax}
                                        records={records}
                                    />
                                )}
                                <h2 className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xl font-bold tracking-tight">
                                    {t("serverDetail.playerHistory")}
                                    {isOnline && (
                                        <span className="text-muted-foreground font-sans text-sm font-normal tracking-normal">
                                            <RollingNumber value={server.last_connected ?? 0} /> {t("common.currentPlayers")}
                                        </span>
                                    )}
                                </h2>
                            </div>
                        }
                    />
                </div>

                <div className="flex flex-col gap-8 lg:flex-row">
                    <div className="flex w-full min-w-0 flex-col gap-8">
                        {(stats || isChartLoading) && (
                            <StatsSection
                                stats={stats ?? undefined}
                                period={comparison && formatWindow(timeLimits, language)}
                                language={language}
                                t={t}
                            />
                        )}
                        {comparison && comparisonStats && (
                            <StatsSection
                                stats={comparisonStats}
                                period={formatWindow(comparison.window, language)}
                                language={language}
                                t={t}
                            />
                        )}
                        {record && (
                            <RecordSection
                                players={record.players}
                                date={record.date}
                                isShown={selectedRange === CUSTOM_RANGE && isDayRange(customRange, record.date)}
                                onShow={() => {
                                    setPeriodBeforeRecord({ range: selectedRange, customRange })
                                    showPeriod({ range: CUSTOM_RANGE, customRange: dayRange(record.date) })
                                }}
                                onBack={() => showPeriod(periodBeforeRecord)}
                                language={language}
                                t={t}
                            />
                        )}
                        <GrowthSection
                            growth7d={server.growth_7d}
                            growth30d={server.growth_30d}
                            language={language}
                            t={t}
                        />
                        <PeakHoursSection serverId={server.id} language={language} t={t} />
                        <AlertsSection serverId={server.id} t={t} />
                    </div>

                    <ServerSidebar client_infos={server.client_infos} />
                </div>
            </PageContainer>
        </>
    )
}

export function ErrorBoundary() {
    const error = useRouteError()
    const { t } = useLanguage()
    console.error("[SSR Debug] ErrorBoundary caught in ServerDetail:", error)
    // The stack trace is never shown to the user (potential information leak)
    return (
        <div className="p-8 text-center text-destructive">
            <h1>{t("error.somethingWentWrong")} in ServerDetail</h1>
            <p className="text-muted-foreground mt-2 text-sm">
                {error instanceof Error ? error.message : String(error)}
            </p>
        </div>
    )
}
