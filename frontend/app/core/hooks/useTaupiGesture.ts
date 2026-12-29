import { useEffect, type RefObject } from "react"

const FIRST_GESTURE_MS = 1400
const GESTURE_INTERVAL_MS = 6500

export interface TaupiGesture {
    /** Transforms from the ground: scale, skew or a slide along it, never up, to keep Taupi on its line. */
    transforms: string[]
    duration: number
}

/**
 * Plays the short gesture of a mood now and then, and right away when
 * `isActive` turns true. Nothing runs in between, to spare phones.
 */
export function useTaupiGesture(ref: RefObject<SVGGElement | null>, gesture: TaupiGesture, isActive: boolean) {
    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return

        const play = () => {
            if (document.hidden) return
            ref.current?.animate(
                { transform: ["none", ...gesture.transforms, "none"] },
                { duration: gesture.duration, easing: "ease-in-out" }
            )
        }
        const first = setTimeout(play, isActive ? 0 : FIRST_GESTURE_MS)
        const timer = setInterval(play, GESTURE_INTERVAL_MS)
        return () => {
            clearTimeout(first)
            clearInterval(timer)
        }
    }, [ref, gesture, isActive])
}
