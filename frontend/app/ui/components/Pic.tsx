import { cn } from "@/core/lib/utils"

/** Top of the bump in the 120x100 drawing, from the flattest to the highest. */
const FLAT = 72
const LOWEST = 54
const HIGHEST = 14

interface PicProps {
    /** Current players compared to the busiest moment, from 0 to 1. */
    level?: number
    /** Asleep: flat, grey, eyes closed. */
    isOffline?: boolean
    className?: string
}

/**
 * Le Pic, the mascot: a piece of the player curve with two eyes. Decorative
 * only, the number it illustrates must always be written next to it.
 */
export function Pic({ level = 0.4, isOffline = false, className }: PicProps) {
    const height = Math.min(1, Math.max(0, level))
    const top = isOffline ? FLAT : LOWEST - (LOWEST - HIGHEST) * height
    const eyes = top + (isOffline ? 13 : 17 + 5 * height)
    const path = isOffline
        ? `M4 96C22 96 34 ${top} 60 ${top}S98 96 116 96Z`
        : `M4 96C30 96 32 ${top} 60 ${top}S90 96 116 96Z`

    return (
        <svg
            viewBox="0 0 120 100"
            aria-hidden="true"
            className={cn("shrink-0", isOffline ? "text-muted-foreground" : "text-chart-1", className)}
        >
            <path d={path} fill="currentColor" stroke="currentColor" strokeWidth="6" strokeLinejoin="round" />
            {isOffline || height > 0.85 ? (
                <path
                    d={isOffline
                        ? `M46 ${eyes}h9M65 ${eyes}h9`
                        : `M46 ${eyes + 2}q4.5-6 9 0M65 ${eyes + 2}q4.5-6 9 0`}
                    fill="none"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    className={isOffline ? "stroke-card" : "stroke-primary-foreground"}
                />
            ) : (
                <g className="fill-primary-foreground">
                    <rect x="47.75" y={eyes - 5} width="5.5" height="10" rx="2.75" />
                    <rect x="66.75" y={eyes - 5} width="5.5" height="10" rx="2.75" />
                </g>
            )}
        </svg>
    )
}
