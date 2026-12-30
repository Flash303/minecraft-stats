import { describe, it, expect } from "vitest"
import nl from "@/locales/nl.json"
import { registerTranslations } from "./i18n"
import { drawableName, ogImageLanguage, renderServerOgImage, serverOgSvg, splitAtGaps } from "./og-image.server"
import { serverOgImageUrl } from "./seo-meta"

// The dictionaries are shared by every test file, and others rely on `en` and `ja` missing.
registerTranslations("nl", nl)

const now = Date.UTC(2026, 11, 30, 14, 5)
const end = now / 1000
const image = {
    server: { name: "A <b> & co", ip: "play.example.com", last_status: "online" as const, last_connected: 1234 },
    records: Array.from({ length: 288 }, (_, i) => ({ date: end - (287 - i) * 300, value: i })),
    icon: null,
    lang: "nl" as const,
    now,
}

describe("serverOgSvg", () => {
    it("writes the date and time, in UTC", () => {
        expect(serverOgSvg(image)).toContain("30 december 2026, 14:05 UTC")
    })

    it("escapes the server name", () => {
        expect(serverOgSvg(image)).not.toContain("<b>")
    })

    it("does not show a player count for an offline server", () => {
        const svg = serverOgSvg({ ...image, server: { ...image.server, last_status: "offline" }, records: [] })
        expect(serverOgSvg(image)).toContain("1,234")
        expect(svg).toContain("Offline")
        expect(svg).not.toContain("max.")
        expect(svg).not.toContain("1,234")
    })
})

describe("renderServerOgImage", () => {
    it("renders a 1200x630 PNG", async () => {
        const png = Buffer.from(await renderServerOgImage(image))
        expect(png.subarray(1, 4).toString()).toBe("PNG")
        expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630])
    })
})

describe("helpers", () => {
    it("keeps holes in the curve", () => {
        const parts = splitAtGaps([{ date: 0, value: 1 }, { date: 300, value: 1 }, { date: 9000, value: 1 }])
        expect(parts.map((part) => part.length)).toEqual([2, 1])
    })

    it("falls back to the address for a name the font cannot draw", () => {
        expect(drawableName("✦ Été ✦", "ip")).toBe("Été")
        expect(drawableName("我的世界", "play.example.cn")).toBe("play.example.cn")
    })

    it("falls back to English for the scripts missing from the font", () => {
        expect(ogImageLanguage("ja")).toBe("en")
        expect(ogImageLanguage("pl")).toBe("pl")
    })

    it("changes the image URL every ten minutes", () => {
        expect(serverOgImageUrl(2, "en", now)).toBe(serverOgImageUrl(2, "en", now + 60_000))
        expect(serverOgImageUrl(2, "en", now)).not.toBe(serverOgImageUrl(2, "en", now + 600_000))
    })
})
