/* eslint-disable react-hooks/refs */
/* eslint-disable react-hooks/exhaustive-deps */
import { useLayoutEffect, useMemo, useRef } from "react"
import uPlot from "uplot"
import UplotReact from "uplot-react"
import "uplot/dist/uPlot.min.css"
import { useTheme } from "@/core/hooks/useTheme"
import { Button } from "@/ui/components/button"
import { useLanguage } from "@/core/contexts/LanguageContext"
import { prepareSingleChartData, formatAxisTick, formatTooltipDateTime } from "@/core/lib/chartUtils"
import { preparePeriodComparisonData } from "@/core/lib/periodChartData"
import { cn, formatNumber } from "@/core/lib/utils"
import {
    useChartResize,
    useTouchInteractPlugin,
    useTooltipPlugin,
    cursorMarkerPlugin,
    cursorMarkerPoints,
    useChartZoomControls,
    useRangeSelectionPlugin,
    useRecordMarkerPlugin,
    MIN_SELECTION_PX,
    makeXScaleRange,
    sizeChartToContainer,
    getChartHeight,
    getChartSpacing,
    useEnsureOneSeriesVisiblePlugin,
} from "@/core/hooks/charts"
import { resolveToken, withAlpha } from "@/core/lib/theme-colors"
import { ChartFrame } from "@/ui/components/ChartFrame"
import { ClientOnly } from "@/ui/components/ClientOnly"

export interface ChartComparison {
    /** Records already aligned on the main period's time axis. */
    data: { date: number; value: number }[]
    /** Seconds added to the original dates to align them. */
    shift: number
    /** Legend label of the comparison period. */
    label: string
    /** Legend label of the main period. */
    mainLabel: string
}

interface PlayerChartProps {
    data: { date: number; value: number }[]
    serverName: string
    interval?: number
    timeRange?: { from: number, to: number }
    onVisibleRangeChange?: (min: number, max: number) => void
    onZoomChange?: (isZoomed: boolean) => void
    header?: React.ReactNode
    timeSelector?: React.ReactNode
    zoomResetId?: string
    /** Changing this value draws the curve again from left to right. */
    drawId?: string
    isRateLimited?: boolean
    onRetry?: () => void
    isLoading?: boolean
    overlay?: React.ReactNode
    comparison?: ChartComparison
    notice?: React.ReactNode
    /** All-time record, pointed at when the period shows it. Date in unix seconds. */
    record?: { date: number; players: number }
}

export function PlayerChart({ data, serverName, interval, timeRange, onVisibleRangeChange, onZoomChange, header, timeSelector, zoomResetId, drawId, isRateLimited, onRetry, isLoading, overlay, comparison, notice, record }: PlayerChartProps) {
    const { theme } = useTheme()
    const { language, t } = useLanguage()
    const chartRef = useRef<uPlot | null>(null)
    const containerRef = useRef<HTMLDivElement | null>(null)

    useChartResize(chartRef, containerRef, [data])

    const timeRangeRef = useRef(timeRange)
    timeRangeRef.current = timeRange

    const comparisonData = comparison?.data
    const comparisonShift = comparison?.shift
    const comparisonLabel = comparison?.label
    const mainLabel = comparison?.mainLabel

    const chartData = useMemo(
        () => comparisonData
            ? preparePeriodComparisonData(data, comparisonData, interval)
            : prepareSingleChartData(data, interval),
        [data, interval, comparisonData]
    )

    const tooltipPlugin = useTooltipPlugin({
        language,
        t,
        tooltipWidth: 180,
        deps: [theme, comparisonShift],
        renderRowsHtml: (u, idx) => {
            const row = (yVal: number | null | undefined, color: string, dateHtml = "") => yVal == null ? "" : `
                <div class="flex items-center gap-2 py-0.5">
                    <div class="w-2.5 h-2.5 rounded-full shadow-sm shrink-0" style="background-color: ${color}"></div>
                    <div class="flex items-center gap-1.5">
                        <span class="font-bold text-popover-foreground">${formatNumber(language, Math.round(yVal))}</span>
                        <span class="text-muted-foreground text-2xs uppercase">${t("common.players")}</span>
                        ${dateHtml}
                    </div>
                </div>
            `

            const mainRow = u.series[1].show ? row(u.data[1][idx], resolveToken("--chart-1")) : ""
            if (comparisonShift === undefined || !u.series[2]?.show) return mainRow

            const locale = language === "fr" ? "fr-FR" : "en-US"
            const date = formatTooltipDateTime(u.data[0][idx] - comparisonShift, language, locale, t("common.time"))
            return mainRow + row(
                u.data[2]?.[idx],
                resolveToken("--info"),
                `<span class="text-muted-foreground whitespace-nowrap">(${date})</span>`
            )
        }
    })

    const ensureOneSeriesVisiblePlugin = useEnsureOneSeriesVisiblePlugin()

    const touchInteractPlugin = useTouchInteractPlugin()
    const rangeSelectionPlugin = useRangeSelectionPlugin(language)
    const recordMarkerPlugin = useRecordMarkerPlugin(
        record?.date,
        `${t("profile.servers.record")} · ${formatNumber(language, record?.players ?? 0)}`
    )

    const { isZoomed, scaleHookPlugin, resetZoom: handleResetZoom } = useChartZoomControls({
        chartRef,
        timeRange,
        zoomResetId,
        onZoomChange,
        onVisibleRangeChange,
    })

    const curveRef = useRef<HTMLDivElement | null>(null)
    const drawnId = useRef(drawId)
    useLayoutEffect(() => {
        const curve = curveRef.current
        if (drawnId.current === drawId) return
        drawnId.current = drawId
        if (!curve) return
        // Reading the layout in between makes the browser restart the animation.
        curve.classList.remove("curve-draw")
        void curve.offsetWidth
        curve.classList.add("curve-draw")
    }, [drawId])

    const hasData = data.length > 0 || (comparisonData?.length ?? 0) > 0
    const options = useMemo(() => {
        const isDark = theme === "dark"
        const strokeColor = resolveToken("--chart-1")
        const fillColor = withAlpha(strokeColor, isDark ? 0.15 : 0.1)
        const gridColor = resolveToken("--chart-grid")
        const textColor = resolveToken("--chart-axis-text")
        const locale = language === "fr" ? "fr-FR" : "en-US"
        const spacing = getChartSpacing()

        return {
            width: 800,
            height: getChartHeight(),
            padding: spacing.padding,
            plugins: [tooltipPlugin, scaleHookPlugin, ensureOneSeriesVisiblePlugin, touchInteractPlugin, cursorMarkerPlugin, recordMarkerPlugin, rangeSelectionPlugin],
            cursor: {
                y: false,
                points: cursorMarkerPoints,
                drag: { 
                    x: typeof window !== "undefined" ? window.innerWidth >= 640 : true, 
                    y: false, 
                    dist: MIN_SELECTION_PX,
                    setScale: typeof window !== "undefined" ? window.innerWidth >= 640 : true 
                }
            },
            scales: {
                x: {
                    time: true,
                    auto: false,
                    min: timeRangeRef.current?.from ?? 0,
                    max: timeRangeRef.current?.to ?? 0,
                    range: makeXScaleRange({
                        countNonNullValues: true,
                        getTimeRange: () => timeRangeRef.current
                    })
                },
                y: { auto: true }
            },
            axes: [
                {
                    stroke: textColor,
                    grid: { stroke: gridColor, width: 1 },
                    ticks: { stroke: gridColor, width: 1 },
                    values: (_u: uPlot, vals: number[]) => vals.map(v => formatAxisTick(v, language, locale))
                },
                {
                    ...spacing.yAxis,
                    stroke: textColor,
                    grid: { stroke: gridColor, width: 1 },
                    ticks: { ...spacing.yAxis.ticks, stroke: gridColor, width: 1 },
                    values: (_u: uPlot, vals: number[]) => vals.map(v => Math.round(v).toString())
                }
            ],
            series: [
                {
                    label: t("common.date"),
                    value: (_u: uPlot, val: number) => {
                        if (val == null) return ""
                        return formatTooltipDateTime(val, language, locale, t("common.time"))
                    }
                },
                {
                    label: mainLabel ?? t("common.players_maj"),
                    stroke: strokeColor,
                    fill: fillColor,
                    width: 2,
                    spanGaps: false,
                    value: (_u: uPlot, val: number) => {
                        if (val == null) return ""
                        return formatNumber(language, Math.round(val)) + ` ${t("common.players")}`
                    }
                },
                ...(comparisonLabel === undefined ? [] : [{
                    label: comparisonLabel,
                    stroke: resolveToken("--info"),
                    width: 2,
                    spanGaps: false,
                    value: (_u: uPlot, val: number) => {
                        if (val == null) return ""
                        return formatNumber(language, Math.round(val)) + ` ${t("common.players")}`
                    }
                }])
            ]
        } as uPlot.Options
    }, [theme, tooltipPlugin, touchInteractPlugin, rangeSelectionPlugin, recordMarkerPlugin, language, t, hasData, mainLabel, comparisonLabel])

    const toolbar = (
        // The header outgrows the controls on a shared line; once wrapped, the controls fill their own line.
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <div className="min-w-0 grow-[999]">{header}</div>
            {/* Keeps its place while loading: it fills a line of its own on phones. */}
            <span className={cn("text-xs text-muted-foreground whitespace-nowrap", !hasData && "invisible")}>
                {t("common.pointsCount", { count: String(data.length) })}
            </span>
            {timeSelector && <div className="max-w-full grow">{timeSelector}</div>}
        </div>
    )

    if (!hasData) {
        return (
            <div className="w-full space-y-4">
                {toolbar}
                {notice}
                <ChartFrame overlay={overlay} hasChart={false}>
                    <div className="absolute inset-0 flex items-center justify-center">
                        {!isLoading && (
                            <div className="w-full flex items-center justify-center">
                                {isRateLimited ? (
                                    <div className="flex flex-col items-center gap-3 py-4 text-center">
                                        <p className="text-muted-foreground font-medium">
                                            {t("common.rateLimited")}
                                        </p>
                                        {onRetry && (
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={onRetry}
                                            >
                                                {t("common.retry")}
                                            </Button>
                                        )}
                                    </div>
                                ) : (
                                    <p className="text-center py-4 text-muted-foreground font-medium">
                                        {t("common.noDataForRange")}
                                    </p>
                                )}
                            </div>
                        )}
                    </div>
                </ChartFrame>
            </div>
        )
    }

    return (
        <div className="w-full space-y-4">
            {toolbar}
            {notice}

            <ChartFrame
                chartContainerRef={containerRef}
                title={`${t("common.players_on")} ${serverName}`}
                overlay={overlay}
                isLoading={isLoading}
                isZoomed={isZoomed}
                onResetZoom={handleResetZoom}
            >
                <ClientOnly fallback={<div style={{ height: options.height }} className="w-full" />}>
                    <div ref={curveRef} className="curve-draw">
                        <UplotReact
                            options={options}
                            data={chartData}
                            onCreate={(chart) => {
                                chartRef.current = chart
                                sizeChartToContainer(chart, containerRef.current)
                            }}
                        />
                    </div>
                </ClientOnly>
            </ChartFrame>
        </div>
    )
}
