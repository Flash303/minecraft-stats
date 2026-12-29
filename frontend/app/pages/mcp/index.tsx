import type { MetaFunction } from "react-router"
import { BookOpen, MessageCircle } from "lucide-react"
import { useLanguage } from "@/core/contexts/LanguageContext"
import type { Language } from "@/core/lib/i18n"
import { API_DOCS_URL, claudeCodeCommand, geminiCliCommand, MCP_URL } from "@/core/lib/mcp"
import {
    resolveMetaLanguage,
    siteTitle,
    staticPageMeta,
    translateMeta,
    urlLanguage,
    type DocumentMeta,
    type RouteMetaHandle,
} from "@/core/lib/seo-meta"
import { Button } from "@/ui/components/button"
import { PageContainer } from "@/ui/layout/PageContainer"
import { MCP_CLIENTS } from "./clients"
import { ClientCard } from "./components/ClientCard"
import { CopyField } from "./components/CopyField"

const EXAMPLE_KEYS = ["mcp.example1", "mcp.example2", "mcp.example3"] as const

function mcpMetaStrings(lang: Language): DocumentMeta {
    return {
        title: siteTitle(lang, "mcp.title"),
        description: translateMeta(lang, "mcp.description"),
    }
}

export const meta: MetaFunction = ({ matches, location }) =>
    staticPageMeta({
        ...mcpMetaStrings(resolveMetaLanguage(matches)),
        path: "/mcp",
        urlLang: urlLanguage(location),
    })

export const handle: RouteMetaHandle = {
    getDocumentMeta: (_data: unknown, lang: Language) => mcpMetaStrings(lang),
}

export default function Mcp() {
    const { t } = useLanguage()

    return (
        <PageContainer className="space-y-12 py-10 sm:py-12">
            <header className="space-y-6">
                <div className="max-w-2xl space-y-3">
                    <h1 className="text-4xl font-extrabold tracking-tight text-foreground">{t("mcp.title")}</h1>
                    <p className="leading-relaxed text-muted-foreground">{t("mcp.description")}</p>
                </div>
                <CopyField label={t("mcp.serverUrl")} value={MCP_URL} />
            </header>

            <section aria-labelledby="mcp-clients" className="space-y-4">
                <h2 id="mcp-clients" className="text-xl font-bold text-foreground">{t("mcp.clientsTitle")}</h2>
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {MCP_CLIENTS.map((client) => (
                        <ClientCard key={client.name} client={client} />
                    ))}
                </ul>
            </section>

            <section aria-labelledby="mcp-terminal" className="space-y-4">
                <h2 id="mcp-terminal" className="text-xl font-bold text-foreground">{t("mcp.terminalTitle")}</h2>
                <div className="space-y-4">
                    <CopyField label="Claude Code" value={claudeCodeCommand(MCP_URL)} />
                    <CopyField label="Gemini CLI" value={geminiCliCommand(MCP_URL)} />
                </div>
            </section>

            <section aria-labelledby="mcp-examples" className="space-y-4">
                <h2 id="mcp-examples" className="text-xl font-bold text-foreground">{t("mcp.examplesTitle")}</h2>
                <ul className="space-y-3">
                    {EXAMPLE_KEYS.map((key) => (
                        <li key={key} className="flex items-start gap-3 text-muted-foreground">
                            <MessageCircle aria-hidden="true" className="mt-1 size-4 shrink-0 text-primary" />
                            {t(key)}
                        </li>
                    ))}
                </ul>
            </section>

            <section
                aria-labelledby="mcp-api"
                className="flex flex-col gap-4 rounded-2xl border bg-card shadow-card p-6 sm:flex-row sm:items-center sm:justify-between"
            >
                <div className="space-y-1">
                    <h2 id="mcp-api" className="text-xl font-bold text-foreground">{t("mcp.apiTitle")}</h2>
                    <p className="text-sm text-muted-foreground">{t("mcp.apiDescription")}</p>
                </div>
                <Button variant="outline" asChild>
                    <a href={API_DOCS_URL} target="_blank" rel="noopener noreferrer">
                        <BookOpen />
                        {t("mcp.apiButton")}
                    </a>
                </Button>
            </section>
        </PageContainer>
    )
}
