import type uPlot from 'uplot';
import { resolveToken } from '@/core/lib/theme-colors';

/** Series colour as uPlot resolves it (it wraps `stroke` into a function). */
export function seriesColor(u: uPlot, seriesIdx: number): string {
    const { stroke } = u.series[seriesIdx];
    return String(typeof stroke === 'function' ? stroke(u, seriesIdx) : stroke);
}

/** Colour of the highest curve at a point; empty over a gap in the data. */
export function colorAt(u: uPlot, idx: number | null | undefined): string {
    let top = Infinity;
    let color = '';
    for (let i = 1; idx != null && i < u.series.length; i++) {
        const value = u.series[i].show ? u.data[i][idx] : null;
        if (value == null) continue;
        const y = u.valToPos(value, u.series[i].scale ?? 'y');
        if (y < top) {
            top = y;
            color = seriesColor(u, i);
        }
    }
    return color;
}

/** Hover marker: a capsule on each curve, in its colour (shape in index.css). */
export const cursorMarkerPoints: uPlot.Cursor.Points = {
    size: 10,
    width: 2,
    fill: seriesColor,
    stroke: () => resolveToken('--card'),
};

/** Gives the full-height line the colour of the highest hovered curve. */
export const cursorMarkerPlugin: uPlot.Plugin = {
    hooks: {
        setCursor: (u: uPlot) => {
            // Over a gap in the data there is nothing to point at.
            u.over.style.setProperty('--cursor-color', colorAt(u, u.cursor.idx) || 'transparent');
        },
    },
};
