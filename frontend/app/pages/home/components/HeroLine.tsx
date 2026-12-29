import { useLanguage } from "@/core/contexts/LanguageContext"
import { useGaze } from "@/core/hooks/useGaze"
import type { Server } from "@/core/lib/api"
import { formatNumber } from "@/core/lib/utils"
import { HeroAction, HeroDescription, HeroStats, HeroTitle } from "@/pages/home/components/HeroParts"
import { useHeroTotals } from "@/pages/home/hooks/useHeroTotals"
import { PageContainer } from "@/ui/layout/PageContainer"

/** The line that closes the hero rises into Le Pic, under the live total. */
export function HeroLine({ servers }: { servers: Server[] }) {
    const { t, language } = useLanguage()
    const totals = useHeroTotals(servers)
    const gazeRef = useGaze(7)

    return (
        <div className="border-b-4 border-chart-1 pt-9 sm:pt-16 lg:pt-20">
            <PageContainer size="wide" className="flex flex-col justify-between gap-9 text-center sm:gap-12 lg:flex-row lg:gap-16 lg:text-left">
                <div className="flex max-w-2xl flex-col items-center gap-5 self-center sm:gap-6 lg:max-w-xl lg:flex-1 lg:items-start lg:pb-20">
                    <HeroTitle />
                    <HeroDescription />
                    <HeroAction />
                    <HeroStats totals={totals} className="justify-center gap-x-8 pt-2 sm:pt-4 sm:text-left" />
                </div>
                <div className="flex w-full flex-col items-center justify-end self-center lg:w-1/2 lg:max-w-[560px] lg:self-end">
                    <p className="flex flex-col items-center gap-2 text-center">
                        <span className="font-display text-7xl leading-none font-extrabold tracking-tight text-foreground tabular-nums xl:text-8xl">
                            {formatNumber(language, totals.players)}
                        </span>
                        <span className="text-base text-muted-foreground sm:text-lg">{t("hero.stats.players")}</span>
                    </p>
                    {/* Narrower than the screen, so that the line shows on both sides. */}
                    <svg viewBox="0 0 400 170" aria-hidden="true" className="mt-5 block w-[72%] max-w-[480px] sm:mt-6 sm:w-full">
                        <path d="M0 170C96 170 108 6 200 6S304 170 400 170Z" className="fill-chart-1" />
                        <g ref={gazeRef} className="fill-primary-foreground">
                            <rect className="pic-eye" x="172" y="48" width="14" height="27" rx="7" />
                            <rect className="pic-eye" x="214" y="48" width="14" height="27" rx="7" />
                        </g>
                    </svg>
                </div>
            </PageContainer>
        </div>
    )
}
