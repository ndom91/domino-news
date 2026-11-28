import { nativeDarkTokens, nativeTokens } from '@dn/design-tokens/native'
import * as SecureStore from 'expo-secure-store'
import { createContext, use } from 'react'
import { Appearance, useColorScheme } from 'react-native'

export type ThemeChoice = 'system' | 'light' | 'dark'
export type Tokens = typeof nativeTokens | typeof nativeDarkTokens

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

/** Forces a subtree light or dark, for previews such as `app/dev/story-hero.tsx`. */
export const ThemeOverride = createContext<'light' | 'dark' | null>(null)

/** The design tokens for the current appearance. Build colour styles from these, not `nativeTokens`. */
export function useTokens(): Tokens {
  const override = use(ThemeOverride)
  const system = useColorScheme()
  return (override ?? system) === 'dark' ? nativeDarkTokens : nativeTokens
}
