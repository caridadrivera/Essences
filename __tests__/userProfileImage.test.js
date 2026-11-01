import { getUserImage } from '../services/userProfileImage'

jest.mock('../lib/supabase', () => ({ supabase: {} }))

describe('profile image placeholders', () => {
  const profilePlaceholder = require('../assets/images/profile-placeholder.svg')
  const coverPlaceholder = require('../assets/images/cover-placeholder.svg')

  it.each([undefined, null, ''])('uses the profile placeholder for %p', (imagePath) => {
    expect(getUserImage(imagePath)).toEqual(profilePlaceholder)
  })

  it.each([undefined, null, ''])('uses the cover placeholder for %p', (imagePath) => {
    expect(getUserImage(imagePath, coverPlaceholder)).toEqual(coverPlaceholder)
  })

  it.each([undefined, coverPlaceholder])('preserves uploaded image URLs with fallback %p', (fallback) => {
    expect(getUserImage('profiles/uploaded.png', fallback)).toEqual({
      uri: 'https://fxogjvujmqcpjdhyiawl.supabase.co/storage/v1/object/public/uploads/profiles/uploaded.png',
    })
  })
})
