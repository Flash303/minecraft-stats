import { describe, it, expect } from "vitest"
import { preparePeriodComparisonData } from "./periodChartData"

const minutes = (...list: number[]) => list.map((m) => ({ date: m * 60, value: m }))

/** Value of a series at a given minute. */
const at = (data: ReturnType<typeof preparePeriodComparisonData>, series: number, minute: number) =>
    data[series][data[0].indexOf(minute * 60)]

describe("preparePeriodComparisonData", () => {
    const full = minutes(1, 2, 3, 4, 5, 6, 7, 8)
    const withGap = minutes(1, 2, 7, 8)

    it("keeps a gap of the comparison empty where the main period has data", () => {
        const data = preparePeriodComparisonData(full, withGap, 60_000)
        for (const m of [3, 4, 5, 6]) expect(at(data, 2, m)).toBeNull()
        expect([1, 2, 7, 8].map((m) => at(data, 2, m))).toEqual([1, 2, 7, 8])
        expect(full.map((r) => at(data, 1, r.date / 60))).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    })

    it("does the same for a gap of the main period", () => {
        const data = preparePeriodComparisonData(withGap, full, 60_000)
        for (const m of [3, 4, 5, 6]) expect(at(data, 1, m)).toBeNull()
    })

    it("does not turn a tolerated missing point into a gap", () => {
        const data = preparePeriodComparisonData(full, minutes(1, 2, 4, 5, 6, 7, 8), 60_000)
        expect(at(data, 2, 3)).toBeUndefined()
    })
})
