import { useMemo, useRef, useEffect, useState } from "react"
import uPlot from "uplot"
import UplotReact from "uplot-react"
import "uplot/dist/uPlot.min.css"
import { cursorMarkerPlugin, cursorMarkerPoints } from "@/core/hooks/charts"
import { useTheme } from "@/core/hooks/useTheme"
import { useLanguage } from "@/core/contexts/LanguageContext"
import { prepareSingleChartData } from "@/core/lib/chartUtils"
import { INTERVAL_5M_MS } from "@/core/lib/time"
import { formatNumber } from "@/core/lib/utils"
import { resolveToken, withAlpha } from "@/core/lib/theme-colors"
import { ClientOnly } from "@/ui/components/ClientOnly"
import { MiniChartSkeleton } from "./MiniChartSkeleton"

interface PlayerDataPoint {
    date: number
    value: number
}

interface MiniChartProps {
    data?: PlayerDataPoint[] | null
    /** Height in pixels. */
    height?: number
    /** Shows the exact value and time of the hovered point. */
    interactive?: boolean
}

interface HoveredPoint {
    date: number
    value: number
    left: number
}

export function MiniChart({ data, height = 48, interactive = false }: MiniChartProps) {
    const { theme } = useTheme()
    const { t, language } = useLanguage()
    const [hovered, setHovered] = useState<HoveredPoint | null>(null)
    const chartRef = useRef<uPlot | null>(null)
    const containerRef = useRef<HTMLDivElement | null>(null)

    const chartData = useMemo(() => prepareSingleChartData(data || [], INTERVAL_5M_MS), [data])

    const options = useMemo(() => {
        const isDark = theme === "dark"
        const strokeColor = resolveToken("--chart-1")
        const fillColor = withAlpha(strokeColor, isDark ? 0.14 : 0.1)

        return {
            width: 160,
            height,
            cursor: interactive
                ? {
                    y: false,
                    drag: { x: false, y: false },
                    points: cursorMarkerPoints,
                }
                : { show: false },
            plugins: [cursorMarkerPlugin],
            hooks: {
                setCursor: [
                    (u: uPlot) => {
                        const { idx, left = -1 } = u.cursor
                        const value = idx == null ? null : u.data[1][idx]
                        // No value: outside the chart, or over a gap in the data.
                        setHovered(idx == null || value == null || left < 0 ? null : { date: u.data[0][idx], value, left })
                    },
                ],
            },
            legend: { show: false },
            scales: {
                x: { time: true },
                y: { auto: true }
            },
            axes: [
                { show: false },
                { show: false }
            ],
            series: [
                {},
                {
                    stroke: strokeColor,
                    fill: fillColor,
                    width: 2.5,
                    spanGaps: false,
                    points: { show: false }
                }
            ]
        } as uPlot.Options
    }, [theme, height, interactive])

    useEffect(() => {
        const handleResize = () => {
            if (chartRef.current && containerRef.current) {
                chartRef.current.setSize({
                    width: containerRef.current.clientWidth,
                    height
                })
            }
        }

        const resizeObserver = new ResizeObserver(handleResize)
        if (containerRef.current) {
            resizeObserver.observe(containerRef.current)
        }

        handleResize()

        return () => {
            resizeObserver.disconnect()
        }
    }, [chartData, height])

    if (!data) {
        // Skeleton (loading state)
        return <MiniChartSkeleton />
    }

    if (data.length === 0) {
        return <div className="h-full flex items-center justify-center text-xs text-muted-foreground">{t("common.noData")}</div>
    }

    return (
        <div ref={containerRef} style={{ height }} className="relative flex w-full items-center justify-end">
            <ClientOnly fallback={<MiniChartSkeleton />}>
                <div className="curve-draw">
                    <UplotReact
                        options={options}
                        data={chartData}
                        onCreate={(chart) => {
                            chartRef.current = chart
                            if (containerRef.current) {
                                chart.setSize({
                                    width: containerRef.current.clientWidth,
                                    height
                                })
                            }
                        }}
                    />
                </div>
            </ClientOnly>
            {hovered && (
                <div
                    // Follows the cursor, held inside the chart at both ends.
                    style={{ left: `clamp(5.5rem, ${hovered.left}px, 100% - 5.5rem)` }}
                    className="pointer-events-none absolute bottom-full z-20 mb-1 flex -translate-x-1/2 items-baseline gap-2 rounded-lg border bg-popover px-2.5 py-1 text-xs whitespace-nowrap text-popover-foreground shadow-md"
                >
                    <span className="font-bold tabular-nums">
                        {formatNumber(language, hovered.value)} {t("common.players")}
                    </span>
                    <span className="text-muted-foreground">
                        {new Date(hovered.date * 1000).toLocaleString(language, { weekday: "short", hour: "2-digit", minute: "2-digit" })}
                    </span>
                </div>
            )}
        </div>
    )
}
