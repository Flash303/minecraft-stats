import { lazy, Suspense } from "react"
const MultiServerChart = lazy(() => import("./MultiServerChart").then(m => ({ default: m.MultiServerChart })))
import { useLanguage } from "@/core/contexts/LanguageContext"
import { Taupi } from "@/ui/components/Taupi"
import { cn } from "@/core/lib/utils"
import { SearchBar } from "@/ui/layout/SearchBar"
import { ChartLoadingOverlay, ChartLoadingSpinner } from "@/ui/components/ChartLoadingOverlay"
import { TimeIntervalSelector } from "@/ui/components/TimeIntervalSelector"
import { SelectedServersTags } from "@/pages/compare/components/SelectedServersTags"
import { useCompareRecords } from "@/pages/compare/hooks/useCompareRecords"
import type { MetaFunction } from "react-router"
import type { Language } from "@/core/lib/i18n"
import { resolveMetaLanguage, siteTitle, staticPageMeta, translateMeta, urlLanguage, type DocumentMeta, type RouteMetaHandle } from "@/core/lib/seo-meta"
import { PageContainer } from "@/ui/layout/PageContainer"

export const meta: MetaFunction = ({ matches, location }) => {
    const lang = resolveMetaLanguage(matches)
    return staticPageMeta({ ...compareMetaStrings(lang), path: "/compare", urlLang: urlLanguage(location) })
}

function compareMetaStrings(lang: Language): DocumentMeta {
    return {
        title: siteTitle(lang, "comparison.title"),
        description: translateMeta(lang, "comparison.noSelectionDesc"),
    }
}

export const handle: RouteMetaHandle = {
    getDocumentMeta: (_data: unknown, lang: Language) => compareMetaStrings(lang),
}

export default function ServerComparison() {
    const { t } = useLanguage()
    const {
        selectedServers,
        searchQuery,
        setSearchQuery,
        addServer,
        removeServer,
        selectedRange,
        setSelectedRange,
        selectedInterval,
        setSelectedInterval,
        customRange,
        setCustomRange,
        timeRanges,
        intervals,
        chartData,
        serverNames,
        timeRange,
        loadingRecords,
        isRateLimited,
        retry,
        zoomResetId,
        isChartZoomedRef,
    } = useCompareRecords()

    return (
        <>
            <PageContainer size="full" className="flex flex-col gap-8 pt-6 pb-12">
                <div className="flex flex-col gap-6 border-b pb-6">
                    <div className="flex flex-col md:flex-row justify-between gap-4 md:items-center">
                        <div className="flex min-w-0 items-center gap-2">
                            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground truncate">{t("comparison.title")}</h1>
                        </div>
                    </div>

                    <div className="w-full max-w-2xl">
                        <SearchBar
                            value={searchQuery}
                            onChange={setSearchQuery}
                            onSelect={addServer}
                            placeholder={t("comparison.placeholder")}
                            className="h-10"
                        />
                    </div>

                    {selectedServers.length > 0 && (
                        <div className="flex items-end justify-between gap-4">
                            <SelectedServersTags
                                selectedServers={selectedServers}
                                removeServer={removeServer}
                            />
                            {/* In the colors of the first two curves. Its foot ends inside the 1px line below. */}
                            {selectedServers.length > 1 && (
                                <Taupi
                                    mood="duel"
                                    // Only one Taupi at a time: the refused chart shows its own.
                                    className={cn("-mb-[25px] w-20 sm:w-28", isRateLimited && chartData[0].length === 0 && "invisible")}
                                />
                            )}
                        </div>
                    )}
                </div>

                <div className="relative flex w-full">
                    {selectedServers.length > 0 && (
                        <Suspense fallback={<div className="min-h-[420px] w-full animate-pulse rounded-xl bg-muted/10 sm:min-h-[520px]" />}>
                            <MultiServerChart
                                data={chartData}
                                serverNames={serverNames}
                                timeRange={timeRange}
                                zoomResetId={zoomResetId}
                                onZoomChange={(z) => isChartZoomedRef.current = z}
                                isLoading={loadingRecords}
                                isRateLimited={isRateLimited}
                                onRetry={retry}
                                overlay={
                                    loadingRecords && (
                                        <ChartLoadingOverlay>
                                            <ChartLoadingSpinner label={t("serverDetail.chartLoading")} />
                                        </ChartLoadingOverlay>
                                    )
                                }
                                timeSelector={
                                    <TimeIntervalSelector
                                        selectedRange={selectedRange}
                                        setSelectedRange={setSelectedRange}
                                        selectedInterval={selectedInterval}
                                        setSelectedInterval={setSelectedInterval}
                                        customRange={customRange}
                                        setCustomRange={setCustomRange}
                                        timeRanges={timeRanges}
                                        intervals={intervals}
                                        t={t}
                                    />
                                }
                            />
                        </Suspense>
                    )}

                    {!loadingRecords && selectedServers.length === 0 && (
                        <div className="w-full min-h-[320px] sm:min-h-[520px] flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed px-4 py-10 text-center">
                            <Taupi mood="duel" className="w-36" />
                            <div className="text-center">
                                <p className="text-muted-foreground font-medium">{t("comparison.noSelection")}</p>
                                <p className="text-sm text-muted-foreground">{t("comparison.noSelectionDesc")}</p>
                            </div>
                        </div>
                    )}
                </div>
            </PageContainer>
        </>
    )
}
