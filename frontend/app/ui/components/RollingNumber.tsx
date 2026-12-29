import { useState, type CSSProperties } from "react"
import { useLanguage } from "@/core/contexts/LanguageContext"
import { cn, formatNumber } from "@/core/lib/utils"

interface RollingNumberProps {
    value: number
    /** Also rolls up from zero when it first appears. */
    rollIn?: boolean
    className?: string
}

/**
 * A number whose digits roll to their new value, like a mechanical counter.
 * The real value is in the server HTML, and the motion is CSS only (see
 * `.rolling-digit` in index.css): it starts before hydration and costs no
 * React render per frame.
 */
export function RollingNumber({ value, rollIn = false, className }: RollingNumberProps) {
    const { language } = useLanguage()
    const text = formatNumber(language, value)

    return (
        <span dir="ltr" className={cn("relative inline-flex leading-none tabular-nums", className)}>
            <span className="sr-only">{text}</span>
            {[...text].map((char, index) => {
                // Counted from the right, so that the units stay the units when the number gets longer.
                const place = text.length - index
                return /\d/.test(char)
                    ? <RollingDigit key={place} digit={Number(char)} order={index} rollIn={rollIn} />
                    : <span key={place} aria-hidden="true" className="mx-[0.03em]">{char}</span>
            })}
        </span>
    )
}

function RollingDigit({ digit, order, rollIn }: { digit: number; order: number; rollIn: boolean }) {
    // Fixed at mount: a refresh during the first roll must not move its start.
    const [initialDigit] = useState(digit)
    const style = { "--digit": digit, "--initial-digit": initialDigit, "--order": order } as CSSProperties
    return (
        <span aria-hidden="true" className="rolling-digit" data-roll-in={rollIn || undefined} style={style}>
            <span />
        </span>
    )
}
