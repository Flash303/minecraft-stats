import { PUBLIC_API_URL } from "@/core/lib/config"

export const MCP_URL = `${PUBLIC_API_URL}/mcp`
export const API_DOCS_URL = `${PUBLIC_API_URL}/docs`

const DISPLAY_NAME = "Minecraft Stats"
const SERVER_NAME = "minecraft-stats"

/** https://claude.com/docs/connectors/building/directory-vs-custom */
export function claudeInstallUrl(mcpUrl: string): string {
    const params = new URLSearchParams({
        modal: "add-custom-connector",
        connectorName: DISPLAY_NAME,
        connectorUrl: mcpUrl,
    })
    return `https://claude.ai/customize/connectors?${params}`
}

/** https://cursor.com/docs/mcp/install-links */
export function cursorInstallUrl(mcpUrl: string): string {
    const config = btoa(JSON.stringify({ url: mcpUrl }))
    return `cursor://anysphere.cursor-deeplink/mcp/install?name=${SERVER_NAME}&config=${encodeURIComponent(config)}`
}

/** https://code.visualstudio.com/api/extension-guides/ai/mcp */
export function vscodeInstallUrl(mcpUrl: string): string {
    const config = { name: SERVER_NAME, type: "http", url: mcpUrl }
    return `vscode:mcp/install?${encodeURIComponent(JSON.stringify(config))}`
}

export function claudeCodeCommand(mcpUrl: string): string {
    return `claude mcp add --transport http ${SERVER_NAME} ${mcpUrl}`
}

export function geminiCliCommand(mcpUrl: string): string {
    return `gemini mcp add --transport http ${SERVER_NAME} ${mcpUrl}`
}
