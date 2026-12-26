import { useMemo, useRef, useEffect } from "react"
import uPlot from "uplot"
import UplotReact from "uplot-react"
import "uplot/dist/uPlot.min.css"
import { useTheme } from "@/core/hooks/useTheme"
import { useLanguage } from "@/core/contexts/LanguageContext"
import { prepareSingleChartData } from "@/core/lib/chartUtils"
import { INTERVAL_5M_MS } from "@/core/lib/time"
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
}

export function MiniChart({ data, height = 48 }: MiniChartProps) {
    const { theme } = useTheme()
    const { t } = useLanguage()
    const chartRef = useRef<uPlot | null>(null)
    const containerRef = useRef<HTMLDivElement | null>(null)

    const chartData = useMemo(() => prepareSingleChartData(data || [], INTERVAL_5M_MS), [data])

    const options = useMemo(() => {
        const isDark = theme === "dark"
        const strokeColor = resolveToken("--info")
        const fillColor = withAlpha(strokeColor, isDark ? 0.1 : 0.05)

        return {
            width: 160,
            height,
            cursor: { show: false },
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
    }, [theme, height])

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
        return <div className="h-full flex items-center justify-center text-2xs text-muted-foreground font-medium italic">{t("common.noData")}</div>
    }

    return (
        <div ref={containerRef} style={{ height }} className="w-full overflow-hidden flex items-center justify-end">
            <ClientOnly fallback={<MiniChartSkeleton />}>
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
            </ClientOnly>
        </div>
    )
}
