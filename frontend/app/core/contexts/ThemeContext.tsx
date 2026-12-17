import {
    createContext,
    useEffect,
    useState,
    type ReactNode
} from "react"

type Theme = "light" | "dark"

interface ThemeContextType {
    theme: Theme
    toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined)

export { ThemeContext }

export function ThemeProvider({ children, serverTheme }: { children: ReactNode, serverTheme?: Theme | null }) {
    // The SSR cookie is the source of truth; without a cookie (first visit),
    // resolve the system preference synchronously to stay consistent with the
    // anti-flash script in <head> (root.tsx).
    const [theme, setTheme] = useState<Theme>(() => {
        if (serverTheme) return serverTheme
        if (typeof window !== "undefined" && !window.matchMedia("(prefers-color-scheme: dark)").matches) {
            return "light"
        }
        return "dark"
    })

    // Apply the class and persist the cookie (including on mount: the system
    // preference thus becomes the theme served by SSR on the next visit).
    // Idempotent, so no flash is possible.
    useEffect(() => {
        document.cookie = `theme=${theme}; path=/; max-age=31536000; SameSite=Lax`
        document.documentElement.classList.toggle("dark", theme === "dark")
        // The media-based metas in root.tsx follow the OS preference only;
        // override their content so browser chrome follows the chosen theme.
        const themeColor = theme === "dark" ? "#09090b" : "#f4f4f5"
        document
            .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
            .forEach((meta) => {
                meta.content = themeColor
            })
    }, [theme])

    const toggleTheme = () => {
        const next: Theme = theme === "light" ? "dark" : "light"
        // Apply the class synchronously BEFORE React re-renders consumers:
        // chart colors resolve CSS variables during render/effects, and those
        // run before this provider's passive effect would toggle the class.
        if (typeof document !== "undefined") {
            document.documentElement.classList.toggle("dark", next === "dark")
        }
        setTheme(next)
    }

    return (
        <ThemeContext.Provider value={{ theme, toggleTheme }}>
            {children}
        </ThemeContext.Provider>
    )
}
