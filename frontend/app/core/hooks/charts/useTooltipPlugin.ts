import { useMemo, useRef } from 'react';
import uPlot from 'uplot';
import { formatTooltipDateTime } from '@/core/lib/chartUtils';
import { isSelectingRange } from './rangeSelection';
import { isChartRotated, toChartRect } from './chartRotation';

/** Lucide `Calendar` icon as static markup (the tooltip is raw HTML injected into uPlot's overlay). */
const CALENDAR_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-calendar shrink-0" aria-hidden="true"><path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/></svg>`;

export interface TooltipPluginOptions {
    language: string;
    t: (key: string) => string;
    renderRowsHtml: (u: uPlot, idx: number) => string;
    tooltipWidth?: number;
    deps?: unknown[];
}

export interface TooltipPositionInput {
    cursorLeft: number;
    cursorTop: number;
    overRectLeft: number;
    tooltipWidth: number;
    viewportWidth: number;
}

/** Computes tooltip coordinates relative to u.over while clamping horizontally within the viewport. */
export function computeTooltipPosition({
    cursorLeft,
    cursorTop,
    overRectLeft,
    tooltipWidth,
    viewportWidth,
}: TooltipPositionInput): { left: number; top: number } {
    const margin = 10;
    const offset = 15;
    let viewportLeft = overRectLeft + cursorLeft + offset;

    if (viewportLeft + tooltipWidth > viewportWidth - margin) {
        viewportLeft = overRectLeft + cursorLeft - tooltipWidth - offset;
    }
    if (viewportLeft < margin) {
        viewportLeft = margin;
    }

    return {
        left: viewportLeft - overRectLeft,
        top: cursorTop - offset,
    };
}

/** Custom HTML tooltip following the cursor (coalesced to one frame per paint). */
export function useTooltipPlugin({ language, t, renderRowsHtml, tooltipWidth = 160, deps = [] }: TooltipPluginOptions) {
    const tooltipRef = useRef<HTMLDivElement | null>(null);

    return useMemo<uPlot.Plugin>(() => {
        let overlay: HTMLDivElement | null = null;
        let lastRenderedIdx: number | null = null;
        let pendingFrame = 0;
        let latestU: uPlot | null = null;

        const hideOverlay = () => {
            lastRenderedIdx = null;
            if (overlay && overlay.style.display !== "none") overlay.style.display = "none";
        };

        const applyCursor = () => {
            pendingFrame = 0;
            const u = latestU;
            if (!u || !overlay) return;
            // The selection shows its own label.
            if (isSelectingRange(u)) return hideOverlay();

            const idx = u.cursor.idx;
            if (idx == null || idx < 0) return hideOverlay();

            const xVal = u.data[0]?.[idx];
            if (xVal == null) return hideOverlay();

            if (lastRenderedIdx !== idx) {
                const locale = language === "fr" ? "fr-FR" : "en-US";
                const dateTimeStr = formatTooltipDateTime(xVal, language, locale, t("common.time"));

                const rowsHtml = renderRowsHtml(u, idx);
                if (!rowsHtml) return hideOverlay();

                overlay.innerHTML = `
                    <div class="border-b border-border/60 pb-1.5 mb-1.5 text-muted-foreground font-semibold flex items-center gap-1.5">${CALENDAR_ICON_SVG}<span>${dateTimeStr}</span></div>
                    <div class="space-y-1">${rowsHtml}</div>
                `;
                lastRenderedIdx = idx;
            }

            overlay.style.display = "block";

            const rotated = isChartRotated(u.over);
            const rect = toChartRect(u.over.getBoundingClientRect(), rotated, window.innerWidth);
            const pos = computeTooltipPosition({
                cursorLeft: u.cursor.left ?? 0,
                cursorTop: u.cursor.top ?? 0,
                overRectLeft: rect.left,
                tooltipWidth: overlay.offsetWidth || tooltipWidth,
                viewportWidth: rotated ? window.innerHeight : window.innerWidth,
            });

            overlay.style.left = `${pos.left}px`;
            overlay.style.top = `${pos.top}px`;
        };

        return {
            hooks: {
                init: (u: uPlot) => {
                    const el = document.createElement("div");
                    el.className = "pointer-events-none absolute z-50 rounded-xl border border-border bg-popover/90 px-3.5 py-2.5 text-xs text-popover-foreground shadow-2xl backdrop-blur-md font-sans leading-relaxed max-w-[calc(100vw-20px)] transition-opacity duration-150";
                    el.style.display = "none";
                    el.style.minWidth = `${tooltipWidth}px`;
                    u.over.appendChild(el);
                    overlay = el;
                    tooltipRef.current = el;
                },
                setData: () => {
                    lastRenderedIdx = null;
                },
                setCursor: (u: uPlot) => {
                    latestU = u;
                    if (!pendingFrame) {
                        pendingFrame = requestAnimationFrame(applyCursor);
                    }
                },
                destroy: () => {
                    if (pendingFrame) {
                        cancelAnimationFrame(pendingFrame);
                        pendingFrame = 0;
                    }
                    latestU = null;
                    lastRenderedIdx = null;
                    overlay?.remove();
                    overlay = null;
                    tooltipRef.current = null;
                }
            }
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/use-memo
    }, [language, t, ...deps]);
}
