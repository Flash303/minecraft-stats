import path from "node:path"
import { Resvg, renderAsync, type ResvgRenderOptions } from "@resvg/resvg-js"
import type { Server, ServerRecord } from "@/core/lib/api"
import type { Language } from "@/core/lib/accept-language"
import { computePlayerStats } from "@/core/lib/chartUtils"
import { translate } from "@/core/lib/i18n"
import { formatDate, formatNumber } from "@/core/lib/utils"

const WIDTH = 1200
const HEIGHT = 630
const MARGIN = 80
const CHART_TOP = 390
const CHART_BOTTOM = 560
/** Longer than this without a point is a hole in the curve, never a line. */
const MAX_GAP_SECONDS = 30 * 60

// Dark theme of index.css: an SVG cannot read the CSS variables.
const COLORS = {
    background: "#141416",
    foreground: "#f6f3ee",
    muted: "#aeaaa3",
    grid: "#2a2a2e",
    primary: "#ff7a3d",
    offline: "#ff9b8f",
}

// Relative to the working directory: `frontend/` in dev, `/app` in the Docker image.
const FONT_DIR = path.join(process.cwd(), "app/assets/og")
const RENDER_OPTIONS: ResvgRenderOptions = {
    font: {
        fontFiles: ["PlusJakartaSans-Medium.ttf", "PlusJakartaSans-ExtraBold.ttf"].map((file) => path.join(FONT_DIR, file)),
        loadSystemFonts: false,
        defaultFontFamily: "Plus Jakarta Sans",
    },
}

/** The font files only have latin letters: these languages get an English image. */
const LANGUAGES_WITHOUT_GLYPHS: ReadonlySet<Language> = new Set(["ru", "zh", "ja", "ko", "he", "ka", "vi"])

export function ogImageLanguage(lang: Language): Language {
    return LANGUAGES_WITHOUT_GLYPHS.has(lang) ? "en" : lang
}

export function escapeXml(text: string): string {
    return text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)
}

/** The name without the characters missing from the font, or the address when nothing is left. */
export function drawableName(name: string, ip: string): string {
    const drawable = name.replace(/[^\u0020-\u007e\u00a0-\u024f\u2010-\u2026]/g, "").replace(/\s+/g, " ").trim()
    return /[\p{L}\p{N}]/u.test(drawable) ? drawable : ip
}

function text(x: number, y: number, size: number, content: string, opts: { color?: string; bold?: boolean; anchor?: "start" | "middle" | "end" } = {}): string {
    const { color = COLORS.foreground, bold = false, anchor = "start" } = opts
    return `<text x="${x}" y="${y}" font-family="Plus Jakarta Sans" font-size="${size}" font-weight="${bold ? 800 : 500}" fill="${color}" text-anchor="${anchor}">${escapeXml(content)}</text>`
}

function textWidth(content: string, size: number, bold: boolean): number {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="4000" height="200">${text(0, 100, size, content, { bold })}</svg>`
    return new Resvg(svg, RENDER_OPTIONS).getBBox()?.width ?? 0
}

/** Shrinks the text down to `minSize`, then cuts it, for it to fit `maxWidth`. */
function fitText(content: string, maxWidth: number, size: number, minSize: number, bold: boolean): { content: string; size: number } {
    const width = textWidth(content, size, bold)
    if (width <= maxWidth) return { content, size }
    const scaled = Math.floor((size * maxWidth) / width)
    if (scaled >= minSize) return { content, size: scaled }
    const kept = Math.max(1, Math.floor((content.length * scaled) / minSize) - 1)
    return { content: `${content.slice(0, kept).trimEnd()}…`, size: minSize }
}

/** Splits the records at every hole, one curve per part. */
export function splitAtGaps(records: ServerRecord[]): ServerRecord[][] {
    const parts: ServerRecord[][] = []
    for (const record of records) {
        const part = parts.at(-1)
        if (part && record.date - part[part.length - 1].date <= MAX_GAP_SECONDS) part.push(record)
        else parts.push([record])
    }
    return parts
}

function formatTime(timestampMs: number): string {
    return new Date(timestampMs).toISOString().slice(11, 16)
}

function chart(records: ServerRecord[], now: number, lang: Language): string {
    const end = Math.floor(now / 1000)
    const start = end - 24 * 3600
    const max = computePlayerStats(records)?.max
    const x = (date: number) => +(((date - start) / (end - start)) * WIDTH).toFixed(1)
    const y = (value: number) => +(CHART_BOTTOM - (value / (max || 1)) * (CHART_BOTTOM - CHART_TOP)).toFixed(1)

    const curves = splitAtGaps(records).map((part) => {
        const line = part.map((r) => `${x(r.date)} ${y(r.value)}`).join("L")
        return `<path d="M${line}L${x(part[part.length - 1].date)} ${CHART_BOTTOM}L${x(part[0].date)} ${CHART_BOTTOM}Z" fill="${COLORS.primary}" fill-opacity="0.15"/>
<path d="M${line}" fill="none" stroke="${COLORS.primary}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`
    }).join("")

    // A mark every six hours, on round UTC hours.
    const step = 6 * 3600
    let axis = ""
    for (let tick = Math.ceil(start / step) * step; tick <= end; tick += step) {
        const position = x(tick)
        if (position < 50 || position > WIDTH - 50) continue
        axis += `<path d="M${position} ${CHART_TOP}V${CHART_BOTTOM}" stroke="${COLORS.grid}" stroke-width="2"/>`
        axis += text(position, 604, 26, formatTime(tick * 1000), { color: COLORS.muted, anchor: "middle" })
    }
    const top = `<path d="M0 ${CHART_TOP}H${WIDTH}" stroke="${COLORS.grid}" stroke-width="2"/>
${max === undefined ? "" : text(WIDTH - MARGIN, CHART_TOP - 16, 26, `max. ${formatNumber(lang, max)}`, { color: COLORS.muted, anchor: "end" })}`
    return `${top}${axis}<path d="M0 ${CHART_BOTTOM}H${WIDTH}" stroke="${COLORS.grid}" stroke-width="2"/>${curves}`
}

const LOGO = `<g transform="translate(${WIDTH - MARGIN - 64} 72) scale(1.3333)"><rect width="48" height="48" rx="14" fill="${COLORS.primary}"/><g fill="${COLORS.background}"><path d="M8 37V25.5a9.5 9.5 0 0 1 19 0V37a3 3 0 0 1-6 0V25.5a3.5 3.5 0 0 0-7 0V37a3 3 0 0 1-6 0Z"/><path d="M21 25.5V18a9.5 9.5 0 0 1 19 0v7.5a3 3 0 0 1-6 0V18a3.5 3.5 0 0 0-7 0v7.5a3 3 0 0 1-6 0Z"/><circle cx="37" cy="36.25" r="3.75"/></g></g>`

export interface ServerOgImage {
    server: Pick<Server, "name" | "ip" | "last_status" | "last_connected">
    /** Last 24 hours, sorted by date (unix seconds). */
    records: ServerRecord[]
    /** PNG of the server icon. */
    icon: Uint8Array | null
    lang: Language
    /** Unix milliseconds: written on the image, since apps keep showing it for a long time. */
    now: number
}

export function serverOgSvg({ server, records, icon, lang: requestedLang, now }: ServerOgImage): string {
    const lang = ogImageLanguage(requestedLang)
    const left = icon ? MARGIN + 112 + 32 : MARGIN
    const maxWidth = WIDTH - MARGIN - 64 - 40 - left
    const name = fitText(drawableName(server.name, server.ip), maxWidth, 64, 40, true)
    const ip = fitText(server.ip, maxWidth, 32, 24, false)

    const isOnline = server.last_status === "online"
    const count = isOnline ? formatNumber(lang, server.last_connected ?? 0) : translate(lang, "common.offline")
    const countWidth = isOnline ? textWidth(count, 84, true) : 0
    const date = `${formatDate(now, lang)}, ${formatTime(now)} UTC`

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
<rect width="${WIDTH}" height="${HEIGHT}" fill="${COLORS.background}"/>
${icon ? `<clipPath id="icon"><rect x="${MARGIN}" y="64" width="112" height="112" rx="24"/></clipPath><image x="${MARGIN}" y="64" width="112" height="112" clip-path="url(#icon)" image-rendering="optimizeSpeed" href="data:image/png;base64,${Buffer.from(icon).toString("base64")}"/>` : ""}
${text(left, 120, name.size, name.content, { bold: true })}
${text(left, 168, ip.size, ip.content, { color: COLORS.muted })}
${LOGO}
${text(MARGIN, 288, 84, count, { bold: true, color: isOnline ? COLORS.foreground : COLORS.offline })}
${isOnline ? text(MARGIN + countWidth + 24, 288, 40, translate(lang, "common.players"), { color: COLORS.muted }) : ""}
${text(WIDTH - MARGIN, 288, 32, date, { bold: true, color: COLORS.primary, anchor: "end" })}
${text(MARGIN, CHART_TOP - 16, 26, translate(lang, "serverDetail.last24Hours"), { color: COLORS.muted })}
${chart(records, now, lang)}
</svg>`
}

export async function renderServerOgImage(image: ServerOgImage): Promise<Uint8Array<ArrayBuffer>> {
    return new Uint8Array((await renderAsync(serverOgSvg(image), RENDER_OPTIONS)).asPng())
}
