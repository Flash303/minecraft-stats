import { afterEach, describe, expect, it, vi } from "vitest";
import type uPlot from "uplot";
import { createTouchInteractPlugin } from "./useTouchInteractPlugin";

type ListenerMap = Record<string, Array<(e: unknown) => void>>;

function createEventTarget() {
    const listeners: ListenerMap = {};
    return {
        listeners,
        addEventListener(type: string, fn: (e: unknown) => void) {
            (listeners[type] ??= []).push(fn);
        },
        removeEventListener(type: string, fn: (e: unknown) => void) {
            listeners[type] = (listeners[type] ?? []).filter((l) => l !== fn);
        },
        dispatch(type: string, event: unknown) {
            for (const fn of listeners[type] ?? []) fn(event);
        },
    };
}

class FakeNode {}

describe("createTouchInteractPlugin", () => {
    const origDocument = globalThis.document;
    const origNode = globalThis.Node;
    const origWindow = globalThis.window;

    afterEach(() => {
        globalThis.document = origDocument;
        globalThis.Node = origNode;
        globalThis.window = origWindow;
    });

    function setup({ rotated = false } = {}) {
        const docTarget = createEventTarget();
        const overTarget = createEventTarget();
        const insideNode = new FakeNode();
        const outsideNode = new FakeNode();

        globalThis.Node = FakeNode as unknown as typeof Node;
        globalThis.document = docTarget as unknown as Document;
        globalThis.window = { innerWidth: 375, innerHeight: 812 } as unknown as Window & typeof globalThis;

        const setCursor = vi.fn((opts: { left: number; top: number }) => {
            u.cursor.left = opts.left;
            u.cursor.top = opts.top;
            u.cursor.idx = opts.left < 0 ? null : 1;
        });

        const over = {
            ...overTarget,
            style: { touchAction: "" },
            contains: (node: unknown) => node === insideNode,
            closest: () => (rotated ? {} : null),
            getBoundingClientRect: () => ({ left: 40, top: 100, width: 300, height: 200 }),
        };

        const u = {
            over,
            cursor: { left: -10, top: -10, idx: null as number | null },
            scales: { x: { min: 0, max: 100 } },
            data: [[0, 50, 100]],
            setCursor,
            setScale: vi.fn(),
        } as unknown as uPlot;

        const plugin = createTouchInteractPlugin();
        const readyHook = plugin.hooks.ready as (u: uPlot) => void;
        const destroyHook = plugin.hooks.destroy as (u: uPlot) => void;
        readyHook(u);

        return { u, overTarget, docTarget, setCursor, insideNode, outsideNode, destroyHook };
    }

    it("locks horizontal scrub across rapid back-and-forth sweeps and clamps to over bounds", () => {
        const { overTarget, setCursor } = setup();

        // Start touch at (140, 180), sweep right to lock horizontal scrub
        overTarget.dispatch("touchstart", { touches: [{ clientX: 140, clientY: 180 }] });
        overTarget.dispatch("touchmove", { touches: [{ clientX: 160, clientY: 182 }] });
        expect(setCursor).toHaveBeenCalledWith({ left: 120, top: 82 });

        // Rapid sweep back left across touchStartX with vertical drift must NOT cancel scrub
        overTarget.dispatch("touchmove", { touches: [{ clientX: 142, clientY: 198 }] });
        expect(setCursor).toHaveBeenCalledWith({ left: 102, top: 98 });

        // Fast swipe past left edge of over (rect.left=40) clamps to 0 instead of < 0
        overTarget.dispatch("touchmove", { touches: [{ clientX: 10, clientY: 198 }] });
        expect(setCursor).toHaveBeenCalledWith({ left: 0, top: 98 });

        // touchcancel after an active scrub does not erase the tooltip
        setCursor.mockClear();
        overTarget.dispatch("touchcancel", {});
        expect(setCursor).not.toHaveBeenCalled();
    });

    it("clears cursor on vertical scroll gesture or idle touchcancel", () => {
        const { u, overTarget, setCursor } = setup();

        u.cursor.idx = 1;
        u.cursor.left = 100;

        // Vertical pan-y scroll clears active cursor instead of keeping tooltip open
        overTarget.dispatch("touchstart", { touches: [{ clientX: 140, clientY: 180 }] });
        overTarget.dispatch("touchmove", { touches: [{ clientX: 142, clientY: 200 }] });
        expect(setCursor).toHaveBeenCalledWith({ left: -10, top: -10 });

        setCursor.mockClear();
        overTarget.dispatch("touchmove", { touches: [{ clientX: 165, clientY: 220 }] });
        expect(setCursor).not.toHaveBeenCalled();

        u.cursor.idx = 1;
        u.cursor.left = 100;
        overTarget.dispatch("touchcancel", {});
        expect(setCursor).toHaveBeenCalledWith({ left: -10, top: -10 });
    });

    it("clears cursor on outside tap, but keeps it when outside touch becomes a scroll", () => {
        const { u, docTarget, setCursor, insideNode, outsideNode } = setup();

        // Tapping outside chart root clears cursor on touchend
        u.cursor.idx = 1;
        u.cursor.left = 100;
        docTarget.dispatch("touchstart", { target: outsideNode, touches: [{ clientX: 200, clientY: 500 }] });
        expect(setCursor).not.toHaveBeenCalled();
        docTarget.dispatch("touchend", { changedTouches: [{ clientX: 202, clientY: 503 }] });
        expect(setCursor).toHaveBeenCalledWith({ left: -10, top: -10 });

        // Scrolling from outside chart root (touchmove > 10px) does NOT clear cursor
        setCursor.mockClear();
        u.cursor.idx = 1;
        u.cursor.left = 100;
        docTarget.dispatch("touchstart", { target: outsideNode, touches: [{ clientX: 200, clientY: 500 }] });
        docTarget.dispatch("touchmove", { touches: [{ clientX: 200, clientY: 470 }] });
        docTarget.dispatch("touchend", { changedTouches: [{ clientX: 200, clientY: 470 }] });
        expect(setCursor).not.toHaveBeenCalled();

        // Any scroll event during outside touch also prevents clearing cursor
        docTarget.dispatch("touchstart", { target: outsideNode, touches: [{ clientX: 200, clientY: 500 }] });
        docTarget.dispatch("scroll", {});
        docTarget.dispatch("touchend", { changedTouches: [{ clientX: 200, clientY: 495 }] });
        expect(setCursor).not.toHaveBeenCalled();

        // Tapping inside chart root does not clear cursor
        docTarget.dispatch("touchstart", { target: insideNode, touches: [{ clientX: 120, clientY: 160 }] });
        docTarget.dispatch("touchend", { changedTouches: [{ clientX: 120, clientY: 160 }] });
        expect(setCursor).not.toHaveBeenCalled();
    });

    it("maps gestures to the chart axes when the chart is rotated 90° clockwise", () => {
        const { u, overTarget, setCursor } = setup({ rotated: true });
        const preventDefault = vi.fn();

        // over covers x 40-340, y 100-300 on screen: its time axis runs top to bottom.
        overTarget.dispatch("touchstart", { touches: [{ clientX: 300, clientY: 150 }] });
        overTarget.dispatch("touchmove", { touches: [{ clientX: 300, clientY: 180 }] });
        expect(setCursor).toHaveBeenLastCalledWith({ left: 80, top: 40 });

        // A tap places the cursor and suppresses the emulated mouse events.
        overTarget.dispatch("touchstart", { touches: [{ clientX: 240, clientY: 200 }] });
        overTarget.dispatch("touchend", {
            cancelable: true,
            preventDefault,
            changedTouches: [{ clientX: 240, clientY: 200 }],
        });
        expect(setCursor).toHaveBeenLastCalledWith({ left: 100, top: 100 });
        expect(preventDefault).toHaveBeenCalled();

        // Spreading two fingers vertically zooms the time axis around its center.
        overTarget.dispatch("touchstart", { touches: [{ clientX: 200, clientY: 175 }, { clientX: 200, clientY: 225 }] });
        overTarget.dispatch("touchmove", { touches: [{ clientX: 200, clientY: 150 }, { clientX: 200, clientY: 250 }] });
        expect(u.setScale).toHaveBeenCalledWith("x", { min: 25, max: 75 });
    });

    it("removes all listeners on destroy", () => {
        const { u, overTarget, docTarget, destroyHook } = setup();
        expect(overTarget.listeners.touchstart).toHaveLength(1);
        expect(overTarget.listeners.touchmove).toHaveLength(1);
        expect(overTarget.listeners.touchend).toHaveLength(1);
        expect(overTarget.listeners.touchcancel).toHaveLength(1);
        expect(docTarget.listeners.touchstart).toHaveLength(1);
        expect(docTarget.listeners.touchmove).toHaveLength(1);
        expect(docTarget.listeners.touchend).toHaveLength(1);
        expect(docTarget.listeners.touchcancel).toHaveLength(1);
        expect(docTarget.listeners.scroll).toHaveLength(1);

        destroyHook(u);
        expect(overTarget.listeners.touchstart).toHaveLength(0);
        expect(overTarget.listeners.touchmove).toHaveLength(0);
        expect(overTarget.listeners.touchend).toHaveLength(0);
        expect(overTarget.listeners.touchcancel).toHaveLength(0);
        expect(docTarget.listeners.touchstart).toHaveLength(0);
        expect(docTarget.listeners.touchmove).toHaveLength(0);
        expect(docTarget.listeners.touchend).toHaveLength(0);
        expect(docTarget.listeners.touchcancel).toHaveLength(0);
        expect(docTarget.listeners.scroll).toHaveLength(0);
    });
});
