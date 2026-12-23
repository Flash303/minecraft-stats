import { useEffect } from 'react';
import uPlot from 'uplot';
import { getChartHeight } from './chartLayout';

/** Fits a chart to its container width (and to its height in fullscreen). */
export function sizeChartToContainer(chart: uPlot, container: HTMLElement | null) {
    if (!container) return;
    const width = container.clientWidth;
    // The tooltip was placed for the previous width and could overflow the page.
    if (width !== chart.width) chart.setCursor({ left: -10, top: -10 });
    if (!container.closest('[data-chart-fullscreen]')) {
        chart.setSize({ width, height: getChartHeight() });
        return;
    }
    // Apply the width synchronously first: it drives how many lines the legend takes.
    chart.batch(() => chart.setSize({ width, height: chart.height }));
    const legendHeight = chart.root.querySelector<HTMLElement>('.u-legend')?.offsetHeight ?? 0;
    chart.setSize({ width, height: container.clientHeight - legendHeight });
}

export function useChartResize(
    chartRef: React.MutableRefObject<uPlot | null>,
    containerRef: React.MutableRefObject<HTMLDivElement | null>,
    dataDeps: unknown[],
) {
    useEffect(() => {
        const handleResize = () => {
            if (chartRef.current && containerRef.current) {
                sizeChartToContainer(chartRef.current, containerRef.current);
            }
        };

        const resizeObserver = new ResizeObserver(handleResize);
        if (containerRef.current) {
            resizeObserver.observe(containerRef.current);
        }

        handleResize();

        return () => {
            resizeObserver.disconnect();
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, dataDeps);
}
