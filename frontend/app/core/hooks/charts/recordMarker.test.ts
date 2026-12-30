import { describe, expect, it } from "vitest";
import { findPointIndex, findRecordPingDate } from "./recordMarker";

describe("findRecordPingDate", () => {
    const pings = [
        { date: 100, value: 209 },
        { date: 988, value: 207 },
        { date: 996, value: 209 },
        { date: 1004, value: 207 },
    ];

    it("goes back from the save to the ping", () => {
        expect(findRecordPingDate(pings, { date: 1000, players: 209 })).toBe(996);
        expect(findRecordPingDate(pings, { date: 996, players: 209 })).toBe(996);
    });

    it("keeps the date of the record when its ping is not loaded", () => {
        expect(findRecordPingDate(pings, { date: 5000, players: 209 })).toBe(5000);
        expect(findRecordPingDate([], { date: 5000, players: 209 })).toBe(5000);
    });
});

describe("findPointIndex", () => {
    const dates = [0, 60, 120, 180];

    it("picks the interval holding the ping", () => {
        expect(findPointIndex(dates, [10, 40, 50, 10], 119)).toBe(1);
        expect(findPointIndex(dates, [10, 40, 50, 10], 120)).toBe(2);
        expect(findPointIndex(dates, [10, 40, 50, 10], 500)).toBe(3);
    });

    it("skips the empty points", () => {
        expect(findPointIndex(dates, [10, 40, null, 10], 130)).toBe(1);
        expect(findPointIndex(dates, [null, null, null, 10], 130)).toBeNull();
        expect(findPointIndex([], [], 130)).toBeNull();
    });
});
