import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface Preferences {
  dark: boolean
  stacked: boolean
  fontSize: number
  wrap: boolean
  lineNumbers: boolean
}

export const usePreferences = create<Preferences>()(
  persist<Preferences>(
    () => ({
      dark: true,
      stacked: false,
      fontSize: matchMedia('(max-width: 639px)').matches ? 14 : 16,
      wrap: true,
      lineNumbers: true,
    }),
    { name: 'playcode-preferences' },
  ),
)

export const codeFont = '"JetBrains Mono Variable", Consolas, monospace'
export const modifier = /Mac|iPad|iPhone/.test(navigator.platform) ? '⌘' : 'Ctrl'
