/** Items leading to one page of a larger section, active on all its pages. */
const NAV_SECTIONS = ["/account", "/rankings"]

export function isNavItemActive(to: string, activeRoute: string) {
    const section = NAV_SECTIONS.find((prefix) => to.startsWith(prefix))
    return section ? activeRoute.startsWith(section) : activeRoute === to
}
