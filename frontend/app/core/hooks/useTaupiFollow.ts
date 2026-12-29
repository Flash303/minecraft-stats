import { useEffect, type RefObject } from "react"

/** Distance (px) at which the eyes have moved as far as they can. */
const GAZE_REACH_PX = 160
/** How far the light moves over the body, in SVG units. */
const LIGHT = 60
const STRETCH = 0.05
/** Time constant of the follow-through: higher is softer. */
const SMOOTHING_MS = 90

interface TaupiParts {
    /** Fixed box the pointer is measured from. */
    stage: RefObject<HTMLElement | SVGSVGElement | null>
    body: RefObject<HTMLElement | SVGGElement | null>
    eyes: RefObject<SVGGElement | null>
    glow?: RefObject<HTMLElement | null>
    light?: RefObject<SVGRadialGradientElement | null>
    /** How far the eyes move, in SVG units. 0: it does not follow at all. */
    gaze: number
    /** How far the body leans, in degrees. */
    lean: number
}

interface Pose {
    eyesX: number
    eyesY: number
    /** Pointer position around Taupi, from -1 to 1 on each axis. */
    x: number
    y: number
}

const REST: Pose = { eyesX: 0, eyesY: 0, x: 0, y: 0 }
const POSE_KEYS = ["eyesX", "eyesY", "x", "y"] as const

function clamp(value: number) {
    return Math.min(1, Math.max(-1, value))
}

function poseTowards(box: DOMRect, pointer: { x: number; y: number }, reach: number): Pose {
    const dx = pointer.x - (box.left + box.width / 2)
    const dy = pointer.y - (box.top + box.height / 2)
    const distance = Math.hypot(dx, dy) || 1
    const gaze = reach * Math.min(1, distance / GAZE_REACH_PX)
    return {
        eyesX: (dx / distance) * gaze,
        eyesY: (dy / distance) * gaze,
        x: clamp(dx / (window.innerWidth / 2)),
        y: clamp(dy / (window.innerHeight / 2)),
    }
}

/**
 * Taupi follows the mouse: it looks at it, leans and stretches towards it,
 * and the light turns with it. Mouse only, and no frame is spent once it has
 * settled. With reduced motion, only the eyes move.
 */
export function useTaupiFollow({ stage, body, eyes, glow, light, gaze, lean }: TaupiParts) {
    useEffect(() => {
        if (gaze === 0 || !window.matchMedia("(hover: hover)").matches) return
        const isCalm = window.matchMedia("(prefers-reduced-motion: reduce)").matches

        let pointer: { x: number; y: number } | null = null
        const pose = { ...REST }
        let frame = 0
        let lastTime = 0

        const draw = () => {
            eyes.current?.setAttribute("transform", `translate(${pose.eyesX} ${pose.eyesY})`)
            if (isCalm) return
            light?.current?.setAttribute("gradientTransform", `translate(${pose.x * LIGHT} ${pose.y * LIGHT * 0.4})`)
            if (body.current) body.current.style.transform = `skewX(${-pose.x * lean}deg) scaleY(${1 - pose.y * STRETCH})`
            if (glow?.current) glow.current.style.transform = `translate(${pose.x * 8}%, ${pose.y * 5}%)`
        }

        const step = (time: number) => {
            const box = stage.current?.getBoundingClientRect()
            // Scrolled away: nothing to draw until the next move.
            if (!box || box.bottom < 0) {
                frame = 0
                return
            }
            const target = pointer ? poseTowards(box, pointer, gaze) : REST
            const elapsed = Math.min(50, time - lastTime)
            lastTime = time
            let distance = 0
            for (const key of POSE_KEYS) {
                pose[key] += (target[key] - pose[key]) * (1 - Math.exp(-elapsed / SMOOTHING_MS))
                distance = Math.max(distance, Math.abs(target[key] - pose[key]))
            }
            draw()
            frame = distance > 0.002 ? requestAnimationFrame(step) : 0
        }

        const wake = () => {
            if (frame) return
            lastTime = performance.now()
            frame = requestAnimationFrame(step)
        }
        const handleMove = (event: PointerEvent) => {
            // Some phones claim to have a mouse: a finger must not leave Taupi leaning.
            if (event.pointerType === "touch") return
            pointer = { x: event.clientX, y: event.clientY }
            wake()
        }
        const handleLeave = () => {
            pointer = null
            wake()
        }

        const page = document.documentElement
        window.addEventListener("pointermove", handleMove, { passive: true })
        page.addEventListener("pointerleave", handleLeave)
        return () => {
            cancelAnimationFrame(frame)
            window.removeEventListener("pointermove", handleMove)
            page.removeEventListener("pointerleave", handleLeave)
        }
    }, [stage, body, eyes, glow, light, gaze, lean])
}
