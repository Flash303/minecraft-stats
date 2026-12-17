import { useMemo } from 'react';
import uPlot from 'uplot';

/** Creates the uPlot plugin for one-finger touch cursor, two-finger pinch zoom, and touch dismissal. */
export function createTouchInteractPlugin(): uPlot.Plugin {
    let cleanup: (() => void) | null = null;

    return {
        hooks: {
            ready: (u: uPlot) => {
                cleanup?.();
                const over = u.over;
                over.style.touchAction = "pan-y";

                let rect: DOMRect | null = null;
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

                const handleTouchStart = (e: TouchEvent) => {
                    if (e.touches.length === 1) {
                        touchStartX = e.touches[0].clientX;
                        touchStartY = e.touches[0].clientY;
                        gesture = "undecided";
                    } else if (e.touches.length === 2) {
                        gesture = "undecided";
                        if (e.cancelable) e.preventDefault();
                        rect = over.getBoundingClientRect();
                        const t0 = e.touches[0];
                        const t1 = e.touches[1];
                        const t0x = t0.clientX - rect.left;
                        const t1x = t1.clientX - rect.left;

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
                            const dx = Math.abs(e.touches[0].clientX - touchStartX);
                            const dy = Math.abs(e.touches[0].clientY - touchStartY);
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
                        rect = over.getBoundingClientRect();
                        const left = Math.max(0, Math.min(rect.width, e.touches[0].clientX - rect.left));
                        const top = Math.max(0, Math.min(rect.height, e.touches[0].clientY - rect.top));
                        u.setCursor({ left, top });
                    } else if (e.touches.length === 2) {
                        if (e.cancelable) e.preventDefault();
                        if (!rect) rect = over.getBoundingClientRect();

                        const t0 = e.touches[0];
                        const t1 = e.touches[1];
                        const t0x = t0.clientX - rect.left;
                        const t1x = t1.clientX - rect.left;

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
                over.addEventListener("touchcancel", handleTouchCancel, { passive: true });
                document.addEventListener("touchstart", handleDocumentTouchStart, { passive: true });
                document.addEventListener("touchmove", handleDocumentTouchMove, { passive: true });
                document.addEventListener("touchend", handleDocumentTouchEnd, { passive: true });
                document.addEventListener("touchcancel", cancelOutsideTouch, { passive: true });
                document.addEventListener("scroll", cancelOutsideTouch, { capture: true, passive: true });

                cleanup = () => {
                    over.removeEventListener("touchstart", handleTouchStart);
                    over.removeEventListener("touchmove", handleTouchMove);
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
