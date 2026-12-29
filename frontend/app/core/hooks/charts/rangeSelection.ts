import { useMemo } from 'react';
import type uPlot from 'uplot';
import { colorAt, seriesColor } from './cursorMarker';

/** Below this distance (px) a drag is a click: no selection, no zoom. */
export const MIN_SELECTION_PX = 6;

/** True while the user is dragging a selection on the chart. */
export function isSelectingRange(u: uPlot): boolean {
    // `_x` is how uPlot flags a drag in progress; it is missing from its types.
    const drag = u.cursor.drag as { _x?: boolean } | undefined;
    return drag?._x === true && u.select.width > 0;
}

/** Length of a selection with its two largest units, e.g. "2 days 4 hr". */
export function formatSelectionDuration(seconds: number, language: string): string {
    const units = (parts: [number, string][]) => parts
        .filter(([value], i) => value > 0 || (i === 0 && parts.length === 1))
        .map(([value, unit]) => new Intl.NumberFormat(language, { style: 'unit', unit, unitDisplay: 'short' }).format(value))
        .join(' ');

    if (seconds < 59.5) return units([[Math.round(seconds), 'second']]);
    const minutes = Math.round(seconds / 60);
    if (minutes < 24 * 60) return units([[Math.floor(minutes / 60), 'hour'], [minutes % 60, 'minute']]);
    const hours = Math.round(minutes / 60);
    return units([[Math.floor(hours / 24), 'day'], [hours % 24, 'hour']]);
}

/** Start and end of a selection; the day is written once when both share it. */
export function formatSelectionDates(from: number, to: number, language: string): string {
    return new Intl.DateTimeFormat(language === 'fr' ? 'fr-FR' : 'en-US', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: language !== 'fr',
    }).formatRange(from * 1000, to * 1000);
}

/** Keeps the label centered on the selection without leaving the plot. */
export function computeLabelLeft(left: number, width: number, labelWidth: number, plotWidth: number): number {
    return Math.max(0, Math.min(plotWidth - labelWidth, left + (width - labelWidth) / 2));
}

function addDiv(parent: HTMLElement, className: string): HTMLDivElement {
    const el = document.createElement('div');
    el.className = className;
    parent.appendChild(el);
    return el;
}

/**
 * Selection of a period by dragging: the curve stays bright between two hover
 * markers, the rest of the chart fades (styles in index.css).
 */
export function createRangeSelectionPlugin(language: string): uPlot.Plugin {
    let root: HTMLDivElement | null = null;
    let veils: HTMLDivElement[] = [];
    let edges: HTMLDivElement[] = [];
    let duration: HTMLDivElement;
    let dates: HTMLDivElement;
    let label: HTMLDivElement;

    const hide = (u: uPlot) => {
        if (root) root.hidden = true;
        delete u.over.dataset.selecting;
    };

    const placeEdge = (u: uPlot, edge: HTMLDivElement, left: number) => {
        const idx = u.posToIdx(left);
        edge.style.left = `${left}px`;
        edge.style.setProperty('--cursor-color', colorAt(u, idx) || 'var(--muted-foreground)');

        const points = edge.querySelectorAll<HTMLElement>('.chart-range-point');
        points.forEach((point, i) => {
            const series = u.series[i + 1];
            const value = series.show ? u.data[i + 1]?.[idx] : null;
            point.hidden = value == null;
            if (value == null) return;
            const x = u.valToPos(u.data[0][idx], 'x') - left;
            const y = u.valToPos(value, series.scale ?? 'y');
            point.style.transform = `translate(${x}px, ${y}px)`;
            point.style.background = seriesColor(u, i + 1);
        });
    };

    return {
        hooks: {
            init: (u: uPlot) => {
                root = addDiv(u.over, 'chart-range');
                root.hidden = true;
                veils = [0, 1].map(() => addDiv(root!, 'chart-range-veil'));
                edges = [0, 1].map(() => {
                    const edge = addDiv(root!, 'chart-range-edge');
                    addDiv(edge, 'chart-range-line');
                    for (let i = 1; i < u.series.length; i++) addDiv(edge, 'chart-range-point');
                    return edge;
                });
                label = addDiv(root, 'chart-range-label');
                duration = addDiv(label, 'font-bold');
                dates = addDiv(label, 'text-muted-foreground');
            },
            setCursor: (u: uPlot) => {
                if (!root) return;
                if (!isSelectingRange(u)) return hide(u);

                const { left, width } = u.select;
                const plotWidth = u.over.clientWidth;
                const from = u.posToVal(left, 'x');
                const to = u.posToVal(left + width, 'x');

                root.hidden = false;
                u.over.dataset.selecting = '';
                // The curve is stroked slightly past both sides of the plot.
                veils[0].style.cssText = `left: -2px; width: ${left + 2}px`;
                veils[1].style.cssText = `left: ${left + width}px; right: -2px`;
                placeEdge(u, edges[0], left);
                placeEdge(u, edges[1], left + width);
                duration.textContent = formatSelectionDuration(to - from, language);
                dates.textContent = formatSelectionDates(from, to, language);
                label.style.left = `${computeLabelLeft(left, width, label.offsetWidth, plotWidth)}px`;
            },
            // Fired on release, right before the zoom.
            setSelect: hide,
            destroy: () => {
                root?.remove();
                root = null;
            },
        },
    };
}

export function useRangeSelectionPlugin(language: string) {
    return useMemo<uPlot.Plugin>(() => createRangeSelectionPlugin(language), [language]);
}
