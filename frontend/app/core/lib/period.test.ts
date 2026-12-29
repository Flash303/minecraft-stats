import { describe, it, expect } from "vitest"
import { canCompareFromDay, dayRange, formatPeriod, isDayRange, orderDays, resolveWindow, shiftWindowToDay, CUSTOM_RANGE } from "./period"

const sec = (...args: [number, number, number, number?, number?, number?]) =>
    Math.floor(new Date(...args).getTime() / 1000)

const january = { from: sec(2026, 0, 1), to: sec(2026, 0, 4, 23, 59, 59) }

describe("resolveWindow", () => {
    const now = new Date(2026, 0, 10, 12).getTime()

    it("ends a preset range now", () => {
        expect(resolveWindow(3_600_000, undefined, now)).toEqual({
            from: sec(2026, 0, 10, 11),
            to: sec(2026, 0, 10, 12)
        })
    })

    it("covers the last day of a custom range entirely", () => {
        const range = { from: new Date(2026, 0, 1), to: new Date(2026, 0, 4) }
        expect(resolveWindow(CUSTOM_RANGE, range, now)).toEqual(january)
    })

    it("waits for both ends of a custom range", () => {
        expect(resolveWindow(CUSTOM_RANGE, undefined, now)).toBeNull()
        expect(resolveWindow(CUSTOM_RANGE, { from: new Date(2026, 0, 1) }, now)).toBeNull()
    })
})

describe("shiftWindowToDay", () => {
    it("moves a multi-day window to another month", () => {
        expect(shiftWindowToDay(january, new Date(2026, 1, 1))).toEqual({
            from: sec(2026, 1, 1),
            to: sec(2026, 1, 4, 23, 59, 59)
        })
    })

    it("keeps the time of day of rolling windows", () => {
        const window = { from: sec(2026, 5, 9, 14, 30), to: sec(2026, 5, 10, 14, 30) }
        expect(shiftWindowToDay(window, new Date(2026, 5, 2))).toEqual({
            from: sec(2026, 5, 2, 14, 30),
            to: sec(2026, 5, 3, 14, 30)
        })
    })

    it("stays on whole days across DST changes", () => {
        expect(shiftWindowToDay(january, new Date(2026, 2, 27))).toEqual({
            from: sec(2026, 2, 27),
            to: sec(2026, 2, 30, 23, 59, 59)
        })
    })
})

describe("canCompareFromDay", () => {
    const now = new Date(2026, 1, 4, 12)

    it("accepts periods ending today at the latest", () => {
        expect(canCompareFromDay(january, new Date(2026, 1, 1), now)).toBe(true)
        expect(canCompareFromDay(january, new Date(2025, 11, 1), now)).toBe(true)
        expect(canCompareFromDay(january, new Date(2026, 1, 2), now)).toBe(false)
    })

    it("rejects the period itself", () => {
        expect(canCompareFromDay(january, new Date(2026, 0, 1), now)).toBe(false)
    })
})

describe("orderDays", () => {
    it("sorts the picked days", () => {
        const a = new Date(2026, 0, 1)
        const b = new Date(2026, 0, 4)
        expect(orderDays(b, a)).toEqual({ from: a, to: b })
        expect(orderDays(a, b)).toEqual({ from: a, to: b })
    })
})

describe("formatPeriod", () => {
    it("localizes the bounds and collapses single days", () => {
        const from = new Date(2026, 0, 1)
        const to = new Date(2026, 0, 4)
        expect(formatPeriod(from, to, "fr")).toBe("01/01/2026 - 04/01/2026")
        expect(formatPeriod(from, to, "en")).toBe("01/01/2026 - 01/04/2026")
        expect(formatPeriod(from, from, "fr")).toBe("01/01/2026")
    })
})

describe("dayRange", () => {
    it("covers the whole local day of a date", () => {
        const date = sec(2026, 0, 3, 19, 55)
        const range = dayRange(date)
        expect(resolveWindow(CUSTOM_RANGE, range, 0)).toEqual({ from: sec(2026, 0, 3), to: sec(2026, 0, 3, 23, 59, 59) })
        expect(isDayRange(range, date)).toBe(true)
        expect(isDayRange({ from: range.from, to: new Date(2026, 0, 4) }, date)).toBe(false)
        expect(isDayRange(undefined, date)).toBe(false)
    })
})
