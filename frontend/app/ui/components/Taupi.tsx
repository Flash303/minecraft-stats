import { useRef, type ReactNode } from "react"
import { useBlink } from "@/core/hooks/useBlink"
import { useTaupiFollow } from "@/core/hooks/useTaupiFollow"
import { useTaupiGesture, type TaupiGesture } from "@/core/hooks/useTaupiGesture"
import type { ServerMood } from "@/core/lib/taupi-mood"
import { cn } from "@/core/lib/utils"

export type TaupiMood = ServerMood | "searching" | "lost" | "alert" | "duel" | "first" | "breathless"

type Eyes = "open" | "wide" | "smile" | "half" | "closed" | "dozing" | "lens" | "squeezed"

interface Look {
    /** Horizontal position of the summit, in the 120x100 drawing. */
    x: number
    /** Summit height. Left out: it follows `level`. */
    top?: number
    /** Start of the bump, its two left handles, its last handle and its end. */
    curve: [start: number, foot: number, shoulder: number, lastFoot: number, end: number]
    eyes: Eyes
    /** Space between the summit and the eyes. */
    eyesDepth: number
    /** Space between the two eyes. */
    eyesGap?: number
    gesture: TaupiGesture
}

/** Summit for the lowest and the highest level. */
const LOWEST = 54
const HIGHEST = 14

const UPRIGHT: Look["curve"] = [4, 30, 32, 90, 116]
const BOUNCE: TaupiGesture = {
    transforms: ["scale(1.05, 0.88)", "scale(0.96, 1.1)", "scale(1.03, 0.94)", "scale(0.99, 1.04)"],
    duration: 900,
}

const LOOKS: Record<TaupiMood, Look> = {
    // Leaning up, like a rising curve.
    happy: { x: 70, curve: [4, 34, 44, 96, 116], eyes: "smile", eyesDepth: 22, gesture: BOUNCE },
    // Sliding down the other way.
    worried: {
        x: 48, curve: [4, 24, 20, 86, 116], eyes: "open", eyesDepth: 24, eyesGap: 17,
        gesture: { transforms: Array.from({ length: 6 }, (_, i) => `translateX(${i % 2 ? 1.6 : -1.6}px)`), duration: 520 },
    },
    calm: { x: 60, curve: UPRIGHT, eyes: "half", eyesDepth: 21, gesture: { transforms: ["scale(0.99, 1.06)"], duration: 2200 } },
    record: {
        x: 60, top: 16, curve: UPRIGHT, eyes: "smile", eyesDepth: 26,
        gesture: { transforms: ["scale(1.08, 0.8)", "scale(0.92, 1.14)", "scale(1.05, 0.9)", "scale(0.97, 1.06)"], duration: 1000 },
    },
    surprised: {
        x: 60, top: 10, curve: [4, 48, 42, 72, 116], eyes: "wide", eyesDepth: 34, eyesGap: 14,
        gesture: { transforms: ["scale(1.06, 0.84)", "scale(0.9, 1.12)", "scale(0.9, 1.1)"], duration: 700 },
    },
    sleepy: { x: 60, top: 64, curve: [4, 24, 30, 96, 116], eyes: "dozing", eyesDepth: 16, gesture: { transforms: ["scale(1.04, 0.82)", "scale(1.04, 0.8)", "scale(0.99, 1.05)"], duration: 2600 } },
    new: { x: 42, top: 58, curve: [6, 24, 24, 60, 78], eyes: "open", eyesDepth: 16, eyesGap: 11, gesture: { transforms: ["skewX(-14deg)", "skewX(-14deg)"], duration: 1500 } },
    asleep: { x: 60, top: 72, curve: [4, 22, 34, 98, 116], eyes: "closed", eyesDepth: 13, gesture: { transforms: ["scale(1, 1.12)"], duration: 3000 } },
    searching: { x: 60, top: 32, curve: UPRIGHT, eyes: "lens", eyesDepth: 23, gesture: { transforms: ["skewX(9deg)", "skewX(9deg)", "skewX(-9deg)", "skewX(-9deg)"], duration: 2400 } },
    lost: { x: 60, top: 34, curve: UPRIGHT, eyes: "open", eyesDepth: 24, eyesGap: 26, gesture: { transforms: ["skewX(6deg)", "skewX(-6deg)"], duration: 2400 } },
    alert: { x: 60, top: 46, curve: UPRIGHT, eyes: "open", eyesDepth: 13, gesture: { transforms: ["scale(1.03, 0.92)", "scale(0.97, 1.09)", "scale(0.97, 1.09)"], duration: 1100 } },
    duel: { x: 38, top: 32, curve: [2, 22, 20, 54, 74], eyes: "open", eyesDepth: 25, eyesGap: 11, gesture: { transforms: ["skewX(-8deg)", "skewX(-8deg)", "skewX(4deg)"], duration: 1500 } },
    first: { x: 60, top: 36, curve: UPRIGHT, eyes: "smile", eyesDepth: 22, gesture: BOUNCE },
    // Ran too fast: leaning forward, catching its breath.
    breathless: {
        x: 78, top: 40, curve: [28, 52, 54, 104, 118], eyes: "squeezed", eyesDepth: 22, eyesGap: 20,
        gesture: { transforms: Array.from({ length: 6 }, (_, i) => i % 2 ? "scale(0.98, 1.06)" : "scale(1.05, 0.86)"), duration: 2100 },
    },
}

interface TaupiProps {
    mood?: TaupiMood
    /** Current players compared to the busiest moment, from 0 to 1: the height of the moods that have none of their own. */
    level?: number
    /** Plays the gesture of the mood right away, for example under the mouse. */
    isActive?: boolean
    className?: string
}

/**
 * Taupi, the mascot: a piece of the player curve with two eyes. Decorative
 * only: what it expresses must always be written next to it.
 */
export function Taupi({ mood = "calm", level = 0.4, isActive = false, className }: TaupiProps) {
    const stage = useRef<SVGSVGElement>(null)
    const gestureRef = useRef<SVGGElement>(null)
    const body = useRef<SVGGElement>(null)
    const eyes = useRef<SVGGElement>(null)

    const look = LOOKS[mood]
    const isAsleep = mood === "asleep"
    useBlink(eyes)
    useTaupiGesture(gestureRef, look.gesture, isActive)
    // Barely leans: the slope of the body is part of the expression.
    useTaupiFollow({ stage, body, eyes, gaze: isAsleep ? 0 : 2.2, lean: 3 })

    const top = look.top ?? LOWEST - (LOWEST - HIGHEST) * Math.min(1, Math.max(0, level))
    const [start, foot, shoulder, lastFoot, end] = look.curve
    const path = `M${start} 96C${foot} 96 ${shoulder} ${top} ${look.x} ${top}S${lastFoot} 96 ${end} 96Z`

    return (
        <svg
            ref={stage}
            viewBox="0 0 120 100"
            aria-hidden="true"
            className={cn("taupi-grow shrink-0 overflow-visible", isAsleep ? "text-muted-foreground" : "text-chart-1", className)}
        >
            <Backdrop mood={mood} />
            <g ref={gestureRef} className="taupi-ground">
                <g ref={body} className="taupi-ground">
                    {mood === "lost" ? (
                        // No data: the curve is only a dotted outline.
                        <path d={path.replace("Z", "")} fill="none" stroke="currentColor" strokeWidth="3.5" strokeDasharray="7 7" strokeLinecap="round" />
                    ) : (
                        <path d={path} className="taupi-body" fill="currentColor" stroke="currentColor" strokeWidth="6" strokeLinejoin="round" />
                    )}
                    {mood === "first" && (
                        <path d="M46 32V16l7 6 7-10 7 10 7-6v16Z" className="fill-chart-5 stroke-chart-5" strokeWidth="3" strokeLinejoin="round" />
                    )}
                    {mood === "worried" && (
                        <path d={`M${look.x - 14} ${top + 17}l7-3M${look.x + 14} ${top + 17}l-7-3`} className="stroke-primary-foreground" strokeWidth="2.5" strokeLinecap="round" />
                    )}
                    <g
                        ref={eyes}
                        className={cn("fill-primary-foreground stroke-primary-foreground", isAsleep && "fill-card stroke-card", mood === "lost" && "fill-chart-1 stroke-chart-1")}
                    >
                        <EyePair kind={look.eyes} x={look.x} y={top + look.eyesDepth} gap={look.eyesGap ?? 19} />
                    </g>
                </g>
            </g>
        </svg>
    )
}

function EyePair({ kind, x, y, gap }: { kind: Eyes; x: number; y: number; gap: number }) {
    return (
        <>
            <Eye kind={kind === "dozing" ? "closed" : kind === "lens" ? "open" : kind} x={x - gap / 2} y={y} />
            <Eye kind={kind === "dozing" ? "open" : kind} x={x + gap / 2} y={y} isRight />
        </>
    )
}

function Eye({ kind, x, y, isRight = false }: { kind: Eyes; x: number; y: number; isRight?: boolean }) {
    const line = { fill: "none", strokeWidth: 3.5, strokeLinecap: "round", className: "taupi-eye" } as const
    switch (kind) {
        case "smile":
            return <path {...line} d={`M${x - 4.5} ${y + 2}q4.5-6 9 0`} />
        case "closed":
            return <path {...line} d={`M${x - 4.5} ${y}h9`} />
        case "squeezed": {
            // > on the left, < on the right.
            const inward = isRight ? -4 : 4
            return <path {...line} strokeLinejoin="round" d={`M${x - inward} ${y - 4.5}l${inward * 2} 4.5l${-inward * 2} 4.5`} />
        }
        case "half":
            return <path className="taupi-eye" stroke="none" d={`M${x - 4.5} ${y - 1}h9a4.5 5 0 0 1-9 0Z`} />
        case "wide":
            return <circle className="taupi-eye" stroke="none" cx={x} cy={y} r="4.8" />
        case "lens":
            return (
                <g>
                    <circle cx={x} cy={y} r="11" fill="#ffd2bd" strokeWidth="3.5" />
                    <path d={`M${x + 8.5} ${y + 8.5}l7 8`} strokeWidth="4.5" strokeLinecap="round" />
                    <rect stroke="none" x={x - 3.5} y={y - 6.5} width="7" height="13" rx="3.5" />
                </g>
            )
        default:
            return <rect className="taupi-eye" stroke="none" x={x - 2.75} y={y - 5} width="5.5" height="10" rx="2.75" />
    }
}

/** What stands around Taupi, taken from the vocabulary of the charts. */
function Backdrop({ mood }: { mood: TaupiMood }): ReactNode {
    const dotted = { fill: "none", strokeWidth: 2.5, strokeDasharray: "4 5", strokeLinecap: "round", className: "stroke-muted-foreground" } as const
    switch (mood) {
        case "record":
            // The former record, left behind.
            return (
                <>
                    <path {...dotted} d="M4 34H116" />
                    <path d="M38 15l-7-6M82 15l7-6M60 7V1" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </>
            )
        case "new":
            // The curve still to come.
            return <path {...dotted} d="M84 90C95 86 99 62 114 52" />
        case "alert":
            return (
                <>
                    <circle cx="60" cy="22" r="6.5" fill="currentColor" />
                    <path d="M45 12a16 16 0 0 0 0 20M75 12a16 16 0 0 1 0 20" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </>
            )
        case "breathless":
            return <path d="M20 48H52M4 64H38M14 80H28" fill="none" className="stroke-muted-foreground" strokeWidth="3.5" strokeLinecap="round" />
        case "duel":
            return (
                <>
                    <path d="M48 96C66 96 64 56 82 56S98 96 116 96Z" className="fill-chart-2 stroke-chart-2" strokeWidth="6" strokeLinejoin="round" />
                    <g className="fill-primary-foreground">
                        <rect x="74" y="68" width="5" height="9" rx="2.5" />
                        <rect x="84" y="68" width="5" height="9" rx="2.5" />
                    </g>
                </>
            )
        default:
            return null
    }
}
