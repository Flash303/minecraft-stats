import { useEffect, type RefObject } from "react"

const BLINK_INTERVAL_MS = 5200
const BLINK_DURATION_MS = 180

/**
 * Makes the eyes of Le Pic blink now and then. Put the ref on their SVG group.
 * A timer rather than an endless CSS animation, which would keep phones busy
 * on every frame between two blinks.
 */
export function useBlink(eyesRef: RefObject<SVGGElement | null>) {
    useEffect(() => {
        const timer = setInterval(() => {
            for (const eye of eyesRef.current?.children ?? []) {
                eye.animate({ transform: ["scaleY(1)", "scaleY(0.1)", "scaleY(1)"] }, BLINK_DURATION_MS)
            }
        }, BLINK_INTERVAL_MS)
        return () => clearInterval(timer)
    }, [eyesRef])
}
