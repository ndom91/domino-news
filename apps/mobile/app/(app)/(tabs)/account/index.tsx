import { countryName, plural } from '@dn/domain'
import type { UserPreferences } from '@dn/schemas'
import { useQueryClient } from '@tanstack/react-query'
import Constants from 'expo-constants'
import { type Href, useRouter } from 'expo-router'
import { useState } from 'react'
import { Linking, StyleSheet, Text, View } from 'react-native'
import { DeleteAccount } from '../../../../components/account/delete-account'
import {
  PreferencesPage,
  SettingsGroup,
  SettingsPage,
  SettingsRow,
  useSettingsStyles,
} from '../../../../components/account/settings'
import { useUiStyles } from '../../../../components/ui'
import { authClient } from '../../../../lib/auth-client'
import { disableForYouAlerts } from '../../../../lib/for-you-alerts'
import {
  savedTheme,
  saveTheme,
  type ThemeChoice,
  type Tokens,
  useTokens,
} from '../../../../lib/theme'

const THEMES: ThemeChoice[] = ['system', 'light', 'dark']
const THEME_LABELS = { system: 'Match system', light: 'Light', dark: 'Dark' }

export default function AccountScreen() {
  const s = useSettingsStyles()
  const uiStyles = useUiStyles()
  const styles = createStyles(useTokens())
  const router = useRouter()
  const queryClient = useQueryClient()
  const session = authClient.useSession()
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState<string | null>(null)
  const [contactError, setContactError] = useState<string | null>(null)
  const [theme, setTheme] = useState(savedTheme)
  const user = session.data?.user

  async function openContact(url: string) {
    setContactError(null)
    try {
      await Linking.openURL(url)
    } catch {
      setContactError('Could not open the link. Please email domino-wire@ndo.dev instead.')
    }
  }

  async function signOut() {
    setSigningOut(true)
    setSignOutError(null)
    try {
      await disableForYouAlerts()
    } catch (error) {
      setSigningOut(false)
      setSignOutError(
        error instanceof Error
          ? `Could not turn off alerts before signing out: ${error.message}`
          : 'Could not turn off alerts before signing out. Check your connection and try again.',
      )
      return
    }
    const result = await authClient.signOut()
    if (!result.error) {
      queryClient.clear()
      router.replace('/sign-in')
      return
    }
    setSigningOut(false)
    setSignOutError(result.error.message ?? 'Could not sign out. Try again.')
  }

  const open = (href: Href) => () => router.push(href)

  function cycleTheme() {
    const next = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length] ?? 'system'
    saveTheme(next)
    setTheme(next)
  }

  return (
    <PreferencesPage>
      {(settings) => (
        <SettingsPage>
          <View style={styles.hero}>
            <Text style={uiStyles.eyebrow}>Your reader profile</Text>
            <Text style={styles.heading}>Account</Text>
            <Text style={styles.name}>{user?.name ?? 'Reader'}</Text>
          </View>

          <SettingsGroup title="For You">
            <SettingsRow
              detail={feedSummary(settings)}
              icon="sliders"
              onPress={open('/account/feed')}
              title="Your feed"
            />
            <SettingsRow
              detail="Publishers and narratives"
              icon="bookmark"
              onPress={open('/account/following')}
              title="Following"
            />
            <SettingsRow
              detail="Signals and hidden stories"
              icon="thumbs-up"
              onPress={open('/account/learned')}
              title="Learned from feedback"
            />
            <SettingsRow
              detail={locationSummary(settings)}
              icon="map-pin"
              onPress={open('/account/location')}
              title="Location"
            />
          </SettingsGroup>

          <SettingsGroup title="App">
            <SettingsRow
              detail="New stories in For You"
              icon="bell"
              onPress={open('/account/alerts')}
              title="Notifications"
            />
            <SettingsRow
              detail={settings.audioBriefingStyle === 'radio' ? 'Radio show' : 'Professional'}
              icon="headphones"
              onPress={open('/account/audio')}
              title="Audio briefing"
            />
            <SettingsRow
              accessibilityHint="Switches between matching the system, light and dark"
              detail={THEME_LABELS[theme]}
              icon={theme === 'dark' ? 'moon' : 'sun'}
              kind="action"
              onPress={cycleTheme}
              title="Theme"
            />
          </SettingsGroup>

          <SettingsGroup title="Privacy">
            <SettingsRow
              detail={settings.rememberReads ? 'On' : 'Off'}
              icon="clock"
              onPress={open('/account/history')}
              title="Reading history"
            />
          </SettingsGroup>

          <SettingsGroup title="Help">
            <SettingsRow
              detail="domino-wire@ndo.dev"
              kind="external"
              icon="mail"
              onPress={() => void openContact('mailto:domino-wire@ndo.dev')}
              title="Email us"
            />
            <SettingsRow
              kind="external"
              icon="message-circle"
              onPress={() => void openContact('https://dominowire.com/contact-us')}
              title="Contact page"
            />
          </SettingsGroup>
          {contactError ? (
            <Text accessibilityLiveRegion="polite" style={s.error}>
              {contactError}
            </Text>
          ) : null}

          <SettingsGroup title="Account">
            <SettingsRow
              disabled={signingOut}
              icon="log-out"
              kind="action"
              onPress={() => void signOut()}
              title={signingOut ? 'Signing out…' : 'Sign out'}
            />
            <DeleteAccount />
          </SettingsGroup>
          {signOutError ? (
            <Text accessibilityLiveRegion="polite" style={s.error}>
              {signOutError}
            </Text>
          ) : null}
          <Text style={styles.version}>Version {Constants.expoConfig?.version}</Text>
        </SettingsPage>
      )}
    </PreferencesPage>
  )
}

function feedSummary(settings: UserPreferences) {
  const count = settings.regions.length + settings.desks.length + settings.topics.length
  if (count === 0) return 'Pick regions, desks and topics'
  return plural(count, 'pick')
}

function locationSummary(settings: UserPreferences) {
  const local = settings.locality
  if (local)
    return [local.city ?? local.county, countryName(local.country)].filter(Boolean).join(', ')
  return settings.country ? countryName(settings.country) : 'Not set'
}

const createStyles = (t: Tokens) =>
  StyleSheet.create({
    hero: {
      backgroundColor: t.color.band,
      gap: t.space[2],
      margin: -t.space[4],
      marginBottom: 0,
      padding: t.space[5],
    },
    heading: {
      color: t.color.bandText,
      fontFamily: t.font.condensed,
      fontSize: 48,
      lineHeight: 48,
      letterSpacing: -0.8,
    },
    name: { color: t.color.bandMuted, fontFamily: t.font.semibold, fontSize: t.type.bodyLarge },
    version: {
      color: t.color.textMuted,
      fontFamily: t.font.regular,
      fontSize: t.type.meta,
      opacity: 0.6,
      textAlign: 'center',
    },
  })
