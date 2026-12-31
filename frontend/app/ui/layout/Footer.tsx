import type { ReactNode } from "react"
import { Link } from "react-router"
import { ArrowUpRight, Heart } from "lucide-react"
import { useAuth } from "@clerk/react"
import { useLanguage } from "@/core/contexts/LanguageContext"
import { API_DOCS_URL } from "@/core/lib/mcp"
import { DEFAULT_RANKING, rankingPath } from "@/core/lib/rankings"
import { Logo } from "@/ui/components/Logo"
import { PageContainer } from "./PageContainer"

const GITHUB_URL = "https://github.com/Flash303/minecraft-stats"
const STATUS_URL = "https://status.mc-stats.fr"

export function Footer() {
    const { t } = useLanguage()
    const { isSignedIn } = useAuth()
    const currentYear = new Date().getFullYear()

    return (
        <footer className="border-t">
            <PageContainer size="wide" className="flex flex-col justify-between gap-10 py-10 sm:py-12 xl:flex-row xl:gap-16">
                <div className="flex max-w-sm flex-col gap-3">
                    <div className="flex items-center gap-2">
                        <Logo className="size-7" />
                        <span className="font-display text-lg font-extrabold tracking-tight text-foreground">
                            {t("header.title")}
                        </span>
                    </div>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                        {t("footer.description")}
                    </p>
                </div>

                <nav aria-label={t("header.navigation")} className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-[repeat(3,auto)] xl:gap-x-16">
                    <LinkGroup title={t("footer.explore")}>
                        <FooterLink to="/">{t("footer.home")}</FooterLink>
                        <FooterLink to={rankingPath(DEFAULT_RANKING)}>{t("rankings.nav")}</FooterLink>
                        <FooterLink to="/compare">{t("common.compare")}</FooterLink>
                        {isSignedIn && <FooterLink to="/account/servers">{t("common.myServers")}</FooterLink>}
                    </LinkGroup>
                    <LinkGroup title={t("footer.developers")}>
                        <FooterLink to={API_DOCS_URL}>API</FooterLink>
                        <FooterLink to="/mcp">MCP</FooterLink>
                        <FooterLink to={GITHUB_URL}>{t("footer.github")}</FooterLink>
                        <FooterLink to={STATUS_URL}>{t("footer.status")}</FooterLink>
                    </LinkGroup>
                    <LinkGroup title={t("footer.legalGroup")}>
                        <FooterLink to="/terms">{t("footer.terms")}</FooterLink>
                        <FooterLink to="/privacy">{t("footer.privacy")}</FooterLink>
                        <FooterLink to="/legal">{t("footer.legal")}</FooterLink>
                    </LinkGroup>
                </nav>
            </PageContainer>

            {/* Bottom Row: Copyright & Technology stack info */}
            <div className="border-t">
                <PageContainer size="wide" className="flex flex-col justify-between gap-2 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center">
                    <div>
                        &copy; {currentYear} {t("header.title")}. {t("footer.rights")}
                    </div>
                    <div className="flex items-center gap-1">
                        <span>{t("footer.madeWith")}</span>
                        <Heart className="size-3 fill-destructive text-destructive motion-safe:animate-pulse" />
                        <span>{t("footer.forCommunity")}</span>
                    </div>
                </PageContainer>
            </div>
        </footer>
    )
}

function LinkGroup({ title, children }: { title: string; children: ReactNode }) {
    return (
        // The last group has the longest labels: a full row on phones.
        <div className="min-w-0 last:col-span-2 sm:last:col-span-1">
            <h2 className="mb-1 text-sm font-bold text-foreground">{title}</h2>
            <ul>{children}</ul>
        </div>
    )
}

const LINK_CLASS =
    "flex min-h-11 items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-primary sm:min-h-8"

/** Other sites open in a new tab, marked by an arrow. */
function FooterLink({ to, children }: { to: string; children: ReactNode }) {
    return (
        <li>
            {to.startsWith("http") ? (
                <a href={to} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
                    {children}
                    <ArrowUpRight aria-hidden="true" className="size-3.5" />
                </a>
            ) : (
                <Link to={to} className={LINK_CLASS}>{children}</Link>
            )}
        </li>
    )
}
