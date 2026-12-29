import { describe, expect, it } from "bun:test"
import { getServerMood } from "./taupi-mood"
import { DAY_MS, HOUR_MS, SECOND_MS } from "./time"

const NOW = 1_800_000_000_000
const ago = (ms: number) => (NOW - ms) / SECOND_MS

function mood(overrides: Partial<Parameters<typeof getServerMood>[0]> = {}) {
    return getServerMood({
        isOnline: true,
        players: 800,
        periodMax: 1000,
        growth30d: 0,
        peakDate: ago(90 * DAY_MS),
        registeredDate: ago(200 * DAY_MS),
        records: [],
        now: NOW,
        ...overrides,
    })
}

describe("getServerMood", () => {
    it("follows the growth over 30 days", () => {
        expect(mood({ growth30d: 1 })).toBe("happy")
        expect(mood({ growth30d: 0 })).toBe("calm")
        expect(mood({ growth30d: -4 })).toBe("calm")
        expect(mood({ growth30d: -5 })).toBe("worried")
        expect(mood({ growth30d: null })).toBe("calm")
    })

    it("sleeps when the server is offline, whatever the rest", () => {
        expect(mood({ isOnline: false, growth30d: 50, peakDate: ago(HOUR_MS) })).toBe("asleep")
    })

    it("dozes off when there are few players compared to the period", () => {
        expect(mood({ players: 300, growth30d: 20 })).toBe("sleepy")
        expect(mood({ players: 300, periodMax: undefined, growth30d: 20 })).toBe("happy")
    })

    it("celebrates a record for a day", () => {
        expect(mood({ peakDate: ago(DAY_MS / 2) })).toBe("record")
        expect(mood({ peakDate: ago(2 * DAY_MS) })).toBe("calm")
    })

    it("does not call every high of a new server a record", () => {
        expect(mood({ registeredDate: ago(2 * DAY_MS), peakDate: ago(HOUR_MS) })).toBe("new")
    })

    it("is surprised by a rush within the hour", () => {
        const before = (value: number) => [{ date: ago(HOUR_MS), value }]
        expect(mood({ records: before(400) })).toBe("surprised")
        expect(mood({ records: before(700) })).toBe("calm")
        // 4 -> 12 players is not a rush.
        expect(mood({ players: 12, periodMax: 14, records: before(4) })).toBe("calm")
    })
})
