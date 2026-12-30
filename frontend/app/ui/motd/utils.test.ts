import { describe, it, expect } from "vitest"
import {
    flattenMotd,
    getObfuscationChars,
    getShadowColor,
    measureLegacyText,
    parseArgb,
    wrapMinecraftText,
} from "./utils"
import { getCharWidth, getGlyphFont, splitByFont } from "./glyphs"
import type { MotdInputNode } from "./types"

// Out-of-contract input stays safe at runtime.
const offContract = (v: unknown): MotdInputNode => v as MotdInputNode

describe("flattenMotd", () => {
    it("passes strings through and joins arrays", () => {
        expect(flattenMotd("hello", {})).toBe("hello")
        expect(flattenMotd(["a", "b"], {})).toBe("ab")
    })

    it("returns empty string for nullish or non-object input", () => {
        expect(flattenMotd(offContract(null), {})).toBe("")
        expect(flattenMotd(offContract(42), {})).toBe("")
    })

    it("unwraps description nodes", () => {
        expect(flattenMotd({ description: "x" }, {})).toBe("x")
    })

    it("emits legacy codes for color and formats", () => {
        expect(flattenMotd({ text: "hi", color: "red" }, {})).toBe("§chi§r")
        expect(flattenMotd({ text: "hi", bold: true }, {})).toBe("§lhi§r")
        expect(flattenMotd({ text: "hi", color: "#ff0000" }, {})).toBe("&#ff0000hi§r")
    })

    it("renders extras with a sibling reset", () => {
        expect(
            flattenMotd({ text: "a", extra: [{ text: "b", color: "blue" }] }, {})
        ).toBe("a§9b§r§r")
    })

    it("renders sprites and player heads", () => {
        expect(flattenMotd({ sprite: "s1" }, {})).toBe("&s{s1};§r")
        expect(flattenMotd({ player: "Notch" }, {})).toBe("&head{name:Notch|false};§r")
    })
})

describe("getCharWidth", () => {
    it("measures narrow, regular and newline characters", () => {
        expect(getCharWidth("i", false)).toBe(2)
        expect(getCharWidth("W", false)).toBe(6)
        expect(getCharWidth("\n", true)).toBe(0)
    })

    it("adds one pixel for bold text", () => {
        expect(getCharWidth("W", true)).toBe(7)
    })
})

describe("Unifont fallback", () => {
    it("is half the size of the game's font", () => {
        expect(getGlyphFont("━")).toBe("unifont")
        expect(getCharWidth("━", false)).toBe(5)
        expect(getCharWidth("━", true)).toBe(5.5)
        expect(getGlyphFont("✔")).toBe("game")
        expect(getCharWidth("✔", true)).toBe(8)
    })

    it("splits texts when the font changes, without cutting emojis", () => {
        expect(splitByFont("a━━b")).toEqual([
            { text: "a", font: "game" },
            { text: "━━", font: "unifont" },
            { text: "b", font: "game" },
        ])
        expect(splitByFont("🎄")).toEqual([{ text: "🎄", font: "unifont" }])
    })

    it("obfuscates thin characters with other thin ones", () => {
        expect(getObfuscationChars("╷").every((char) => getCharWidth(char, false) === 1)).toBe(true)
        expect(getObfuscationChars("*").every((char) => getCharWidth(char, false) === getCharWidth("*", false))).toBe(true)
    })
})

describe("measureLegacyText", () => {
    it("ignores codes and widens bold text until the next color", () => {
        expect(measureLegacyText("WW")).toBe(12)
        expect(measureLegacyText("§lW§cW")).toBe(13)
        expect(measureLegacyText("&#ff0000§lW&s{block/tnt};")).toBe(15)
    })

    it("ignores unknown codes, like the game", () => {
        expect(measureLegacyText("W§ W")).toBe(12)
        expect(measureLegacyText("§lW§xW§")).toBe(14)
    })
})

describe("getShadowColor", () => {
    it("darkens hex colors and defaults without input", () => {
        expect(getShadowColor("#ff0000")).toBe("rgba(63, 0, 0, 1)")
        expect(getShadowColor(undefined)).toBe("rgba(0,0,0,1)")
    })
})

describe("parseArgb", () => {
    it("splits channels", () => {
        expect(parseArgb(0xff112233)).toBe("rgba(17, 34, 51, 1)")
    })
})

describe("wrapMinecraftText", () => {
    it("splits long words and honors explicit newlines", () => {
        expect(wrapMinecraftText("abcdefghij", 20)).toBe("abc\ndef\nghij")
        expect(wrapMinecraftText("a\nb", 100)).toBe("a\nb")
        expect(wrapMinecraftText("🎄🎄", 9)).toBe("🎄\n🎄")
    })

    it("keeps a word that fits when only the space after it overflows", () => {
        expect(wrapMinecraftText("WW WW WW", 28)).toBe("WW WW\nWW")
    })

    it("keeps 28 bold bars and a name on one line", () => {
        const bars = "§l" + "━".repeat(14) + "§r"
        expect(wrapMinecraftText(`${bars}» §lLemonCloud§r «${bars}\nSkyblock`, 267).split("\n")).toHaveLength(2)
    })
})
