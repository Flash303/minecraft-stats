import { describe, it, expect } from "vitest"
import { parseLanguageCookie, parseLanguageParam, resolveLanguageFromHeader, resolveRequestLanguage } from "./accept-language"

describe("parseLanguageCookie", () => {
    it("returns null for missing or foreign cookies", () => {
        expect(parseLanguageCookie(null)).toBeNull()
        expect(parseLanguageCookie("")).toBeNull()
        expect(parseLanguageCookie("session=abc; theme=dark")).toBeNull()
        expect(parseLanguageCookie("language=xx")).toBeNull()
    })

    it("extracts a supported language", () => {
        expect(parseLanguageCookie("language=fr")).toBe("fr")
        expect(parseLanguageCookie("session=abc; language=en; theme=dark")).toBe("en")
        expect(parseLanguageCookie("language=zh")).toBe("zh")
    })

    it("maps the legacy zh-CN cookie to zh", () => {
        expect(parseLanguageCookie("language=zh-CN")).toBe("zh")
    })
})

describe("resolveLanguageFromHeader", () => {
    it("defaults to French", () => {
        expect(resolveLanguageFromHeader(null)).toBe("fr")
        expect(resolveLanguageFromHeader("")).toBe("fr")
        expect(resolveLanguageFromHeader("xx, yy;q=0.9")).toBe("fr")
    })

    it("honors quality order", () => {
        expect(resolveLanguageFromHeader("en-US,en;q=0.9,fr;q=0.8")).toBe("en")
        expect(resolveLanguageFromHeader("fr-CA,fr;q=0.9,en;q=0.8")).toBe("fr")
        expect(resolveLanguageFromHeader("de-DE,de;q=0.9")).toBe("de")
    })

    it("maps region variants", () => {
        expect(resolveLanguageFromHeader("zh-CN,zh;q=0.9")).toBe("zh")
        expect(resolveLanguageFromHeader("pt-BR")).toBe("pt")
        expect(resolveLanguageFromHeader("es-MX")).toBe("es")
    })
})

describe("parseLanguageParam", () => {
    it("reads a supported ?lang= value", () => {
        expect(parseLanguageParam("?lang=en")).toBe("en")
        expect(parseLanguageParam("tab=online&lang=DE")).toBe("de")
        expect(parseLanguageParam(new URLSearchParams("lang=zh"))).toBe("zh")
    })

    it("ignores missing or unsupported values", () => {
        expect(parseLanguageParam(undefined)).toBeNull()
        expect(parseLanguageParam("")).toBeNull()
        expect(parseLanguageParam("?lang=xx")).toBeNull()
        expect(parseLanguageParam("?language=en")).toBeNull()
    })
})

describe("resolveRequestLanguage", () => {
    const req = (url: string, headers: Record<string, string> = {}) =>
        new Request(url, { headers })

    it("prefers ?lang= over the cookie and Accept-Language", () => {
        expect(
            resolveRequestLanguage(
                req("https://mc-stats.fr/?lang=en", { Cookie: "language=de", "Accept-Language": "es" })
            )
        ).toBe("en")
    })

    it("falls back to the cookie, then Accept-Language, then French", () => {
        expect(resolveRequestLanguage(req("https://mc-stats.fr/", { Cookie: "language=de" }))).toBe("de")
        expect(resolveRequestLanguage(req("https://mc-stats.fr/?lang=xx", { "Accept-Language": "es-ES" }))).toBe("es")
        expect(resolveRequestLanguage(req("https://mc-stats.fr/"))).toBe("fr")
    })
})

describe("link preview bots", () => {
    const DISCORD = "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)"
    const resolve = (url: string, headers: Record<string, string>) =>
        resolveRequestLanguage(new Request(url, { headers }))

    it("default to English", () => {
        expect(resolve("https://mc-stats.fr/server/2", { "User-Agent": DISCORD })).toBe("en")
    })

    it("follow the language of the link", () => {
        expect(resolve("https://mc-stats.fr/server/2?lang=fr", { "User-Agent": DISCORD })).toBe("fr")
    })

    it("do not change the default of search engines", () => {
        expect(resolve("https://mc-stats.fr/server/2", { "User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1)" })).toBe("fr")
    })
})
