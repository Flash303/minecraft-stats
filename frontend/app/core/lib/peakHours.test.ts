import { describe, it, expect } from "vitest"
import { formatHourSlot, toLocalHours } from "./peakHours"

const utcDay = Array.from({ length: 24 }, (_, hour) => ({ hour, average_players: hour * 10 }))

describe("toLocalHours", () => {
    it("keeps UTC hours without offset", () => {
        expect(toLocalHours(utcDay, 0)?.[19]).toBe(190)
    })

    it("shifts hours on both sides of UTC and wraps around midnight", () => {
        const paris = toLocalHours(utcDay, -60)
        expect(paris?.[20]).toBe(190)
        expect(paris?.[0]).toBe(230)

        const newYork = toLocalHours(utcDay, 300)
        expect(newYork?.[14]).toBe(190)
        expect(newYork?.[19]).toBe(0)
    })

    it("keeps every hour with half-hour and extreme offsets", () => {
        for (const offset of [-330, 210, -840, 720]) {
            const players = toLocalHours(utcDay, offset)
            expect([...players!].sort((a, b) => a - b)).toEqual(utcDay.map((h) => h.average_players))
        }
    })

    it("returns null when some hours have no data", () => {
        expect(toLocalHours(utcDay.slice(1), 0)).toBeNull()
        expect(toLocalHours([], 0)).toBeNull()
    })
})

describe("formatHourSlot", () => {
    it("pads hours and wraps around midnight", () => {
        expect(formatHourSlot(8)).toBe("08:00 - 09:00")
        expect(formatHourSlot(23)).toBe("23:00 - 00:00")
    })
})
