import uPlot from 'uplot';

const HEIGHT_MOBILE = 340;
const HEIGHT_DESKTOP = 450;

const LABEL_CHAR_WIDTH = 7;

/** Not `innerWidth`: mobile browsers inflate it while something overflows the page. */
function isMobileViewport(): boolean {
    return typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches;
}

export function getChartHeight(): number {
    return isMobileViewport() ? HEIGHT_MOBILE : HEIGHT_DESKTOP;
}

/** Fits the y axis to its longest label instead of uPlot's fixed 50px gutter. */
export function getCompactAxisSize(labels: string[] | null): number {
    const longest = Math.max(0, ...(labels ?? []).map((label) => label.length));
    return longest * LABEL_CHAR_WIDTH + 10;
}

/** Paddings and y-axis metrics shared by every chart: phones trade gutters for plot width. */
export function getChartSpacing(): { padding: uPlot.Padding; yAxis: uPlot.Axis } {
    if (!isMobileViewport()) {
        return { padding: [20, 15, 10, 10], yAxis: {} };
    }
    return {
        padding: [12, 14, 0, 2],
        yAxis: {
            size: (_u, labels) => getCompactAxisSize(labels),
            gap: 4,
            ticks: { size: 4 },
        },
    };
}
