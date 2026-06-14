import { describe, it, expect } from 'vitest'
import { parseCompetitiveSnapshot, parseTrendPoint } from '../lib/mapper.js'

describe('parseCompetitiveSnapshot', () => {
  it('normalizes a well-formed snapshot', () => {
    const raw = {
      players: [
        { name: 'Amazon', position: 'Market leader in US ecommerce', recent_moves: ['Launched same-day delivery', 'Acquired Whole Foods'] }
      ],
      key_themes: ['same-day delivery', 'AI personalisation'],
      market_dynamics: 'Ecommerce growth is slowing but remains above pre-pandemic levels.'
    }
    const result = parseCompetitiveSnapshot(raw)
    expect(result.players).toHaveLength(1)
    expect(result.players[0].name).toBe('Amazon')
    expect(result.players[0].recent_moves).toHaveLength(2)
    expect(result.key_themes).toEqual(['same-day delivery', 'AI personalisation'])
    expect(result.market_dynamics).toBe('Ecommerce growth is slowing but remains above pre-pandemic levels.')
  })

  it('returns empty arrays when fields are missing', () => {
    const result = parseCompetitiveSnapshot({})
    expect(result.players).toEqual([])
    expect(result.key_themes).toEqual([])
    expect(result.market_dynamics).toBe('')
  })

  it('coerces recent_moves to strings', () => {
    const raw = { players: [{ name: 'X', position: 'p', recent_moves: [1, true] }], key_themes: [], market_dynamics: '' }
    const result = parseCompetitiveSnapshot(raw)
    expect(result.players[0].recent_moves).toEqual(['1', 'true'])
  })

  it('handles player with missing name gracefully', () => {
    const raw = { players: [{ position: 'p', recent_moves: [] }], key_themes: [], market_dynamics: '' }
    const result = parseCompetitiveSnapshot(raw)
    expect(result.players[0].name).toBe('')
  })

  it('handles non-array players gracefully', () => {
    const result = parseCompetitiveSnapshot({ players: null, key_themes: [], market_dynamics: '' })
    expect(result.players).toEqual([])
  })
})

describe('parseTrendPoint', () => {
  it('parses a well-formed trend point', () => {
    const raw = { date: '2025-06-10', sentiment: 0.3, volume: 12, top_themes: ['inflation', 'DTC growth'] }
    const result = parseTrendPoint(raw, '2025-06-10')
    expect(result.date).toBe('2025-06-10')
    expect(result.sentiment).toBe(0.3)
    expect(result.volume).toBe(12)
    expect(result.top_themes).toEqual(['inflation', 'DTC growth'])
  })

  it('clamps sentiment above 1 to 1', () => {
    const result = parseTrendPoint({ date: '2025-06-10', sentiment: 3, volume: 5, top_themes: [] }, '2025-06-10')
    expect(result.sentiment).toBe(1)
  })

  it('clamps sentiment below -1 to -1', () => {
    const result = parseTrendPoint({ date: '2025-06-10', sentiment: -5, volume: 5, top_themes: [] }, '2025-06-10')
    expect(result.sentiment).toBe(-1)
  })

  it('uses fallbackDate when date is missing', () => {
    const result = parseTrendPoint({ sentiment: 0, volume: 0, top_themes: [] }, '2025-01-01')
    expect(result.date).toBe('2025-01-01')
  })

  it('clamps negative volume to 0', () => {
    const result = parseTrendPoint({ date: '2025-06-10', sentiment: 0, volume: -5, top_themes: [] }, '2025-06-10')
    expect(result.volume).toBe(0)
  })

  it('coerces top_themes to strings', () => {
    const result = parseTrendPoint({ date: '2025-06-10', sentiment: 0, volume: 3, top_themes: [42, true] }, '2025-06-10')
    expect(result.top_themes).toEqual(['42', 'true'])
  })

  it('handles missing top_themes gracefully', () => {
    const result = parseTrendPoint({ date: '2025-06-10', sentiment: 0, volume: 0 }, '2025-06-10')
    expect(result.top_themes).toEqual([])
  })
})
