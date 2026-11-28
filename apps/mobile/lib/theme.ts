import * as SecureStore from 'expo-secure-store'
import { Appearance } from 'react-native'

export type ThemeChoice = 'system' | 'light' | 'dark'

const KEY = 'theme'

/** The saved choice, read synchronously so the first frame already uses it. */
export function savedTheme(): ThemeChoice {
  const value = SecureStore.getItem(KEY)
  return value === 'light' || value === 'dark' ? value : 'system'
}

/** Overrides the system appearance app-wide (useColorScheme, native chrome). */
export function applyTheme(choice: ThemeChoice) {
  Appearance.setColorScheme(choice === 'system' ? 'unspecified' : choice)
}

export function saveTheme(choice: ThemeChoice) {
  applyTheme(choice)
  SecureStore.setItem(KEY, choice)
}
