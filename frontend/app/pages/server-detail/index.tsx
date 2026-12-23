import { useEffect, useMemo, useState } from "react"
import { Link, useLoaderData, useRouteError } from "react-router"
import type { LoaderFunctionArgs, MetaFunction } from "react-router"
import { fetchServer, getServerIconUrl } from "@/core/lib/api"
import type { Server } from "@/core/lib/api"
import { APP_URL } from "@/core/lib/config"
import { alternateLanguageLinks, applyDocumentMeta, canonicalLink, getServerDocumentMeta, localizedUrl, serverFaviconLink, syncServerFavicon, urlLanguage, type RouteMetaHandle } from "@/core/lib/seo-meta"
import type { Language } from "@/core/lib/i18n"

// Keep static: lazy loading shows an empty Suspense fallback on hydration refresh.
import { PlayerChart } from "@/pages/server-detail/components/PlayerChart"
import { ServerDetailHeader } from "@/pages/server-detail/components/ServerDetailHeader"
import { TimeIntervalSelector } from "@/ui/components/TimeIntervalSelector"
import { ComparePeriodPicker } from "@/pages/server-detail/components/ComparePeriodPicker"
import { StatsSection } from "@/pages/server-detail/components/StatsSection"
import { GrowthSection } from "@/pages/server-detail/components/GrowthSection"
import { PeakHoursSection } from "@/pages/server-detail/components/PeakHoursSection"
import { AlertsSection } from "@/pages/server-detail/components/AlertsSection"
import { Button } from "@/ui/components/button"
import { ChartLoadingOverlay, ChartLoadingSpinner } from "@/ui/components/ChartLoadingOverlay"
import { BarChart, WifiOff } from "lucide-react"

import { useLanguage } from "@/core/contexts/LanguageContext"
import { computePlayerStats, getTimeRanges, getIntervals } from "@/core/lib/chartUtils"
import { formatNumber } from "@/core/lib/utils"

import { MinecraftMotd } from "@/ui/motd"
import { ServerSidebar } from "@/pages/server-detail/components/ServerSidebar"
import { PageContainer } from "@/ui/layout/PageContainer"
import { formatWindow } from "@/core/lib/period"
import { useServerData } from "./hooks/useServerData"
import { usePeriodComparison } from "./hooks/usePeriodComparison"

export async function loader({ request, params }: LoaderFunctionArgs) {
    if (!params.id)
        return {
            initialServer: null,
            initialRecords: [],
            initialFrom: Infinity
        }
    try {
        const id = Number(params.id)
        const forwardedFor =
            request.headers.get("x-forwarded-for") ||
            request.headers.get("cf-connecting-ip") ||
            request.headers.get("x-real-ip")
        const server = await fetchServer(id, undefined, forwardedFor)

        return {
            initialServer: server,
            initialRecords: [],
            initialFrom: Infinity
        }
    } catch {
        return {
            initialServer: null,
            initialRecords: [],
            initialFrom: Infinity
        }
    }
}

export async function clientLoader({ params }: LoaderFunctionArgs) {
    if (!params.id)
        return {
            initialServer: null,
            initialRecords: [],
            initialFrom: Infinity
        }
    try {
        const id = Number(params.id)
        // Fetch directly from the client; no more `_.data` request
        const server = await fetchServer(id)

        return {
            initialServer: server,
            initialRecords: [],
            initialFrom: Infinity
        }
    } catch {
        return {
            initialServer: null,
            initialRecords: [],
            initialFrom: Infinity
        }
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
    const { title, description } = getServerDocumentMeta(server, lang)
    const path = `/server/${server.id}`
    const urlLang = urlLanguage(args.location)
    return [
        { title },
        { name: "description", content: description },
        canonicalLink(path, urlLang),
        ...alternateLanguageLinks(path),
        serverFaviconLink(server.id),
        { property: "og:type", content: "website" },
        { property: "og:site_name", content: "Minecraft-Stats" },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: localizedUrl(path, urlLang) },
        {
            property: "og:image",
            content: getServerIconUrl(server.id)
        },
        { property: "twitter:card", content: "summary_large_image" },
        { property: "twitter:title", content: title },
        { property: "twitter:description", content: description },
        {
            property: "twitter:image",
            content: getServerIconUrl(server.id)
        }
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

    const loaderData = useLoaderData<typeof loader>()
    const { initialServer, initialRecords, initialFrom } = loaderData || {}
    const {
        server, loading, loadingRecords, records,
        selectedRange, setSelectedRange,
        selectedInterval, setSelectedInterval,
        customRange, setCustomRange,
        appliedRange, appliedInterval, appliedCustomRange,
        timeLimits, visibleRange, setVisibleRange,
        isChartZoomed,
        backgroundUrl, labyBackground, isRateLimited, retry
    } = useServerData(initialServer, initialRecords, initialFrom);
    const [comparisonDay, setComparisonDay] = useState<Date | undefined>()
    const comparison = usePeriodComparison(server?.id, timeLimits, comparisonDay, appliedInterval)
    const TIME_RANGES = useMemo(() => getTimeRanges(t), [t])
    const INTERVALS = useMemo(() => getIntervals(t), [t])

    useEffect(() => {
        if (server) applyDocumentMeta(getServerDocumentMeta(server, language))
    }, [server, language])

    // Live favicon sync: covers client-side navigations and late server
    // updates (loader data arriving after hydration). Restores the default
    // icon on cleanup so no stale server icon leaks to other pages.
    const serverId = server?.id
    useEffect(() => {
        if (serverId == null) return
        return syncServerFavicon(serverId)
    }, [serverId])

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

    const stats = useMemo(() => computePlayerStats(records, visibleRange), [records, visibleRange])
    // Comparison records share the main time axis, so a zoom applies to both.
    const comparisonRecords = comparison?.records
    const comparisonStats = useMemo(
        () => comparisonRecords ? computePlayerStats(comparisonRecords, visibleRange) : null,
        [comparisonRecords, visibleRange]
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

    const isPending =
        selectedRange !== appliedRange ||
        selectedInterval !== appliedInterval ||
        (selectedRange === -1 &&
            (customRange?.from?.getTime() !==
                appliedCustomRange?.from?.getTime() ||
                customRange?.to?.getTime() !==
                    appliedCustomRange?.to?.getTime()))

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
                    className="absolute inset-x-0 top-0 h-[50vh] pointer-events-none opacity-30 dark:opacity-20 z-0"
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
                <div className="flex flex-col gap-6 border-b pb-6">
                    <ServerDetailHeader
                        server={server}
                        t={t}
                        language={language}
                    />
                </div>

                <div className="flex w-full flex-col gap-8">
                    <div className="mt-[-1rem] flex w-full flex-col items-center gap-2">
                        {server.last_status === "offline" && (
                            <div className="flex items-center gap-1.5 rounded-md border border-destructive/20 bg-destructive/10 px-3 py-1.5 text-xs italic text-muted-foreground">
                                <WifiOff className="h-3.5 w-3.5 shrink-0 text-destructive" />
                                <span>{t("serverDetail.offlineMotdNotice")}</span>
                            </div>
                        )}
                        {/* Native Minecraft proportions at every size: narrow screens scroll it. */}
                        <div className="max-w-full overflow-x-auto rounded-md shadow-xl">
                            <div className="w-max">
                                <MinecraftMotd
                                    motd={server.last_motd}
                                    serverName={server.name}
                                    currentPlayers={
                                        server.last_protocol_version != null &&
                                        server.last_protocol_version <= 0
                                            // Sentinel protocol (maintenance...): the Minecraft client
                                            // shows the server's raw text in the player column.
                                            // Reproduce that behavior faithfully here (no badge).
                                            ? (server.last_version?.trim() || "Version")
                                            : (server.last_connected ?? 0)
                                    }
                                    maxPlayers={
                                        server.max_players ??
                                        server.last_max_players ??
                                        20
                                    }
                                    favicon={getServerIconUrl(server.id)}
                                    pingTime={server.last_ping_time}
                                    lastSample={server.last_sample}
                                    backgroundUrl={backgroundUrl}
                                />
                            </div>
                        </div>
                    </div>

                    <div className="w-full">
                        <PlayerChart
                            isLoading={loadingRecords || isPending}
                            overlay={
                                (loadingRecords || isPending) && (
                                    <ChartLoadingOverlay>
                                        <ChartLoadingSpinner label={t("serverDetail.chartLoading")} />
                                    </ChartLoadingOverlay>
                                )
                            }
                            data={records}
                            serverName={server.name}
                            interval={appliedInterval}
                            timeRange={timeLimits}
                            isRateLimited={isRateLimited}
                            onRetry={retry}
                            zoomResetId={`${selectedRange}-${customRange?.from?.getTime()}-${customRange?.to?.getTime()}`}
                            onVisibleRangeChange={(min, max) =>
                                setVisibleRange({ min, max })
                            }
                            onZoomChange={(z) => {
                                // eslint-disable-next-line react-hooks/immutability
                                isChartZoomed.current = z;
                            }}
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
                                <div className="flex w-full flex-col gap-2 md:flex-row md:items-center lg:w-auto">
                                    <TimeIntervalSelector
                                        selectedRange={selectedRange}
                                        setSelectedRange={setSelectedRange}
                                        selectedInterval={selectedInterval}
                                        setSelectedInterval={setSelectedInterval}
                                        customRange={customRange}
                                        setCustomRange={setCustomRange}
                                        timeRanges={TIME_RANGES}
                                        intervals={INTERVALS}
                                        containerClassName="w-full md:w-auto"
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
                                <h2 className="flex w-full flex-col gap-1 text-lg font-semibold sm:flex-row sm:items-center sm:gap-2">
                                    <div className="flex items-center gap-2 truncate">
                                        <BarChart className="text-primary h-5 w-5 shrink-0" />
                                        <span className="truncate">
                                            {t(
                                                "serverDetail.playerHistory"
                                            )}
                                        </span>
                                    </div>
                                    {isOnline && (
                                        <span className="text-muted-foreground text-sm font-normal sm:whitespace-nowrap">
                                            (
                                            {formatNumber(language, server.last_connected ?? 0)}{" "}
                                            {t("common.currentPlayers")}
                                            )
                                        </span>
                                    )}
                                </h2>
                            }
                        />
                    </div>

                    <div className="flex flex-col gap-8 lg:flex-row">
                        <div className="flex w-full min-w-0 flex-col gap-8">
                            {stats && (
                                <StatsSection
                                    stats={stats}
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
                            <GrowthSection
                                growth7d={server.growth_7d}
                                growth30d={server.growth_30d}
                                language={language}
                                t={t}
                            />
                            <PeakHoursSection serverId={server.id} language={language} t={t} />
                            <AlertsSection serverId={server.id} t={t} />
                        </div>

                        {/* Sidebar */}
                        <ServerSidebar 
                            client_infos={server?.client_infos}
                        />
                    </div>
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
