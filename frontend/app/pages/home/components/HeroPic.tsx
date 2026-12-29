import { useEffect, useRef, useState } from "react"
import { useBlink } from "@/core/hooks/useBlink"
import { usePicFollow } from "@/core/hooks/usePicFollow"

const SMILE_MS = 1400

/**
 * Le Pic of the home page: it springs out of the line that closes the hero,
 * sends a wave through it, then follows the mouse. A click makes it bounce.
 */
export function HeroPic() {
    const stage = useRef<HTMLDivElement>(null)
    const spring = useRef<HTMLDivElement>(null)
    const body = useRef<HTMLDivElement>(null)
    const glow = useRef<HTMLDivElement>(null)
    const eyes = useRef<SVGGElement>(null)
    const light = useRef<SVGRadialGradientElement>(null)
    const [isSmiling, setIsSmiling] = useState(false)

    usePicFollow({ stage, body, eyes, glow, light, gaze: 7, lean: 9 })
    useBlink(eyes)

    useEffect(() => {
        if (!isSmiling) return
        const timer = setTimeout(() => setIsSmiling(false), SMILE_MS)
        return () => clearTimeout(timer)
    }, [isSmiling])

    const bounce = () => {
        setIsSmiling(true)
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
        spring.current?.animate(
            [
                { transform: "none" },
                { transform: "scale(1.08, 0.75)", offset: 0.18 },
                { transform: "scale(0.9, 1.09)", offset: 0.45 },
                { transform: "scale(1.05, 0.9)", offset: 0.72 },
                { transform: "none" },
            ],
            { duration: 620, easing: "ease-in-out" },
        )
    }

    return (
        // Its ground is the middle of the 4px line (top-0.5), and every move starts from there:
        // whatever the stretch, it neither leaves the line nor sticks out below it.
        <div ref={stage} aria-hidden="true" className="relative top-0.5 mt-5 w-[72%] max-w-[480px] sm:mt-6 sm:w-full">
            <div ref={glow} className="absolute inset-x-[-12%] top-[-8%] bottom-0">
                <div className="pic-glow size-full" />
            </div>
            <div className="pic-wave" />
            <div className="pic-spring relative">
                <div ref={spring} className="origin-bottom">
                    <div ref={body} className="origin-bottom">
                        <svg viewBox="0 0 400 170" className="block w-full overflow-visible">
                            <defs>
                                <radialGradient ref={light} id="pic-light" gradientUnits="userSpaceOnUse" cx="180" cy="30" r="120">
                                    <stop offset="0" stopColor="#fff" stopOpacity="0.38" />
                                    <stop offset="1" stopColor="#fff" stopOpacity="0" />
                                </radialGradient>
                            </defs>
                            <g onClick={bounce} className="cursor-pointer">
                                <path d={BODY} className="fill-chart-1" />
                                <path d={BODY} fill="url(#pic-light)" />
                                <g className="pic-wake">
                                    <g ref={eyes} className="fill-primary-foreground">
                                        {isSmiling ? (
                                            <path
                                                className="pic-eye stroke-primary-foreground"
                                                d="M168 66q11-15 22 0M210 66q11-15 22 0"
                                                fill="none"
                                                strokeWidth="8"
                                                strokeLinecap="round"
                                            />
                                        ) : (
                                            <>
                                                <rect className="pic-eye" x="172" y="48" width="14" height="27" rx="7" />
                                                <rect className="pic-eye" x="214" y="48" width="14" height="27" rx="7" />
                                            </>
                                        )}
                                    </g>
                                </g>
                            </g>
                        </svg>
                    </div>
                </div>
            </div>
        </div>
    )
}

/** Starts far out (x=-40 to 440), hidden in the line, to leave it with a gentle slope. */
const BODY = "M-40 170C96 170 108 6 200 6S304 170 440 170Z"
