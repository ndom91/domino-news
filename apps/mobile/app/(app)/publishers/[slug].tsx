import { countryName, formatDate, plural } from '@dn/domain'
import {
  FUNDING_LABELS,
  LEAN_LABELS,
  type PublisherAssessment,
  RELIABILITY_LABELS,
} from '@dn/schemas'
import { useQuery } from '@tanstack/react-query'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import type { ReactNode } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { MutePublisher } from '../../../components/account/muted-publishers'
import { DeskHero } from '../../../components/desk-hero'
import { FollowToggle } from '../../../components/follow-toggle'
import { PublisherLogo } from '../../../components/publisher-logo'
import { openExternalLink } from '../../../components/story-detail/open-external-link'
import { SectionHeading } from '../../../components/story-detail/section-heading'
import { StoryRow } from '../../../components/story-row'
import { QueryScreen, Screen } from '../../../components/ui'
import { queries } from '../../../lib/api'
import { ThemeOverride, type Tokens, useTokens } from '../../../lib/theme'

export default function PublisherScreen() {
  const t = useTokens()
  const styles = createStyles(t)
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const router = useRouter()
  const publisher = useQuery(queries.publisher(slug))
  const ink = t.color.bandText

  return (
    <QueryScreen
      detail="This publisher may no longer be available."
      loading="Loading publisher"
      query={publisher}
      title="Publisher unavailable"
    >
      {(data) => {
        const now = new Date(publisher.dataUpdatedAt).toISOString()
        const languageLabel = data.languages.length ? data.languages.join(', ') : null
        return (
          <Screen>
            <Stack.Screen options={{ title: data.name }} />
            <ScrollView contentContainerStyle={styles.content}>
              <DeskHero
                fill={t.color.band}
                ink={ink}
                sheet
                tags={[
                  `Publisher · ${data.kind === 'official' ? 'Official source' : 'Newsroom'}`,
                  data.countryCode ? countryName(data.countryCode) : 'International',
                ]}
                title={data.name}
              >
                {/* The band is dark in both themes, so its controls use the dark tokens. */}
                <ThemeOverride value="dark">
                  <Pressable
                    accessibilityHint="Opens the publisher website"
                    accessibilityLabel={`Open ${data.domain}`}
                    accessibilityRole="link"
                    onPress={() => void openExternalLink(`https://${data.domain}`)}
                    style={({ pressed }) => [styles.domainLink, pressed ? styles.pressed : null]}
                  >
                    <Text style={[styles.domain, { color: ink }]}>{data.domain}</Text>
                  </Pressable>
                  {languageLabel ? (
                    <Text style={[styles.heroMeta, { color: ink }]}>{languageLabel}</Text>
                  ) : null}
                  <View style={styles.actions}>
                    <PublisherLogo size={48} slug={data.slug} />
                    <FollowToggle name={data.name} targetId={data.id} targetType="publisher" />
                  </View>
                  <MutePublisher id={data.id} name={data.name} />
                  <View style={[styles.counts, { borderColor: ink }]}>
                    <Count ink={ink} label="Stories" value={data.storiesCovered} />
                    <Count ink={ink} label="First reports" value={data.firstReports} />
                    <Count ink={ink} label="Articles seen" value={data.articleCount} />
                  </View>
                </ThemeOverride>
              </DeskHero>

              <View style={styles.body}>
                <Section title="Assessment">
                  <Assessment assessment={data.assessment} />
                </Section>

                <Section title="Source use">
                  <Text style={styles.text}>
                    {data.bodyPolicy === 'metadata_only'
                      ? 'Headlines and descriptions only'
                      : 'Article text processed, not stored'}
                  </Text>
                  {data.policyNote ? <Text style={styles.text}>{data.policyNote}</Text> : null}
                  {data.license ? <Text style={styles.meta}>Licence: {data.license}</Text> : null}
                  {data.policyReviewedAt ? (
                    <Text style={styles.meta}>Reviewed {formatDate(data.policyReviewedAt)}</Text>
                  ) : null}
                </Section>

                <Section title="Often covers the same stories as">
                  {data.coCoverage.length === 0 ? (
                    <Text style={styles.empty}>No shared stories yet.</Text>
                  ) : (
                    data.coCoverage.map((coverage) => (
                      <Pressable
                        accessibilityHint="Opens this publisher"
                        accessibilityLabel={coverage.publisher.name}
                        accessibilityRole="link"
                        key={coverage.publisher.id}
                        onPress={() => router.push(`/publishers/${coverage.publisher.slug}`)}
                        style={({ pressed }) => [styles.coverage, pressed ? styles.pressed : null]}
                      >
                        <PublisherLogo size={28} slug={coverage.publisher.slug} />
                        <Text style={styles.coverageName}>{coverage.publisher.name}</Text>
                        <Text style={styles.coverageCount}>
                          {plural(coverage.sharedStories, 'shared story')}
                        </Text>
                      </Pressable>
                    ))
                  )}
                </Section>

                <Section
                  flush={data.recentStories.map((story) => (
                    <StoryRow key={story.id} now={now} story={story} />
                  ))}
                  title={`Recent stories with ${data.name}`}
                >
                  {data.recentStories.length === 0 ? (
                    <Text style={styles.empty}>No published stories yet.</Text>
                  ) : null}
                </Section>
              </View>
            </ScrollView>
          </Screen>
        )
      }}
    </QueryScreen>
  )
}

function Count({ ink, label, value }: { ink: string; label: string; value: number }) {
  const styles = createStyles(useTokens())
  return (
    <View style={styles.count}>
      <Text style={[styles.countLabel, { color: ink }]}>{label}</Text>
      <Text style={[styles.countValue, { color: ink }]}>{value}</Text>
    </View>
  )
}

/** `children` sit inside the 16pt inset; `flush` rows (which inset themselves) follow them. */
function Section({
  children,
  flush,
  title,
}: {
  children?: ReactNode
  flush?: ReactNode
  title: string
}) {
  const styles = createStyles(useTokens())
  return (
    <View>
      <View style={styles.sectionInset}>
        <SectionHeading>{title}</SectionHeading>
        {children}
      </View>
      {flush}
    </View>
  )
}

function Assessment({ assessment }: { assessment: PublisherAssessment | null }) {
  const styles = createStyles(useTokens())
  if (!assessment) return <Text style={styles.empty}>Not assessed yet.</Text>

  const lean = assessment.lean ? LEAN_LABELS[assessment.lean] : 'Not rated'
  const funding = assessment.fundingModel ? FUNDING_LABELS[assessment.fundingModel] : 'Not stated'
  const reliability = assessment.reliabilityLevel
    ? RELIABILITY_LABELS[assessment.reliabilityLevel]
    : 'Not rated'

  return (
    <View style={styles.assessment}>
      <Text style={styles.text}>Ownership: {assessment.ownership}</Text>
      <Text style={styles.text}>Funding: {funding}</Text>
      <Text style={styles.text}>Reliability: {reliability}</Text>
      <Text style={styles.text}>
        Political lean: {lean}
        {assessment.leanBasis === 'estimated' ? ' (estimated)' : ''}
      </Text>
      <Text style={styles.meta}>Reviewed {formatDate(assessment.reviewedAt)}</Text>
    </View>
  )
}

const createStyles = (t: Tokens) =>
  StyleSheet.create({
    content: { flexGrow: 1, paddingBottom: t.space[12] },
    domainLink: {
      alignSelf: 'flex-start',
      marginTop: t.space[2],
      minHeight: t.size.tap,
      justifyContent: 'center',
    },
    domain: {
      fontFamily: t.font.semibold,
      fontSize: t.type.label,
      textDecorationLine: 'underline',
    },
    heroMeta: { fontFamily: t.font.semibold, fontSize: t.type.meta },
    actions: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: t.space[3],
      marginTop: t.space[4],
    },
    counts: {
      borderTopWidth: 1,
      flexDirection: 'row',
      marginTop: t.space[5],
      paddingTop: t.space[3],
    },
    count: { flex: 1, gap: t.space[1] },
    countLabel: { fontFamily: t.font.bold, fontSize: t.type.meta, textTransform: 'uppercase' },
    countValue: { fontFamily: t.font.condensed, fontSize: t.type.headline },
    // Inset to the sheet's edge, as on Latest; sections add the usual 16pt margin.
    // The body spaces its sections, so the first one sits right under the hero's sheet.
    body: { gap: t.space[10], marginHorizontal: t.space[2], paddingTop: t.space[2] },
    sectionInset: { gap: t.space[3], marginHorizontal: t.space[4] },
    text: {
      color: t.color.textSecondary,
      fontFamily: t.font.regular,
      fontSize: t.type.body,
      lineHeight: 23,
    },
    meta: { color: t.color.textMuted, fontFamily: t.font.medium, fontSize: t.type.meta },
    empty: { color: t.color.textMuted, fontFamily: t.font.regular, fontSize: t.type.body },
    assessment: { gap: t.space[2] },
    coverage: {
      alignItems: 'center',
      borderBottomColor: t.color.border,
      borderBottomWidth: 1,
      flexDirection: 'row',
      gap: t.space[3],
      paddingVertical: t.space[3],
    },
    coverageName: {
      color: t.color.text,
      flex: 1,
      fontFamily: t.font.condensed,
      fontSize: 22,
      lineHeight: 24,
    },
    coverageCount: { color: t.color.textMuted, fontFamily: t.font.regular, fontSize: t.type.meta },
    pressed: { opacity: 0.8 },
  })
