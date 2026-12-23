import type { IconType } from "react-icons"
import { SiClaude, SiCursor, SiGooglegemini } from "react-icons/si"
import { VscOpenai, VscVscode } from "react-icons/vsc"
import type { TranslationKey } from "@/core/contexts/LanguageContext"
import { claudeInstallUrl, cursorInstallUrl, MCP_URL, vscodeInstallUrl } from "@/core/lib/mcp"

export interface McpClient {
    name: string
    icon: IconType
    url: string
    hintKey: TranslationKey
    /** Whether `url` prefills the MCP server, or only opens the client settings. */
    hasInstallLink: boolean
}

export const MCP_CLIENTS: McpClient[] = [
    {
        name: "Claude",
        icon: SiClaude,
        url: claudeInstallUrl(MCP_URL),
        hintKey: "mcp.installHint",
        hasInstallLink: true,
    },
    {
        name: "Cursor",
        icon: SiCursor,
        url: cursorInstallUrl(MCP_URL),
        hintKey: "mcp.installHint",
        hasInstallLink: true,
    },
    {
        name: "VS Code",
        icon: VscVscode,
        url: vscodeInstallUrl(MCP_URL),
        hintKey: "mcp.installHint",
        hasInstallLink: true,
    },
    {
        name: "ChatGPT",
        icon: VscOpenai,
        url: "https://chatgpt.com/plugins",
        hintKey: "mcp.chatgptHint",
        hasInstallLink: false,
    },
    {
        name: "Gemini",
        icon: SiGooglegemini,
        url: "https://gemini.google.com/apps",
        hintKey: "mcp.geminiHint",
        hasInstallLink: false,
    },
]
