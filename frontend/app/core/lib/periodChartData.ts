import uPlot from "uplot"
import { prepareSingleChartData } from "./chartUtils"

type Records = { date: number; value: number }[]

/** uPlot's NULL_EXPAND: a gap also covers the timestamps only the other series has. */
const EXPAND_GAPS = 2

/**
 * Puts a period and its comparison (already shifted) on a shared time axis.
 * Each one keeps exactly the gaps it has when displayed alone.
 */
export function preparePeriodComparisonData(
    main: Records,
    comparison: Records,
    intervalMs?: number
): uPlot.AlignedData {
    return uPlot.join(
        [prepareSingleChartData(main, intervalMs), prepareSingleChartData(comparison, intervalMs)],
        [[0, EXPAND_GAPS], [0, EXPAND_GAPS]]
    )
}
