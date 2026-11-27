import { Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useFocusEffect, useRouter } from 'expo-router'
import RenderHTML from 'react-native-render-html'
import ScreenWrapper from '../../../../components/ScreenWrapper'
import { useAuth } from '../../../../context/AuthContext'
import { theme } from '../../../../constants/theme'
import { createOrUpdateJournalEntry, fetchJournalEntries } from '../../../../services/journalService'
import BackButton from '../../../../components/BackButton'

const dateKey = date => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`

const JournalToday = () => {
  const router = useRouter()
  const { user } = useAuth()
  const [journal, setJournal] = useState({ userId: null, entries: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [retryCount, setRetryCount] = useState(0)
  const [selectedDate, setSelectedDate] = useState(null)
  const [composing, setComposing] = useState(false)
  const [draft, setDraft] = useState('')
  const [saveError, setSaveError] = useState(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const saveRequest = useRef(null)
  const currentUserId = useRef(user?.id)
  currentUserId.current = user?.id
  const { width } = useWindowDimensions()

  useFocusEffect(useCallback(() => {
    let active = true
    if (user?.id) {
      setLoading(true)
      setError(null)
      fetchJournalEntries(user.id).then(result => {
        if (!active) return
        setLoading(false)
        if (!result.success) {
          setError(result.msg || 'Could not fetch journal entries')
          return
        }
        setJournal({ userId: user.id, entries: result.data })
      })
    }
    return () => { active = false }
  }, [user?.id, retryCount]))

  useEffect(() => {
    saveRequest.current = null
    setSelectedDate(null)
    setComposing(false)
    setDraft('')
    setSaveError(null)
    setSaving(false)
    setSaved(false)
    if (!user?.id) router.replace('/features/screens/home')
  }, [user?.id])

  useEffect(() => () => { saveRequest.current = null }, [])

  const saveEntry = async () => {
    if (saveRequest.current) return
    if (!user?.id) {
      setSaveError('Sign in to save a journal entry.')
      return
    }
    if (!draft.trim()) {
      setSaveError('Write a reflection before saving.')
      return
    }

    const request = {}
    saveRequest.current = request
    setSaving(true)
    setSaveError(null)
    const userId = user.id
    const result = await createOrUpdateJournalEntry({ userId, body: draft })
    if (saveRequest.current !== request || currentUserId.current !== userId) return
    saveRequest.current = null
    setSaving(false)
    if (!result.success) {
      setSaveError(result.msg || 'Could not save your entry')
      return
    }

    setSelectedDate(dateKey(new Date(result.data.created_at)))
    setDraft('')
    setComposing(false)
    setSaved(true)
    setRetryCount(count => count + 1)
  }

  const entries = journal.userId === user?.id ? journal.entries : []
  const dates = new Map()
  entries.forEach(entry => {
    const date = new Date(entry.created_at)
    const key = dateKey(date)
    if (!dates.has(key)) dates.set(key, { date, entries: [] })
    dates.get(key).entries.push(entry)
  })

  return (
    <ScreenWrapper bg={theme.colors.surfaceBase}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <BackButton router={router} fallbackRoute="/features/screens/home" />
          <Text style={styles.title}>Private Journal</Text>
          <View style={styles.headerSpacer} />
        </View>

        <Text style={styles.subtitle}>Only you can see these reflections.</Text>

        {composing ? (
          <View style={styles.composer}>
            <TextInput
              accessibilityLabel="Journal entry"
              multiline
              placeholder="Write your reflection…"
              placeholderTextColor={theme.colors.inkDisabled}
              value={draft}
              onChangeText={setDraft}
              editable={!saving}
              style={styles.input}
            />
            {!!saveError && <Text accessibilityRole="alert" style={styles.saveError}>{saveError}</Text>}
            <View style={styles.composerActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancel journal entry"
                disabled={saving}
                onPress={() => { setComposing(false); setDraft(''); setSaveError(null) }}
                style={styles.cancelButton}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Save journal entry"
                disabled={saving}
                onPress={saveEntry}
                style={[styles.saveButton, saving && styles.disabledButton]}
              >
                <Text style={styles.saveText}>{saving ? 'Saving…' : 'Save entry'}</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Write a journal entry"
            onPress={() => { setSaved(false); setComposing(true) }}
            style={styles.addButton}
          >
            <Text style={styles.saveText}>Write a journal entry</Text>
          </Pressable>
        )}
        {saved && <Text accessibilityLiveRegion="polite" style={styles.saved}>Saved to your journal.</Text>}

        {loading ? (
          <Text style={styles.muted}>Loading your journal...</Text>
        ) : error ? (
          <View>
            <Text style={styles.muted}>{error}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Retry loading journal" style={styles.retryButton} onPress={() => setRetryCount(count => count + 1)}>
              <Text style={styles.retry}>Try again</Text>
            </Pressable>
          </View>
        ) : entries.length === 0 ? (
          <Text style={styles.muted}>Your private journal is ready for your first reflection.</Text>
        ) : Array.from(dates, ([key, group]) => (
          <View key={key}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${group.date.toLocaleDateString()}, ${group.entries.length} ${group.entries.length === 1 ? 'entry' : 'entries'}`}
              accessibilityHint="Show or hide entries for this date"
              accessibilityState={{ expanded: selectedDate === key }}
              onPress={() => setSelectedDate(current => current === key ? null : key)}
              style={styles.dateButton}
            >
              <Text style={styles.dateTitle}>{group.date.toLocaleDateString()}</Text>
              <View style={styles.dateMeta}>
                <Text style={styles.dateCount}>{group.entries.length} {group.entries.length === 1 ? 'entry' : 'entries'}</Text>
                <Text style={styles.dateToggle} accessibilityElementsHidden importantForAccessibility="no">{selectedDate === key ? '−' : '+'}</Text>
              </View>
            </Pressable>
            {selectedDate === key && group.entries.map(entry => (
              <View key={entry.id} style={styles.entry}>
                <View style={styles.entryHeader}>
                  <Text style={styles.feeling}>{entry.feeling || 'reflection'}</Text>
                  <Text style={styles.date}>{new Date(entry.created_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</Text>
                </View>
                {/<(?:p|div|br|strong|b|em|i|u|s|strike|ul|ol|li|a|span)\b[^>]*>/i.test(entry.body) ? (
                  <RenderHTML contentWidth={Math.max(0, width - 72)} source={{ html: entry.body }} baseStyle={styles.body} />
                ) : (
                  <Text style={styles.body}>{entry.body}</Text>
                )}
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
    </ScreenWrapper>
  )
}

export default JournalToday

const styles = StyleSheet.create({
  container: { padding: 20, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  headerSpacer: { width: 45 },
  title: { color: theme.colors.inkPrimary, fontFamily: theme.fonts.display, fontSize: 24 },
  subtitle: { color: theme.colors.inkSecondary, marginBottom: 20 },
  addButton: { minHeight: 48, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16, marginBottom: 16, backgroundColor: theme.colors.rust, borderRadius: theme.designRadius.full },
  composer: { marginBottom: 16 },
  input: { minHeight: 140, padding: 16, color: theme.colors.inkPrimary, backgroundColor: theme.colors.surfaceRaised, borderWidth: 1, borderColor: theme.colors.hairline, borderRadius: theme.designRadius.md, textAlignVertical: 'top' },
  composerActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12, marginTop: 12 },
  cancelButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  cancelText: { color: theme.colors.inkSecondary, fontWeight: theme.fonts.semibold },
  saveButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 20, backgroundColor: theme.colors.rust, borderRadius: theme.designRadius.full },
  disabledButton: { opacity: 0.6 },
  saveText: { color: theme.colors.surfaceRaised, fontWeight: theme.fonts.semibold },
  saveError: { color: theme.colors.dangerWarm, marginTop: 8 },
  saved: { color: theme.colors.inkSecondary, marginBottom: 12 },
  muted: { color: theme.colors.inkSecondary, marginTop: 28, textAlign: 'center' },
  retryButton: { minHeight: 44, justifyContent: 'center' },
  retry: { color: theme.colors.rust, textAlign: 'center', fontWeight: theme.fonts.semibold },
  dateButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 12, backgroundColor: theme.colors.surfaceRaised, borderColor: theme.colors.hairline, borderWidth: 1, borderRadius: theme.designRadius.sm },
  dateTitle: { color: theme.colors.inkPrimary, fontSize: 16, fontWeight: theme.fonts.semibold },
  dateMeta: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dateCount: { color: theme.colors.inkSecondary, fontSize: 13 },
  dateToggle: { color: theme.colors.inkSecondary, fontSize: 20 },
  entry: { backgroundColor: theme.colors.surfaceRaised, borderColor: theme.colors.hairline, borderWidth: 1, borderRadius: theme.designRadius.md, padding: 16, marginBottom: 12 },
  entryHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  feeling: { color: theme.colors.inkPrimary, fontWeight: '600', textTransform: 'capitalize' },
  date: { color: theme.colors.inkSecondary, fontSize: 12 },
  body: { color: theme.colors.inkPrimary, lineHeight: 22 },
})
