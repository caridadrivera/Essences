import { fetchJournalEntries } from '../services/journalService'
import { supabase } from '../lib/supabase'

jest.mock('../lib/supabase', () => ({ supabase: { from: jest.fn() } }))

describe('fetchJournalEntries', () => {
  let query

  beforeEach(() => {
    query = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      range: jest.fn()
    }
    supabase.from.mockReturnValue(query)
  })

  afterEach(() => jest.clearAllMocks())

  it('fetches all pages of the current user’s entries', async () => {
    const firstPage = Array.from({ length: 100 }, (_, id) => ({ id }))
    query.range
      .mockResolvedValueOnce({ data: firstPage, error: null })
      .mockResolvedValueOnce({ data: [{ id: 100 }], error: null })

    const result = await fetchJournalEntries('user1')

    expect(supabase.from).toHaveBeenCalledWith('journal_entries')
    expect(query.eq).toHaveBeenCalledWith('userId', 'user1')
    expect(query.range).toHaveBeenNthCalledWith(1, 0, 99)
    expect(query.range).toHaveBeenNthCalledWith(2, 100, 199)
    expect(result).toEqual({ success: true, data: [...firstPage, { id: 100 }] })
  })

  it('reports an error instead of returning an incomplete journal', async () => {
    query.range
      .mockResolvedValueOnce({ data: Array.from({ length: 100 }, (_, id) => ({ id })), error: null })
      .mockResolvedValueOnce({ data: null, error: { message: 'Fetch failed' } })

    expect(await fetchJournalEntries('user1')).toEqual({ success: false, msg: 'Fetch failed' })
  })
})
