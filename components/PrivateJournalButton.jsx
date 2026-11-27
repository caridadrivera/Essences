import React from 'react'
import { Pressable, StyleSheet, Text } from 'react-native'
import { useRouter } from 'expo-router'
import Icon from '../assets/icons'
import { theme } from '../constants/theme'

const PrivateJournalButton = () => {
  const router = useRouter()

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open private journal"
      onPress={() => router.push('/features/screens/journal-today')}
      style={styles.button}
    >
      <Icon name="lockIcon" size={18} color={theme.colors.inkSecondary} />
      <Text style={styles.text}>Private Journal</Text>
      <Text style={styles.arrow} accessibilityElementsHidden importantForAccessibility="no">→</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: theme.colors.surfaceRaised,
    borderWidth: 1,
    borderColor: theme.colors.hairline,
    borderRadius: theme.designRadius.sm,
  },
  text: { flex: 1, color: theme.colors.inkPrimary, fontSize: 14, fontWeight: theme.fonts.semibold },
  arrow: { color: theme.colors.inkSecondary, fontSize: 18 },
})

export default PrivateJournalButton
