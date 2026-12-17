import { describe, expect, it } from "vitest";
import { computeTooltipPosition } from "./useTooltipPlugin";

describe("computeTooltipPosition", () => {
    it("places tooltip to the right and above cursor relative to u.over", () => {
        expect(
            computeTooltipPosition({
                cursorLeft: 100,
                cursorTop: 80,
                overRectLeft: 50,
                tooltipWidth: 180,
                viewportWidth: 1024,
            }),
        ).toEqual({
            left: 115,
            top: 65,
        });
    });

    it("flips tooltip to the left when it would overflow the right viewport edge", () => {
        expect(
            computeTooltipPosition({
                cursorLeft: 250,
                cursorTop: 120,
                overRectLeft: 50,
                tooltipWidth: 180,
                viewportWidth: 375,
            }),
        ).toEqual({
            left: 55,
            top: 105,
        });
    });

    it("clamps tooltip to 10px from the left viewport edge on narrow screens", () => {
        expect(
            computeTooltipPosition({
                cursorLeft: 100,
                cursorTop: 60,
                overRectLeft: 50,
                tooltipWidth: 240,
                viewportWidth: 375,
            }),
        ).toEqual({
            left: -40,
            top: 45,
        });
    });
});
