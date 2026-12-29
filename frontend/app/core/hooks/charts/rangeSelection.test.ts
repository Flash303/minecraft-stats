import { describe, expect, it } from "vitest";
import { computeLabelLeft, formatSelectionDates, formatSelectionDuration } from "./rangeSelection";

const MIN = 60;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe("formatSelectionDuration", () => {
    it("keeps the two largest units and drops empty ones", () => {
        expect(formatSelectionDuration(42, "en")).toBe("42 sec");
        expect(formatSelectionDuration(4 * HOUR + 20 * MIN, "en")).toBe("4 hr 20 min");
        expect(formatSelectionDuration(3 * HOUR, "en")).toBe("3 hr");
        expect(formatSelectionDuration(2 * DAY + 5 * HOUR + 10 * MIN, "en")).toBe("2 days 5 hr");
    });

    it("carries the rounding over to the next unit", () => {
        expect(formatSelectionDuration(59.8, "en")).toBe("1 min");
        expect(formatSelectionDuration(HOUR - 10, "en")).toBe("1 hr");
        expect(formatSelectionDuration(2 * DAY - 5 * MIN, "en")).toBe("2 days");
    });
});

describe("formatSelectionDates", () => {
    it("writes the day once when both ends share it", () => {
        const from = new Date(2026, 11, 29, 14, 0).getTime() / 1000;
        const count = (text: string) => text.split("29/12").length - 1;
        expect(count(formatSelectionDates(from, from + 4 * HOUR, "fr"))).toBe(1);
        expect(formatSelectionDates(from, from + DAY, "fr")).toContain("30/12");
    });
});

describe("computeLabelLeft", () => {
    it("centers the label and keeps it inside the plot", () => {
        expect(computeLabelLeft(200, 100, 60, 800)).toBe(220);
        expect(computeLabelLeft(0, 20, 60, 800)).toBe(0);
        expect(computeLabelLeft(780, 20, 60, 800)).toBe(740);
    });
});
