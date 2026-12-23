import { useMemo } from 'react';
import uPlot from 'uplot';
import { isChartRotated, toChartPoint, toChartRect } from './chartRotation';

/** Creates the uPlot plugin for one-finger touch cursor, two-finger pinch zoom, and touch dismissal. */
export function createTouchInteractPlugin(): uPlot.Plugin {
    let cleanup: (() => void) | null = null;

    return {
        hooks: {
            ready: (u: uPlot) => {
                cleanup?.();
                const over = u.over;
                over.style.touchAction = "pan-y";

                let rect: ReturnType<typeof toChartRect> | null = null;
                let rotated = false;
                let isTap = false;
                let initialDist = 0;
                let initialXCenter = 0;
                let initialXMin = 0;
                let initialXMax = 0;
                let touchStartX = 0;
                let touchStartY = 0;
                let gesture: "undecided" | "scrub" | "scroll" = "undecided";
                let outsideTouch: { x: number; y: number } | null = null;

                const clearCursor = () => {
                    if (u.cursor.idx != null || (u.cursor.left != null && u.cursor.left >= 0)) {
                        u.setCursor({ left: -10, top: -10 });
                    }
                };

                const measureOver = () => toChartRect(over.getBoundingClientRect(), rotated, window.innerWidth);
                const toPoint = (touch: Touch) => toChartPoint(touch, rotated, window.innerWidth);

                const moveCursorTo = (touch: Touch) => {
                    rect = measureOver();
                    const { x, y } = toPoint(touch);
                    u.setCursor({
                        left: Math.max(0, Math.min(rect.width, x - rect.left)),
                        top: Math.max(0, Math.min(rect.height, y - rect.top)),
                    });
                };

                const handleTouchStart = (e: TouchEvent) => {
                    rotated = isChartRotated(over);
                    isTap = e.touches.length === 1;
                    if (e.touches.length === 1) {
                        const start = toPoint(e.touches[0]);
                        touchStartX = start.x;
                        touchStartY = start.y;
                        gesture = "undecided";
                    } else if (e.touches.length === 2) {
                        gesture = "undecided";
                        if (e.cancelable) e.preventDefault();
                        rect = measureOver();
                        const t0x = toPoint(e.touches[0]).x - rect.left;
                        const t1x = toPoint(e.touches[1]).x - rect.left;

                        initialDist = Math.abs(t1x - t0x);
                        initialXCenter = (t0x + t1x) / 2;

                        if (u.scales.x.min != null && u.scales.x.max != null) {
                            initialXMin = u.scales.x.min;
                            initialXMax = u.scales.x.max;
                        }
                    }
                };

                const handleTouchMove = (e: TouchEvent) => {
                    if (e.touches.length === 1) {
                        if (gesture === "scroll") return;

                        if (gesture === "undecided") {
                            const { x, y } = toPoint(e.touches[0]);
                            const dx = Math.abs(x - touchStartX);
                            const dy = Math.abs(y - touchStartY);
                            if (dy > 10 && dy > dx * 1.5) {
                                gesture = "scroll";
                                clearCursor();
                                return;
                            }
                            if (dx > 6 && dx >= dy) {
                                gesture = "scrub";
                            } else {
                                return;
                            }
                        }

                        if (e.cancelable) e.preventDefault();
                        moveCursorTo(e.touches[0]);
                    } else if (e.touches.length === 2) {
                        if (e.cancelable) e.preventDefault();
                        if (!rect) rect = measureOver();

                        const t0x = toPoint(e.touches[0]).x - rect.left;
                        const t1x = toPoint(e.touches[1]).x - rect.left;

                        const currentDist = Math.abs(t1x - t0x);
                        const currentXCenter = (t0x + t1x) / 2;

                        if (initialDist > 0 && currentDist > 0 && u.data[0] && u.data[0].length > 0) {
                            const scale = initialDist / currentDist;
                            const xValRange = initialXMax - initialXMin;
                            const pxRange = rect.width;

                            const centerVal = initialXMin + (initialXCenter / pxRange) * xValRange;
                            const newRange = xValRange * scale;

                            let newXMin = centerVal - (currentXCenter / pxRange) * newRange;
                            let newXMax = newXMin + newRange;

                            const dataMin = u.data[0][0];
                            const dataMax = u.data[0][u.data[0].length - 1];

                            if (dataMin != null && dataMax != null) {
                                if (newXMin < dataMin) {
                                    newXMin = dataMin;
                                    newXMax = Math.min(dataMax, newXMin + newRange);
                                } else if (newXMax > dataMax) {
                                    newXMax = dataMax;
                                    newXMin = Math.max(dataMin, newXMax - newRange);
                                }
                            }

                            u.setScale("x", { min: newXMin, max: newXMax });
                        }
                    }
                };

                // uPlot handles taps through emulated mouse events, which ignore the
                // CSS rotation: place the cursor here and skip them.
                const handleTouchEnd = (e: TouchEvent) => {
                    if (!rotated || !isTap || gesture !== "undecided") return;
                    if (e.cancelable) e.preventDefault();
                    moveCursorTo(e.changedTouches[0]);
                };

                const handleTouchCancel = () => {
                    if (gesture !== "scrub") {
                        clearCursor();
                    }
                    gesture = "undecided";
                };

                const cancelOutsideTouch = () => {
                    outsideTouch = null;
                };

                const handleDocumentTouchStart = (e: TouchEvent) => {
                    const target = e.target;
                    if (e.touches.length === 1 && target instanceof Node && !over.contains(target)) {
                        outsideTouch = {
                            x: e.touches[0].clientX,
                            y: e.touches[0].clientY,
                        };
                    } else {
                        outsideTouch = null;
                    }
                };

                const handleDocumentTouchMove = (e: TouchEvent) => {
                    if (!outsideTouch || e.touches.length !== 1) {
                        outsideTouch = null;
                        return;
                    }
                    const dx = Math.abs(e.touches[0].clientX - outsideTouch.x);
                    const dy = Math.abs(e.touches[0].clientY - outsideTouch.y);
                    if (dx > 10 || dy > 10) {
                        outsideTouch = null;
                    }
                };

                const handleDocumentTouchEnd = (e: TouchEvent) => {
                    if (!outsideTouch) return;
                    const touch = e.changedTouches[0];
                    if (touch) {
                        const dx = Math.abs(touch.clientX - outsideTouch.x);
                        const dy = Math.abs(touch.clientY - outsideTouch.y);
                        if (dx <= 10 && dy <= 10) {
                            clearCursor();
                        }
                    }
                    outsideTouch = null;
                };

                over.addEventListener("touchstart", handleTouchStart, { passive: false });
                over.addEventListener("touchmove", handleTouchMove, { passive: false });
                over.addEventListener("touchend", handleTouchEnd, { passive: false });
                over.addEventListener("touchcancel", handleTouchCancel, { passive: true });
                document.addEventListener("touchstart", handleDocumentTouchStart, { passive: true });
                document.addEventListener("touchmove", handleDocumentTouchMove, { passive: true });
                document.addEventListener("touchend", handleDocumentTouchEnd, { passive: true });
                document.addEventListener("touchcancel", cancelOutsideTouch, { passive: true });
                document.addEventListener("scroll", cancelOutsideTouch, { capture: true, passive: true });

                cleanup = () => {
                    over.removeEventListener("touchstart", handleTouchStart);
                    over.removeEventListener("touchmove", handleTouchMove);
                    over.removeEventListener("touchend", handleTouchEnd);
                    over.removeEventListener("touchcancel", handleTouchCancel);
                    document.removeEventListener("touchstart", handleDocumentTouchStart);
                    document.removeEventListener("touchmove", handleDocumentTouchMove);
                    document.removeEventListener("touchend", handleDocumentTouchEnd);
                    document.removeEventListener("touchcancel", cancelOutsideTouch);
                    document.removeEventListener("scroll", cancelOutsideTouch, { capture: true });
                    cleanup = null;
                };
            },
            destroy: () => {
                cleanup?.();
            }
        }
    };
}

/** One-finger cursor + two-finger pinch zoom on touch devices. */
export function useTouchInteractPlugin() {
    return useMemo<uPlot.Plugin>(() => createTouchInteractPlugin(), []);
}
