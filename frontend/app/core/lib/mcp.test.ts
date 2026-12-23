import { describe, expect, it } from "vitest"
import { claudeInstallUrl, cursorInstallUrl, vscodeInstallUrl } from "./mcp"

const MCP_URL = "https://api.example.com/mcp"

describe("MCP install links", () => {
    it("prefills the Claude connector form", () => {
        const { origin, pathname, searchParams } = new URL(claudeInstallUrl(MCP_URL))

        expect(origin + pathname).toBe("https://claude.ai/customize/connectors")
        expect(searchParams.get("modal")).toBe("add-custom-connector")
        expect(searchParams.get("connectorName")).toBe("Minecraft Stats")
        expect(searchParams.get("connectorUrl")).toBe(MCP_URL)
    })

    it("encodes the Cursor configuration in base64", () => {
        const { searchParams } = new URL(cursorInstallUrl(MCP_URL))

        expect(searchParams.get("name")).toBe("minecraft-stats")
        expect(JSON.parse(atob(searchParams.get("config") ?? ""))).toEqual({ url: MCP_URL })
    })

    it("encodes the VS Code configuration in JSON", () => {
        const [scheme, config] = vscodeInstallUrl(MCP_URL).split("?")

        expect(scheme).toBe("vscode:mcp/install")
        expect(JSON.parse(decodeURIComponent(config))).toEqual({
            name: "minecraft-stats",
            type: "http",
            url: MCP_URL,
        })
    })
})
