import { describe, it, expect } from "vitest"
import { registerTranslations } from "./i18n"
import {
    alternateLanguageLinks,
    canonicalLink,
    getServerDocumentMeta,
    getServerFaviconUrl,
    resolveMetaLanguage,
    serverFaviconLink,
    translateMeta,
    urlLanguage,
} from "./seo-meta"
import { APP_URL } from "./config"
import type { Server } from "./api"

registerTranslations("fr", {
    seo: {
        homeTitle: "Accueil",
        homeDescription: "Description",
        notFoundTitle: "Serveur introuvable",
        notFoundDescription: "Serveur non trouvé",
        serverTitleSuffix: "Statistiques | MS",
        serverDescription: "Voir {{name}} ({{ip}}).",
        statusOnline: "En ligne : {{count}}.",
        statusOffline: "Hors ligne.",
    },
})

const onlineServer = {
    id: 1,
    name: "Hypixel",
    ip: "mc.hypixel.net",
    last_status: "online",
    last_connected: 50000,
} as unknown as Server

const offlineServer = {
    ...onlineServer,
    last_status: "offline",
} as unknown as Server

describe("translateMeta", () => {
    it("never leaks the raw key when the dictionary is missing", () => {
        expect(translateMeta("ja", "seo.homeTitle")).toBe("Accueil")
    })

    it("returns an empty string when the key exists nowhere", () => {
        expect(translateMeta("fr", "seo.nope")).toBe("")
        expect(translateMeta("ja", "seo.nope")).toBe("")
    })
})

describe("resolveMetaLanguage", () => {
    it("reads serverLanguage from the root match loaderData", () => {
        expect(
            resolveMetaLanguage([
                { id: "root", loaderData: { serverLanguage: "ja" } },
                { id: "other", loaderData: {} },
            ])
        ).toBe("ja")
    })

    it("falls back to fr when the root match is absent or invalid", () => {
        expect(resolveMetaLanguage(undefined)).toBe("fr")
        expect(resolveMetaLanguage([])).toBe("fr")
        expect(
            resolveMetaLanguage([{ id: "root", loaderData: { serverLanguage: "xx" } }])
        ).toBe("fr")
    })
})

describe("getServerDocumentMeta", () => {
    it("returns the not-found strings when the server is null", () => {
        expect(getServerDocumentMeta(null, "fr")).toEqual({
            title: "Serveur introuvable",
            description: "Serveur non trouvé",
        })
    })

    it("returns the server title and stats for an online server", () => {
        const meta = getServerDocumentMeta(onlineServer, "fr")
        expect(meta.title).toBe("Hypixel - Statistiques | MS")
        expect(meta.description).toContain("Hypixel")
        expect(meta.description).toContain("mc.hypixel.net")
    })

    it("returns the offline status for an offline server", () => {
        const meta = getServerDocumentMeta(offlineServer, "fr")
        expect(meta.title).toBe("Hypixel - Statistiques | MS")
        expect(meta.description).toContain("Hors ligne.")
    })

    it("falls back to fr instead of leaking keys", () => {
        const meta = getServerDocumentMeta(onlineServer, "ja")
        expect(meta.title).toBe("Hypixel - Statistiques | MS")
        expect(meta.title).not.toContain("seo.")
    })
})

describe("server favicon", () => {
    it("builds the same-origin favicon URL from the server id", () => {
        expect(getServerFaviconUrl(42)).toBe("/api/favicon/42")
    })

    it("returns a link descriptor without a type (png or webp)", () => {
        expect(serverFaviconLink(42)).toEqual({
            tagName: "link",
            rel: "icon",
            href: "/api/favicon/42",
        })
    })
})

describe("localized URLs (hreflang)", () => {
    it("reads the language pinned by the URL", () => {
        expect(urlLanguage({ search: "?lang=en" })).toBe("en")
        expect(urlLanguage({ search: "?tab=online" })).toBeNull()
        expect(urlLanguage(undefined)).toBeNull()
    })

    it("builds a self-referencing canonical", () => {
        expect(canonicalLink("/").href).toBe(`${APP_URL}/`)
        expect(canonicalLink("/server/42", "en").href).toBe(`${APP_URL}/server/42?lang=en`)
    })

    it("lists one alternate per language plus x-default", () => {
        const links = alternateLanguageLinks("/compare")
        expect(links).toHaveLength(21)
        expect(links).toContainEqual({
            tagName: "link",
            rel: "alternate",
            hrefLang: "en",
            href: `${APP_URL}/compare?lang=en`,
        })
        expect(links.at(-1)).toEqual({
            tagName: "link",
            rel: "alternate",
            hrefLang: "x-default",
            href: `${APP_URL}/compare`,
        })
    })
})
