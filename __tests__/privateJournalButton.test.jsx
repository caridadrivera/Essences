import React from 'react'
import renderer, { act } from 'react-test-renderer'
import Home from '../app/(main)/features/screens/home'
import UserProfile from '../app/(main)/features/screens/user-profile'

const mockPush = jest.fn()
const mockUser = { id: 'user1' }

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useLocalSearchParams: () => ({}),
  router: { push: mockPush }
}))
jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser })
}))
jest.mock('../context/NotificationContext', () => ({
  useNotification: () => ({ notificationCount: 0 })
}))
jest.mock('../components/ScreenWrapper', () => 'ScreenWrapper')
jest.mock('../components/Avatar', () => 'Avatar')
jest.mock('../components/HeaderOverflowMenu', () => 'HeaderOverflowMenu')
jest.mock('../components/BackButton', () => 'BackButton')
jest.mock('../components/postCard', () => 'PostCard')
jest.mock('../components/Loading', () => 'Loading')
jest.mock('../components/RichTextEditor', () => 'RichTextEditor')
jest.mock('../components/TopicTabs', () => 'TopicTabs')
jest.mock('../assets/images/cover-placeholder.svg', () => 'cover')
jest.mock('react-native-keyboard-aware-scroll-view', () => ({ KeyboardAwareScrollView: 'KeyboardAwareScrollView' }))
jest.mock('../assets/icons', () => 'Icon')
jest.mock('expo-image', () => ({ Image: 'Image' }))
jest.mock('../services/userProfileImage', () => ({ getUserImage: jest.fn() }))
jest.mock('../services/promptChatService', () => ({ getAIReply: jest.fn() }))
jest.mock('../services/journalService', () => ({ createOrUpdateJournalEntry: jest.fn() }))
jest.mock('../services/moderationService', () => ({ canPostContent: jest.fn() }))
jest.mock('../services/postService', () => ({
  fetchGlobalTopics: jest.fn(),
  matchHiveToMood: jest.fn(),
  matchHiveByTitle: jest.fn()
}))
jest.mock('../services/sentimentService', () => ({ detectMood: jest.fn() }))
jest.mock('../services/userService', () => ({ getUserData: jest.fn() }))
jest.mock('../lib/supabase', () => ({
  supabase: {
    from: () => ({ select: () => ({ or: jest.fn().mockResolvedValue({ data: [], error: null }) }) }),
    channel: () => ({ on() { return this }, subscribe() { return this } }),
    removeChannel: jest.fn()
  }
}))

it('opens the private journal from the user profile without saving an entry', async () => {
  let tree
  await act(async () => {
    tree = renderer.create(<UserProfile />)
  })

  const button = tree.root.findByProps({ accessibilityLabel: 'Open private journal' })
  expect(button.props.accessibilityRole).toBe('button')
  act(() => button.props.onPress())

  expect(mockPush).toHaveBeenCalledWith('/features/screens/journal-today')
  expect(require('../services/journalService').createOrUpdateJournalEntry).not.toHaveBeenCalled()
})

it('does not show the journal button on Home', async () => {
  let tree
  await act(async () => { tree = renderer.create(<Home />) })
  expect(tree.root.findAllByProps({ accessibilityLabel: 'Open private journal' })).toHaveLength(0)
})
