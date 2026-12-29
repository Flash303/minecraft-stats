import { cn } from "@/core/lib/utils"

/**
 * The brand mark: an "m" whose second arch is higher than the first, like a
 * rising curve, and a dot for the live value. The raster versions in `public/`
 * (tab, installed app, link previews) are drawn from this same shape.
 */
export function Logo({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 48 48" aria-hidden="true" className={cn("shrink-0", className)}>
            <rect width="48" height="48" rx="14" className="fill-primary" />
            <path
                d="M11 37V25.5a6.5 6.5 0 0 1 13 0V37M24 25.5V18a6.5 6.5 0 0 1 13 0V25.5"
                fill="none"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="stroke-primary-foreground"
            />
            <circle cx="37" cy="36.25" r="3.75" className="fill-primary-foreground" />
        </svg>
    )
}
