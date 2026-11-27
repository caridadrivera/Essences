import React from 'react'
import renderer, { act } from 'react-test-renderer'
import { Text } from 'react-native'
import JournalToday from '../app/(main)/features/screens/journal-today'
import { createOrUpdateJournalEntry, fetchJournalEntries } from '../services/journalService'

jest.mock('expo-router', () => {
  const React = require('react')
  return {
    useRouter: () => ({ replace: jest.fn() }),
    useFocusEffect: callback => React.useEffect(callback, [callback])
  }
})
jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'user1' } })
}))
jest.mock('../services/journalService', () => ({
  fetchJournalEntries: jest.fn(),
  createOrUpdateJournalEntry: jest.fn()
}))
jest.mock('../components/ScreenWrapper', () => 'ScreenWrapper')
jest.mock('../components/BackButton', () => 'BackButton')
jest.mock('react-native-render-html', () => 'RenderHTML')

afterEach(() => jest.resetAllMocks())

it('opens all entries for the selected local date and switches between dates', async () => {
  const firstDay = new Date(2026, 0, 2, 12).toISOString()
  const sameDay = new Date(2026, 0, 2, 9).toISOString()
  const earlierDay = new Date(2026, 0, 1, 12).toISOString()
  fetchJournalEntries.mockResolvedValue({
    success: true,
    data: [
      { id: '1', body: 'A private reflection\non two lines', feeling: 'calm', created_at: firstDay },
      { id: '2', body: '<div>A <b>formatted</b> reflection</div>', created_at: sameDay },
      { id: '3', body: 'Earlier entry', created_at: earlierDay }
    ]
  })
  let tree
  await act(async () => { tree = renderer.create(<JournalToday />) })

  expect(fetchJournalEntries).toHaveBeenCalledWith('user1')
  const currentDate = `${new Date(firstDay).toLocaleDateString()}, 2 entries`
  const previousDate = `${new Date(earlierDay).toLocaleDateString()}, 1 entry`
  expect(tree.root.findByProps({ accessibilityLabel: currentDate }).props.accessibilityState.expanded).toBe(false)
  expect(tree.root.findAllByType('RenderHTML')).toHaveLength(0)
  expect(tree.root.findAllByType(Text).some(text => text.props.children === 'Earlier entry')).toBe(false)

  act(() => tree.root.findByProps({ accessibilityLabel: currentDate }).props.onPress())
  expect(tree.root.findByProps({ accessibilityLabel: currentDate }).props.accessibilityState.expanded).toBe(true)
  expect(tree.root.findAllByType(Text).some(text => text.props.children === 'A private reflection\non two lines')).toBe(true)
  expect(tree.root.findByType('RenderHTML').props.source.html).toBe('<div>A <b>formatted</b> reflection</div>')

  act(() => tree.root.findByProps({ accessibilityLabel: previousDate }).props.onPress())
  expect(tree.root.findAllByType(Text).some(text => text.props.children === 'Earlier entry')).toBe(true)
  expect(tree.root.findAllByType('RenderHTML')).toHaveLength(0)
  act(() => tree.root.findByProps({ accessibilityLabel: previousDate }).props.onPress())
  expect(tree.root.findAllByType(Text).some(text => text.props.children === 'Earlier entry')).toBe(false)
})

it('shows a retryable error instead of claiming the journal is empty', async () => {
  fetchJournalEntries
    .mockResolvedValueOnce({ success: false, msg: 'Fetch failed' })
    .mockResolvedValueOnce({ success: true, data: [{ id: '1', body: 'Saved', created_at: '2026-01-01T12:00:00Z' }] })
  let tree
  await act(async () => { tree = renderer.create(<JournalToday />) })

  expect(tree.root.findAllByType(Text).some(text => text.props.children === 'Fetch failed')).toBe(true)
  expect(tree.root.findAllByType(Text).some(text => text.props.children === 'Your private journal is ready for your first reflection.')).toBe(false)
  await act(async () => { tree.root.findByProps({ accessibilityLabel: 'Retry loading journal' }).props.onPress() })
  act(() => tree.root.findByProps({ accessibilityLabel: `${new Date('2026-01-01T12:00:00Z').toLocaleDateString()}, 1 entry` }).props.onPress())
  expect(tree.root.findAllByType(Text).some(text => text.props.children === 'Saved')).toBe(true)
})

it('saves an entry privately and shows it under its date', async () => {
  const entry = { id: 'new', body: 'A new reflection', created_at: new Date(2026, 0, 3, 12).toISOString() }
  fetchJournalEntries
    .mockResolvedValueOnce({ success: true, data: [] })
    .mockResolvedValueOnce({ success: true, data: [entry] })
  createOrUpdateJournalEntry.mockResolvedValue({ success: true, data: entry })
  let tree
  await act(async () => { tree = renderer.create(<JournalToday />) })
  act(() => tree.root.findByProps({ accessibilityLabel: 'Write a journal entry' }).props.onPress())
  act(() => tree.root.findByProps({ accessibilityLabel: 'Journal entry' }).props.onChangeText(entry.body))
  await act(async () => { await tree.root.findByProps({ accessibilityLabel: 'Save journal entry' }).props.onPress() })

  expect(createOrUpdateJournalEntry).toHaveBeenCalledWith({ userId: 'user1', body: entry.body })
  expect(tree.root.findByProps({ accessibilityLabel: `${new Date(entry.created_at).toLocaleDateString()}, 1 entry` }).props.accessibilityState.expanded).toBe(true)
  expect(tree.root.findAllByType(Text).some(text => text.props.children === entry.body)).toBe(true)
})

it('rejects empty entries and preserves the draft when saving fails', async () => {
  fetchJournalEntries.mockResolvedValue({ success: true, data: [] })
  createOrUpdateJournalEntry.mockResolvedValue({ success: false, msg: 'Save failed' })
  let tree
  await act(async () => { tree = renderer.create(<JournalToday />) })
  act(() => tree.root.findByProps({ accessibilityLabel: 'Write a journal entry' }).props.onPress())
  act(() => tree.root.findByProps({ accessibilityLabel: 'Journal entry' }).props.onChangeText('   '))
  await act(async () => { await tree.root.findByProps({ accessibilityLabel: 'Save journal entry' }).props.onPress() })
  expect(createOrUpdateJournalEntry).not.toHaveBeenCalled()
  expect(tree.root.findAllByType(Text).some(text => text.props.children === 'Write a reflection before saving.')).toBe(true)

  act(() => tree.root.findByProps({ accessibilityLabel: 'Journal entry' }).props.onChangeText('Keep this draft'))
  await act(async () => { await tree.root.findByProps({ accessibilityLabel: 'Save journal entry' }).props.onPress() })
  expect(tree.root.findByProps({ accessibilityLabel: 'Journal entry' }).props.value).toBe('Keep this draft')
  expect(tree.root.findAllByType(Text).some(text => text.props.children === 'Save failed')).toBe(true)
})

it('prevents duplicate submissions while a save is pending', async () => {
  fetchJournalEntries.mockResolvedValue({ success: true, data: [] })
  let finishSave
  createOrUpdateJournalEntry.mockReturnValue(new Promise(resolve => { finishSave = resolve }))
  let tree
  await act(async () => { tree = renderer.create(<JournalToday />) })
  act(() => tree.root.findByProps({ accessibilityLabel: 'Write a journal entry' }).props.onPress())
  act(() => tree.root.findByProps({ accessibilityLabel: 'Journal entry' }).props.onChangeText('A reflection'))
  let pending
  act(() => {
    const save = tree.root.findByProps({ accessibilityLabel: 'Save journal entry' }).props.onPress
    pending = save()
    save()
  })
  expect(createOrUpdateJournalEntry).toHaveBeenCalledTimes(1)
  expect(tree.root.findByProps({ accessibilityLabel: 'Save journal entry' }).props.disabled).toBe(true)
  await act(async () => { finishSave({ success: false, msg: 'Save failed' }); await pending })
})
