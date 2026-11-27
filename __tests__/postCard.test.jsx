import React from 'react'
import renderer, { act } from 'react-test-renderer'
import { Alert, Text, TouchableOpacity } from 'react-native'
import PostCard from '../components/postCard'
import { supabase } from '../lib/supabase'

jest.mock('../lib/supabase', () => ({
  supabase: { from: jest.fn() }
}))
jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'user1' } })
}))
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() })
}))
jest.mock('../components/Avatar', () => 'Avatar')
jest.mock('../components/CommentsSheet', () => 'CommentsSheet')
jest.mock('../assets/icons', () => 'Icon')
jest.mock('react-native-render-html', () => 'RenderHTML')
jest.mock('react-native', () => {
  const React = require('react')
  const actual = jest.requireActual('react-native')
  const mocked = Object.create(actual)
  Object.defineProperty(mocked, 'TouchableOpacity', {
    value: React.forwardRef((props, ref) => React.createElement('TouchableOpacity', props))
  })
  return mocked
})

const post = { id: 'post1', userId: 'user1', body: 'Hello', users: { id: 'user1' } }
const stopPropagation = () => {}

describe('PostCard deletion', () => {
  let match
  let alert

  beforeEach(() => {
    match = jest.fn().mockResolvedValue({ error: null })
    supabase.from.mockImplementation(table => {
      if (table === 'posts') return { delete: () => ({ match }) }
      return {
        select: () => ({
          eq: () => Promise.resolve(table === 'comments' ? { count: 0 } : { data: [] })
        })
      }
    })
    alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
  })

  afterEach(() => {
    jest.clearAllMocks()
    alert.mockRestore()
  })

  const deleteFromCard = async (item, onDeleted) => {
    let tree
    await act(async () => {
      tree = renderer.create(<PostCard item={item} onDeleted={onDeleted} />)
    })
    const menuButton = tree.root.findAllByType(TouchableOpacity)
      .find(button => button.findAllByType(Text).some(text => text.props.children === '⋯'))
    act(() => menuButton.props.onPress())
    const deleteText = tree.root.findAllByType(Text).find(text => text.props.children === 'Delete')
    await act(async () => {
      deleteText.parent.props.onPress({ stopPropagation })
      await Promise.resolve()
    })
    return tree
  }

  it('notifies the parent and reports successful deletion', async () => {
    const onDeleted = jest.fn()
    await deleteFromCard(post, onDeleted)
    expect(match).toHaveBeenCalledWith({ id: 'post1', userId: 'user1' })
    expect(onDeleted).toHaveBeenCalledWith('post1')
    expect(alert).toHaveBeenCalledWith('Deleted', 'Post deleted')
    expect(alert).not.toHaveBeenCalledWith('Error', expect.anything())
  })

  it('deletes without a callback when the author relation is absent', async () => {
    await deleteFromCard({ ...post, users: undefined })
    expect(alert).toHaveBeenCalledWith('Deleted', 'Post deleted')
    expect(alert).not.toHaveBeenCalledWith('Error', expect.anything())
  })

  it('reports database errors without removing the post from the parent', async () => {
    match.mockResolvedValue({ error: { message: 'Delete failed' } })
    const onDeleted = jest.fn()
    await deleteFromCard(post, onDeleted)
    expect(onDeleted).not.toHaveBeenCalled()
    expect(alert).toHaveBeenCalledWith('Error', 'Delete failed')
    expect(alert).not.toHaveBeenCalledWith('Deleted', expect.anything())
  })
})
