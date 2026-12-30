/**
 * Language resolution shared by the SSR loader (root.tsx) and the ISR cache
 * (server.ts): `?lang=` URL parameter first, then the cookie, then the
 * Accept-Language header.
 */

export type Language = "fr" | "en" | "es" | "it" | "de" | "pt" | "ru" | "pl" | "zh" | "ja" | "ko" | "nl" | "he" | "cs" | "fi" | "vi" | "sr" | "ro" | "ka" | "da"

/** Every supported language, in the order used for hreflang alternates. */
export const LANGUAGES: readonly Language[] = [
    "fr", "en", "es", "it", "de", "pt", "ru", "pl", "zh", "ja", "ko", "nl",
    "he", "cs", "fi", "vi", "sr", "ro", "ka", "da",
]

/** Query parameter that pins the language of a URL (hreflang alternates). */
export const LANGUAGE_PARAM = "lang"

/**
 * Explicit language from the `?lang=` query parameter, or null.
 * Search engines send neither the language cookie nor Accept-Language, so
 * each language needs its own crawlable URL (`/?lang=en`) for hreflang.
 */
export function parseLanguageParam(search: URLSearchParams | string | null | undefined): Language | null {
    if (search == null) return null
    const params = typeof search === "string" ? new URLSearchParams(search) : search
    const value = params.get(LANGUAGE_PARAM)?.toLowerCase()
    return value && (LANGUAGES as readonly string[]).includes(value) ? (value as Language) : null
}

/**
 * Full server-side resolution: `?lang=` first, then the cookie, then the
 * Accept-Language header. Shared by the SSR loader and the ISR cache key.
 */
export function resolveRequestLanguage(request: Request): Language {
    const fallback = isLinkPreviewBot(request.headers.get("User-Agent")) ? "en" : "fr"
    return parseLanguageParam(new URL(request.url).searchParams)
        ?? parseLanguageCookie(request.headers.get("Cookie"))
        ?? resolveLanguageFromHeader(request.headers.get("Accept-Language"), fallback)
}

const LINK_PREVIEW_BOTS =
    /discordbot|twitterbot|facebookexternalhit|facebot|slackbot|telegrambot|whatsapp|linkedinbot|redditbot|skypeuripreview|mastodon|bluesky|embedly|iframely/i

/**
 * Bots that turn a shared link into a preview card. The card is read by people
 * of any language, so it defaults to English. Search engines are not listed:
 * they keep French as the default.
 */
export function isLinkPreviewBot(userAgent: string | null): boolean {
    return LINK_PREVIEW_BOTS.test(userAgent ?? "")
}

/** Reads the language cookie from the full Cookie header. */
export function parseLanguageCookie(cookieHeader: string | null): Language | null {
    const match = cookieHeader?.match(/(?:^|; )language=(fr|en|es|it|de|pt|ru|pl|zh|ja|ko|nl|he|cs|fi|vi|sr|ro|ka|da)(?:;|$)/)
    if (match?.[1]) return match[1] as Language
    // Legacy cookie written before zh-CN was renamed to zh.
    if (/(?:^|; )language=zh-CN(?:;|$)/.test(cookieHeader ?? "")) return "zh"
    return null
}

/**
 * First supported tag in the browser's preference order, or `fallback`.
 */
export function resolveLanguageFromHeader(acceptLanguage: string | null, fallback: Language = "fr"): Language {
    if (!acceptLanguage) return fallback
    const tags = acceptLanguage.split(",").map(part => part.split(";")[0].trim().toLowerCase())
    for (const tag of tags) {
        if (tag === "fr" || tag.startsWith("fr-")) return "fr"
        if (tag === "en" || tag.startsWith("en-")) return "en"
        if (tag === "es" || tag.startsWith("es-")) return "es"
        if (tag === "it" || tag.startsWith("it-")) return "it"
        if (tag === "de" || tag.startsWith("de-")) return "de"
        if (tag === "pt" || tag.startsWith("pt-")) return "pt"
        if (tag === "ru" || tag.startsWith("ru-")) return "ru"
        if (tag === "pl" || tag.startsWith("pl-")) return "pl"
        if (tag === "zh" || tag.startsWith("zh-")) return "zh"
        if (tag === "ja" || tag.startsWith("ja-")) return "ja"
        if (tag === "ko" || tag.startsWith("ko-")) return "ko"
        if (tag === "nl" || tag.startsWith("nl-")) return "nl"
        if (tag === "he" || tag.startsWith("he-")) return "he"
        if (tag === "cs" || tag.startsWith("cs-")) return "cs"
        if (tag === "fi" || tag.startsWith("fi-")) return "fi"
        if (tag === "vi" || tag.startsWith("vi-")) return "vi"
        if (tag === "sr" || tag.startsWith("sr-")) return "sr"
        if (tag === "ro" || tag.startsWith("ro-")) return "ro"
        if (tag === "ka" || tag.startsWith("ka-")) return "ka"
        if (tag === "da" || tag.startsWith("da-")) return "da"
    }
    return fallback
}
