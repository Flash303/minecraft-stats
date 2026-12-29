import { describe, expect, it } from "vitest";
import { findRecordIndex } from "./recordMarker";

describe("findRecordIndex", () => {
    const dates = [0, 60, 120, 180];

    it("picks the interval holding the record", () => {
        expect(findRecordIndex(dates, [10, 40, 20, 10], 110)).toBe(1);
        expect(findRecordIndex(dates, [10, 40, 20, 10], 60)).toBe(1);
    });

    it("picks the next interval when the ping was saved late", () => {
        expect(findRecordIndex(dates, [10, 20, 40, 10], 119)).toBe(2);
    });

    it("ignores gaps", () => {
        expect(findRecordIndex(dates, [10, null, 40, 10], 70)).toBe(2);
        expect(findRecordIndex(dates, [10, null, null, 10], 70)).toBeNull();
        expect(findRecordIndex([], [], 70)).toBeNull();
    });
});
