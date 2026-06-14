import { describe, it, expect } from 'vitest'
import { parseAnalysisResponse, buildArticlePrompt } from '../lib/analyzer.js'

describe('parseAnalysisResponse', () => {
  it('returns valid fields from a well-formed response', () => {
    const raw = {
      summary: 'Amazon reported record sales. Analysts expect continued growth.',
      sentiment: 0.8,
      signal_category: 'ecommerce',
      entities: [{ name: 'Amazon', type: 'company', role: 'subject' }]
    }
    const result = parseAnalysisResponse(raw, 'ecommerce')
    expect(result.summary).toBe('Amazon reported record sales. Analysts expect continued growth.')
    expect(result.sentiment).toBe(0.8)
    expect(result.signal_category).toBe('ecommerce')
    expect(result.entities).toHaveLength(1)
    expect(result.entities[0]).toEqual({ name: 'Amazon', type: 'company', role: 'subject' })
  })

  it('clamps sentiment to [-1, 1]', () => {
    const result = parseAnalysisResponse({ summary: 'x', sentiment: 5, signal_category: 'fmcg', entities: [] }, 'fmcg')
    expect(result.sentiment).toBe(1)
    const result2 = parseAnalysisResponse({ summary: 'x', sentiment: -5, signal_category: 'fmcg', entities: [] }, 'fmcg')
    expect(result2.sentiment).toBe(-1)
  })

  it('falls back to fallbackCategory when signal_category is invalid', () => {
    const result = parseAnalysisResponse({ summary: 'x', sentiment: 0, signal_category: 'invalid', entities: [] }, 'grocery')
    expect(result.signal_category).toBe('grocery')
  })

  it('defaults sentiment to 0 when missing', () => {
    const result = parseAnalysisResponse({ summary: 'x', signal_category: 'ma', entities: [] }, 'ma')
    expect(result.sentiment).toBe(0)
  })

  it('defaults entity type to company when invalid', () => {
    const raw = { summary: 'x', sentiment: 0, signal_category: 'fmcg', entities: [{ name: 'Walmart', type: 'unknown', role: 'subject' }] }
    const result = parseAnalysisResponse(raw, 'fmcg')
    expect(result.entities[0].type).toBe('company')
  })

  it('defaults entity role to mentioned when invalid', () => {
    const raw = { summary: 'x', sentiment: 0, signal_category: 'fmcg', entities: [{ name: 'Walmart', type: 'company', role: 'boss' }] }
    const result = parseAnalysisResponse(raw, 'fmcg')
    expect(result.entities[0].role).toBe('mentioned')
  })

  it('filters out entities with empty names', () => {
    const raw = { summary: 'x', sentiment: 0, signal_category: 'fmcg', entities: [{ name: '', type: 'company', role: 'subject' }] }
    const result = parseAnalysisResponse(raw, 'fmcg')
    expect(result.entities).toHaveLength(0)
  })

  it('handles missing entities array gracefully', () => {
    const result = parseAnalysisResponse({ summary: 'x', sentiment: 0, signal_category: 'fmcg' }, 'fmcg')
    expect(result.entities).toEqual([])
  })

  it('trims whitespace from entity names', () => {
    const raw = { summary: 'x', sentiment: 0, signal_category: 'fmcg', entities: [{ name: '  Target  ', type: 'retailer', role: 'subject' }] }
    const result = parseAnalysisResponse(raw, 'fmcg')
    expect(result.entities[0].name).toBe('Target')
  })
})

describe('buildArticlePrompt', () => {
  it('formats title and content into prompt', () => {
    const article = { title: 'Walmart expands', content: 'Walmart announced...' }
    const prompt = buildArticlePrompt(article)
    expect(prompt).toBe('Title: Walmart expands\n\nContent: Walmart announced...')
  })

  it('handles missing content gracefully', () => {
    const article = { title: 'Breaking news' }
    const prompt = buildArticlePrompt(article)
    expect(prompt).toBe('Title: Breaking news\n\nContent: ')
  })
})
