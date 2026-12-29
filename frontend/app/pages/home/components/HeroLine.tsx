import { useLanguage } from "@/core/contexts/LanguageContext"
import type { Server } from "@/core/lib/api"
import { HeroTaupi } from "@/pages/home/components/HeroTaupi"
import { HeroAction, HeroDescription, HeroStats, HeroTitle } from "@/pages/home/components/HeroParts"
import { useHeroTotals } from "@/pages/home/hooks/useHeroTotals"
import { RollingNumber } from "@/ui/components/RollingNumber"
import { PageContainer } from "@/ui/layout/PageContainer"

/** The line that closes the hero rises into Taupi, under the live total. */
export function HeroLine({ servers }: { servers: Server[] }) {
    const { t } = useLanguage()
    const totals = useHeroTotals(servers)

    return (
        <div className="relative overflow-clip pt-9 pb-1 sm:pt-16 lg:pt-20">
            {/* The line. Not a border: Taupi stands in the middle of it, so that no seam shows between them. */}
            <div className="absolute inset-x-0 bottom-0 h-1 bg-chart-1" />
            <PageContainer size="wide" className="flex flex-col justify-between gap-9 text-center sm:gap-12 lg:flex-row lg:gap-16 lg:text-left">
                <div className="flex max-w-2xl flex-col items-center gap-5 self-center sm:gap-6 lg:max-w-xl lg:flex-1 lg:items-start lg:pb-20">
                    <HeroTitle />
                    <HeroDescription />
                    <HeroAction />
                    <HeroStats totals={totals} className="justify-center gap-x-8 pt-2 sm:pt-4 sm:text-left" />
                </div>
                <div className="flex w-full flex-col items-center justify-end self-center lg:w-1/2 lg:max-w-[560px] lg:self-end">
                    <p className="relative z-10 flex flex-col items-center gap-2 text-center">
                        <RollingNumber
                            value={totals.players}
                            rollIn
                            className="font-display text-7xl font-extrabold tracking-tight text-foreground xl:text-8xl"
                        />
                        <span className="text-base text-muted-foreground sm:text-lg">{t("hero.stats.players")}</span>
                    </p>
                    {/* Narrower than the screen, so that the line shows on both sides. */}
                    <HeroTaupi />
                </div>
            </PageContainer>
        </div>
    )
}
