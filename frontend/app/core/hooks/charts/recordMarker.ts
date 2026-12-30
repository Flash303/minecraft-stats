import { useLayoutEffect, useMemo, useRef } from 'react';
import type uPlot from 'uplot';
import { computeLabelLeft } from './rangeSelection';

/** Space between the curve and its label, where the stem is drawn (px). */
const STEM_HEIGHT = 12;
/** The label may use the padding above the plot, not more. */
const MIN_LABEL_TOP = -16;

/** How long after its ping a record can be saved (s): the worker first finishes its round. */
const MAX_SAVE_DELAY = 60;

/**
 * Date of the ping that set a record. `recordDate` is when it was saved, a few
 * seconds later: enough to point at the next ping, which is lower.
 */
export function findRecordPingDate(
    pings: { date: number; value: number }[],
    record: { date: number; players: number },
): number {
    const ping = pings.findLast(
        ({ date, value }) => value === record.players && date <= record.date && date >= record.date - MAX_SAVE_DELAY,
    );
    return ping?.date ?? record.date;
}

/**
 * Index of the point containing a ping: the last one that starts before it,
 * since averages are dated from the start of their interval. Empty points only
 * mark the gaps, or the dates of the compared period.
 */
export function findPointIndex(
    dates: ArrayLike<number>,
    values: ArrayLike<number | null | undefined>,
    pingDate: number,
): number | null {
    let low = 0;
    let high = dates.length;
    while (low < high) {
        const middle = (low + high) >> 1;
        if (dates[middle] <= pingDate) low = middle + 1;
        else high = middle;
    }
    for (let i = low - 1; i >= 0; i--) {
        if (values[i] != null) return i;
    }
    return null;
}

/** Points at the all-time record on the first curve, when the period shows it. */
export function createRecordMarkerPlugin(getDate: () => number | undefined, text: string): uPlot.Plugin {
    let root: HTMLDivElement | null = null;
    let label: HTMLDivElement;

    const locate = (u: uPlot): { left: number; top: number } | null => {
        const date = getDate();
        const { min, max } = u.scales.x;
        if (date == null || min == null || max == null || date < min || date > max || !u.series[1].show) return null;
        const idx = findPointIndex(u.data[0], u.data[1], date);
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

export function useRecordMarkerPlugin(date: number | undefined, text: string) {
    // Read on each draw: the exact date comes with the data, and must not
    // create the chart again. A layout effect runs before the chart is redrawn.
    const dateRef = useRef(date);
    useLayoutEffect(() => {
        dateRef.current = date;
    }, [date]);
    // eslint-disable-next-line react-hooks/refs
    return useMemo<uPlot.Plugin>(() => createRecordMarkerPlugin(() => dateRef.current, text), [text]);
}
