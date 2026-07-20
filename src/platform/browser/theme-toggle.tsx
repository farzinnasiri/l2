"use client"

import * as React from "react"
import { Moon, Sun, Laptop } from "lucide-react"
import { useTheme } from "next-themes"

import { Button } from "@/components/ui/button"

export function ThemeToggle() {
    const { theme, setTheme } = useTheme()

    // Using resolvedTheme could be useful but for visual feedback of the MODE, we use 'theme'
    // But 'theme' might be undefined on server/first render.
    // We stick to the user's explicit request: cycle modes.

    // We need to know if we are in 'system' mode to show the laptop.
    // The previous implementation used CSS classes for dark/light which is fine for 2-state.
    // For 3-state, conditional rendering is cleaner.

    const [mounted, setMounted] = React.useState(false)

    React.useEffect(() => {
        setMounted(true)
    }, [])

    const toggleTheme = () => {
        if (theme === 'dark') setTheme('light')
        else if (theme === 'light') setTheme('system')
        else setTheme('dark')
    }

    if (!mounted) {
        return (
            <Button variant="outline" size="icon" className="rounded-full shadow-lg h-14 w-14 bg-background">
                <Sun className="h-[1.2rem] w-[1.2rem]" />
            </Button>
        )
    }

    return (
        <Button variant="outline" size="icon" className="rounded-full shadow-lg h-14 w-14 bg-background" onClick={toggleTheme}>
            {theme === 'light' && <Sun className="h-[1.2rem] w-[1.2rem]" />}
            {theme === 'dark' && <Moon className="h-[1.2rem] w-[1.2rem]" />}
            {theme === 'system' && <Laptop className="h-[1.2rem] w-[1.2rem]" />}
            <span className="sr-only">Toggle theme</span>
        </Button>
    )
}
