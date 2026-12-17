/**
 * Light or dark mode (spec: Light and dark mode). The choice is kept in this browser's
 * localStorage. index.html applies it before the first paint with a copy of these few
 * lines, so a dark page never flashes light; keep the two in step.
 */
import { useState } from 'react'

export type Theme = 'light' | 'dark'

export const THEME_KEY = 'accountable-theme'

/** The saved mode, or light when nothing valid is saved or storage can't be read. */
export function readTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

/** Saves the mode; if storage is blocked the mode still applies, just isn't remembered. */
export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    // Nothing to do: the choice lasts until the page is closed.
  }
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme
}

export function useTheme(): [Theme, (theme: Theme) => void] {
  const [theme, setThemeState] = useState(readTheme)
  const setTheme = (next: Theme) => {
    applyTheme(next)
    saveTheme(next)
    setThemeState(next)
  }
  return [theme, setTheme]
}
