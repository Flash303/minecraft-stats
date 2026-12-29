import { useEffect, useRef } from "react"

/** Distance (px) at which the eyes have moved as far as they can. */
const FULL_REACH = 160

/**
 * Makes the eyes of Le Pic follow the mouse. Put the ref on the SVG group of
 * the eyes; `reach` is how far they move, in SVG units.
 */
export function useGaze(reach: number) {
    const ref = useRef<SVGGElement>(null)

    useEffect(() => {
        if (!window.matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return

        let frame = 0
        const handleMove = (event: PointerEvent) => {
            cancelAnimationFrame(frame)
            frame = requestAnimationFrame(() => {
                const eyes = ref.current
                // The box of the whole drawing: that of the eyes moves with them.
                const box = eyes?.ownerSVGElement?.getBoundingClientRect()
                if (!eyes || !box) return
                const dx = event.clientX - (box.left + box.width / 2)
                const dy = event.clientY - (box.top + box.height / 2)
                const distance = Math.hypot(dx, dy) || 1
                const amount = reach * Math.min(1, distance / FULL_REACH)
                eyes.setAttribute("transform", `translate(${(dx / distance) * amount} ${(dy / distance) * amount})`)
            })
        }
        window.addEventListener("pointermove", handleMove, { passive: true })
        return () => {
            cancelAnimationFrame(frame)
            window.removeEventListener("pointermove", handleMove)
        }
    }, [reach])

    return ref
}
