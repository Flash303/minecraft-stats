export const API_BASE = (typeof window === "undefined" && process.env.SSR_API_URL) 
    ? process.env.SSR_API_URL 
    : (import.meta.env.VITE_API_URL || "http://localhost:3000")

/** Not `x-forwarded-for` nor `x-real-ip`: a visitor can forge them, even behind Cloudflare. */
export function getVisitorIp(headers: Headers): string | null {
    return headers.get("cf-connecting-ip")
}

/** @param visitorIp SSR only: the API trusts it thanks to `SSR_SECRET`. */
export function getHeaders(token?: string, visitorIp?: string | null): HeadersInit {
    const headers: HeadersInit = {
        "Content-Type": "application/json",
    }
    if (token) {
        headers["Authorization"] = `Bearer ${token}`
    }
    const ssrSecret = typeof window === "undefined" ? process.env.SSR_SECRET : undefined
    if (visitorIp && ssrSecret) {
        headers["X-SSR-Client-IP"] = visitorIp
        headers["X-SSR-Secret"] = ssrSecret
    }
    return headers
}
