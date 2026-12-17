import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../../lib/theme'
import styles from './Shell.module.css'

/** Switches between light and dark mode; its label names the mode it switches to. */
export function ThemeToggle() {
  const [theme, setTheme] = useTheme()
  const dark = theme === 'dark'
  const Icon = dark ? Sun : Moon
  return (
    <button type="button" className={styles.toggle} onClick={() => setTheme(dark ? 'light' : 'dark')} data-theme-toggle>
      <Icon aria-hidden="true" />
      {dark ? 'Light mode' : 'Dark mode'}
    </button>
  )
}
