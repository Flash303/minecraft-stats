import { redirect } from "react-router"
import { fetchServers } from "@/core/lib/api"
import { API_BASE, getHeaders } from "@/core/lib/api/client"
import { resolveRequestLanguage } from "@/core/lib/accept-language"
import { ogImageLanguage, renderServerOgImage } from "@/core/lib/og-image.server"
import type { Route } from "./+types/server-og-image"

const CACHE_TTL_MS = 10 * 60 * 1000
const CACHE_MAX_ENTRIES = 200

type Png = Uint8Array<ArrayBuffer>
/** Promises, for simultaneous requests to share one render. */
const cache = new Map<string, { image: Promise<Png | null>; expiresAt: number }>()

async function fetchIcon(id: number, forwardedFor: string | null): Promise<Uint8Array | null> {
    try {
        const res = await fetch(`${API_BASE}/servers/${id}/icon?v=2`, { headers: getHeaders(undefined, forwardedFor) })
        // The default icon is a WebP: the image is better without it.
        if (!res.ok || res.headers.get("Content-Type") !== "image/png") return null
        return new Uint8Array(await res.arrayBuffer())
    } catch {
        return null
    }
}

async function render(id: number, lang: ReturnType<typeof ogImageLanguage>, forwardedFor: string | null): Promise<Png | null> {
    const [servers, icon] = await Promise.all([fetchServers(undefined, true, forwardedFor, [id]), fetchIcon(id, forwardedFor)])
    const server = servers.find((s) => s.id === id)
    if (!server) return null
    const records = [...(server.data ?? [])].sort((a, b) => a.date - b.date)
    return renderServerOgImage({ server, records, icon, lang, now: Date.now() })
}

export async function loader({ request, params }: Route.LoaderArgs) {
    const id = Number(params.id)
    if (!Number.isSafeInteger(id) || id <= 0) return redirect("/opengraph.webp")

    const forwardedFor =
        request.headers.get("x-forwarded-for") || request.headers.get("cf-connecting-ip") || request.headers.get("x-real-ip")
    const lang = ogImageLanguage(resolveRequestLanguage(request))
    const key = `${id}|${lang}`

    let entry = cache.get(key)
    if (!entry || entry.expiresAt <= Date.now()) {
        const image = render(id, lang, forwardedFor).catch((error: unknown) => {
            console.error(`Failed to render the preview image of server ${id}:`, error)
            return null
        })
        entry = { image, expiresAt: Date.now() + CACHE_TTL_MS }
        cache.delete(key)
        if (cache.size >= CACHE_MAX_ENTRIES) {
            const oldest = cache.keys().next().value
            if (oldest !== undefined) cache.delete(oldest)
        }
        cache.set(key, entry)
    }

    const png = await entry.image
    if (!png) {
        // Not kept: the next request tries again.
        if (cache.get(key) === entry) cache.delete(key)
        return redirect("/opengraph.webp")
    }
    return new Response(png, {
        headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=600" },
    })
}
