import { useRef, type ReactNode, type Ref } from "react"
import { Maximize2, Minimize2 } from "lucide-react"
import { useLanguage } from "@/core/contexts/LanguageContext"
import { useChartFullscreen } from "@/core/hooks/charts"
import { cn } from "@/core/lib/utils"
import { Button } from "@/ui/components/button"

interface ChartFrameProps {
    children: ReactNode
    /** Element the chart is sized to. */
    chartContainerRef?: Ref<HTMLDivElement>
    title?: string
    overlay?: ReactNode
    isLoading?: boolean
    /** False while there is no chart to enlarge (empty or error state). */
    hasChart?: boolean
    isZoomed?: boolean
    onResetZoom?: () => void
}

/**
 * Card hosting a chart: edge-to-edge on phones (cancels the PageContainer
 * gutter), with a fullscreen mode displayed in landscape. It keeps the height
 * of a chart with its title and legend, so that nothing moves while one loads.
 */
export function ChartFrame({ children, chartContainerRef, title, overlay, isLoading, hasChart = true, isZoomed, onResetZoom }: ChartFrameProps) {
    const { t } = useLanguage()
    const frameRef = useRef<HTMLDivElement | null>(null)
    const { isFullscreen, isRotated, toggleFullscreen } = useChartFullscreen(frameRef)
    const fullscreenLabel = t(isFullscreen ? "common.exitFullscreen" : "common.enterFullscreen")

    return (
        <div
            ref={frameRef}
            popover={isFullscreen ? "manual" : undefined}
            data-chart-fullscreen={isFullscreen || undefined}
            data-chart-rotated={isRotated || undefined}
            className={cn(
                "bg-card text-card-foreground flex flex-col",
                isFullscreen
                    ? "fixed top-0 left-0 right-auto bottom-auto z-50 m-0 touch-none overflow-hidden border-0 p-3"
                    : "relative -mx-4 min-h-[433px] border-y px-1 py-3 sm:mx-0 sm:min-h-[551px] sm:rounded-2xl sm:border-x sm:p-4 sm:shadow-card",
                isFullscreen && (isRotated
                    ? "h-dvw w-dvh origin-top-left translate-x-[100dvw] rotate-90"
                    : "h-full w-full")
            )}
        >
            {overlay}
            {(hasChart || isFullscreen) && (
                <div className="relative z-20 flex shrink-0 items-center gap-2 pr-2 pl-3 sm:px-0">
                    {/* Balances the buttons so the title is centered on the whole card. */}
                    <div className="hidden flex-1 sm:block" aria-hidden />
                    <p className="min-w-0 flex-1 truncate text-base font-bold sm:flex-initial sm:text-center sm:text-lg">{title}</p>
                    <div className="flex shrink-0 items-center justify-end gap-2 sm:flex-1">
                        {isZoomed && (
                            <Button variant="outline" size="sm" onClick={onResetZoom}>
                                {t("comparison.resetZoom")}
                            </Button>
                        )}
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={toggleFullscreen}
                            aria-label={fullscreenLabel}
                            title={fullscreenLabel}
                        >
                            {isFullscreen ? <Minimize2 /> : <Maximize2 />}
                        </Button>
                    </div>
                </div>
            )}
            <div
                ref={chartContainerRef}
                className={cn(
                    "min-h-0 w-full flex-1 transition-opacity duration-200",
                    isLoading ? "pointer-events-none opacity-30" : "opacity-100"
                )}
            >
                {children}
            </div>
        </div>
    )
}
