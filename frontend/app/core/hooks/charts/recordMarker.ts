import { useMemo } from 'react';
import type uPlot from 'uplot';
import { computeLabelLeft } from './rangeSelection';

/** Space between the curve and its label, where the stem is drawn (px). */
const STEM_HEIGHT = 12;
/** The label may use the padding above the plot, not more. */
const MIN_LABEL_TOP = -16;

/**
 * Index of the point showing a record. Points are averages dated from the start
 * of their interval, so the record belongs to the one before it or, when the
 * ping was saved a bit late, to the next: the higher wins.
 */
export function findRecordIndex(
    dates: ArrayLike<number>,
    values: ArrayLike<number | null | undefined>,
    recordDate: number,
): number | null {
    let low = 0;
    let high = dates.length;
    while (low < high) {
        const middle = (low + high) >> 1;
        if (dates[middle] <= recordDate) low = middle + 1;
        else high = middle;
    }
    const before = values[low - 1];
    const after = values[low];
    if (before == null) return after == null ? null : low;
    return after != null && after > before ? low : low - 1;
}

/** Points at the all-time record on the first curve, when the period shows it. */
export function createRecordMarkerPlugin(date: number | null | undefined, text: string): uPlot.Plugin {
    let root: HTMLDivElement | null = null;
    let label: HTMLDivElement;

    const locate = (u: uPlot): { left: number; top: number } | null => {
        const { min, max } = u.scales.x;
        if (date == null || min == null || max == null || date < min || date > max || !u.series[1].show) return null;
        const idx = findRecordIndex(u.data[0], u.data[1], date);
        if (idx == null) return null;
        const left = u.valToPos(u.data[0][idx], 'x');
        // The closest point may be on the other side of a gap in the data.
        if (left < 0 || left > u.over.clientWidth || Math.abs(left - u.valToPos(date, 'x')) > 20) return null;
        return { left, top: u.valToPos(u.data[1][idx]!, 'y') };
    };

    return {
        hooks: {
            init: (u: uPlot) => {
                root = document.createElement('div');
                root.className = 'chart-record';
                root.hidden = true;
                root.innerHTML = '<div class="chart-record-stem"></div><div class="chart-record-point"></div><div class="chart-record-label"></div>';
                label = root.lastElementChild as HTMLDivElement;
                label.textContent = text;
                u.over.appendChild(root);
            },
            draw: (u: uPlot) => {
                if (!root) return;
                const position = locate(u);
                root.hidden = position === null;
                if (!position) return;
                const { left, top } = position;
                const labelTop = Math.max(MIN_LABEL_TOP, top - STEM_HEIGHT - label.offsetHeight);
                root.style.setProperty('--x', `${left}px`);
                root.style.setProperty('--y', `${top}px`);
                label.style.left = `${computeLabelLeft(left, 0, label.offsetWidth, u.over.clientWidth)}px`;
                label.style.top = `${labelTop}px`;
            },
            destroy: () => {
                root?.remove();
                root = null;
            },
        },
    };
}

export function useRecordMarkerPlugin(date: number | null | undefined, text: string) {
    return useMemo<uPlot.Plugin>(() => createRecordMarkerPlugin(date, text), [date, text]);
}
