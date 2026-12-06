import type { ReactNode } from "react";
import { DiscoverCard } from "./DiscoverCard";
import type { ScoredServer } from "@/core/lib/discovery";

interface DiscoverRailProps {
    icon: ReactNode;
    title: string;
    subtitle: string;
    items: ScoredServer[];
    emptyText: string;
}

/** Horizontal snap rail: the visual opposite of the home grid. */
export function DiscoverRail({ icon, title, subtitle, items, emptyText }: DiscoverRailProps) {
    if (items.length === 0) return null;
    return (
        <section aria-label={title} className="flex flex-col gap-3">
            <div className="flex items-center gap-2.5">
                <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">{icon}</span>
                <div className="min-w-0">
                    <h2 className="truncate text-base font-extrabold tracking-tight text-foreground sm:text-lg">{title}</h2>
                    <p className="truncate text-xs text-muted-foreground sm:text-sm">{subtitle}</p>
                </div>
            </div>
            {items.length > 0 ? (
                <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pt-1 pb-3 sm:mx-0 sm:px-1">
                    {items.map(({ server, reasons }) => (
                        <DiscoverCard key={server.id} server={server} reasons={reasons} />
                    ))}
                </div>
            ) : (
                <p className="rounded-xl border border-dashed py-8 text-center text-sm text-muted-foreground italic">{emptyText}</p>
            )}
        </section>
    );
}
