/**
 * Fullscreen charts are rotated 90° clockwise with CSS when the device cannot
 * switch to landscape (see ChartFrame). Pointer events and bounding rects stay
 * in viewport space, so they must be converted to the chart's own axes.
 */
export function isChartRotated(el: Element): boolean {
    return el.closest('[data-chart-rotated]') != null;
}

interface ViewportRect {
    left: number;
    top: number;
    width: number;
    height: number;
}

/** Position and size of a rect along the chart's own axes. */
export function toChartRect(rect: ViewportRect, rotated: boolean, viewportWidth: number): ViewportRect {
    if (!rotated) return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
    return {
        left: rect.top,
        top: viewportWidth - rect.left - rect.width,
        width: rect.height,
        height: rect.width,
    };
}

/** Viewport coordinates expressed along the chart's own axes. */
export function toChartPoint(
    { clientX, clientY }: { clientX: number; clientY: number },
    rotated: boolean,
    viewportWidth: number,
): { x: number; y: number } {
    return rotated ? { x: clientY, y: viewportWidth - clientX } : { x: clientX, y: clientY };
}
