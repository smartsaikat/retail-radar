import { createClient } from '@supabase/supabase-js'
import type { Article, Entity, MarketMap, TrendPoint } from './types'

let _client: ReturnType<typeof createClient> | null = null

function db() {
  if (!_client) {
    _client = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )
  }
  return _client
}

export async function getTodayArticles(category?: string): Promise<Article[]> {
  const today = new Date().toISOString().split('T')[0]
  let q = db()
    .from('articles')
    .select('*')
    .gte('created_at', today)
    .order('created_at', { ascending: false })
  if (category) q = q.eq('signal_category', category)
  const { data, error } = await q
  if (error) throw error
  return (data ?? []) as Article[]
}

export async function getTodayMovers(): Promise<{ entity: Entity; count: number }[]> {
  const today = new Date().toISOString().split('T')[0]
  const { data: articleRows } = await db()
    .from('articles')
    .select('id')
    .gte('created_at', today)
  if (!(articleRows as unknown[])?.length) return []

  const ids = (articleRows as { id: string }[]).map(r => r.id)
  const { data, error } = await db()
    .from('article_entities')
    .select('entity_id, entities(*)')
    .in('article_id', ids)
  if (error) throw error

  const counts = new Map<string, { entity: Entity; count: number }>()
  for (const row of (data ?? []) as unknown as { entities: unknown }[]) {
    const e = row.entities as unknown as Entity
    if (!e?.id) continue
    if (!counts.has(e.id)) counts.set(e.id, { entity: e, count: 0 })
    counts.get(e.id)!.count++
  }
  return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, 10)
}

export async function getArticlesFeed(opts: {
  category?: string
  search?: string
  page?: number
  pageSize?: number
}): Promise<Article[]> {
  const { category, search, page = 1, pageSize = 20 } = opts
  let q = db()
    .from('articles')
    .select('*')
    .order('published_at', { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1)
  if (category) q = q.eq('signal_category', category)
  if (search) q = q.or(`title.ilike.%${search}%,summary.ilike.%${search}%`)
  const { data, error } = await q
  if (error) throw error
  return (data ?? []) as Article[]
}

export async function getMarketMap(category: string): Promise<MarketMap | null> {
  const { data, error } = await db()
    .from('market_maps')
    .select('*')
    .eq('category', category)
    .maybeSingle()
  if (error || !data) return null
  return data as unknown as MarketMap
}

export async function getEntity(slug: string): Promise<Entity | null> {
  const { data, error } = await db()
    .from('entities')
    .select('*')
    .eq('slug', slug)
    .maybeSingle()
  if (error || !data) return null
  return data as unknown as Entity
}

export async function getEntityArticles(entityId: string, days = 30): Promise<Article[]> {
  const since = new Date(Date.now() - days * 86_400_000).toISOString()
  const { data: junctionRows, error: jErr } = await db()
    .from('article_entities')
    .select('article_id')
    .eq('entity_id', entityId)
  if (jErr) throw jErr
  if (!(junctionRows as unknown[])?.length) return []

  const ids = (junctionRows as { article_id: string }[]).map(r => r.article_id)
  const { data, error } = await db()
    .from('articles')
    .select('*')
    .in('id', ids)
    .gte('published_at', since)
    .order('published_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as Article[]
}

export async function getEntityTrend(entityId: string): Promise<TrendPoint[]> {
  const { data, error } = await db()
    .from('article_entities')
    .select('articles(sentiment, published_at)')
    .eq('entity_id', entityId)
  if (error) throw error

  const monthly = new Map<string, { total: number; count: number }>()
  for (const row of (data ?? []) as unknown as { articles: unknown }[]) {
    const a = row.articles as unknown as Article
    if (!a?.published_at) continue
    const month = a.published_at.slice(0, 7)
    if (!monthly.has(month)) monthly.set(month, { total: 0, count: 0 })
    monthly.get(month)!.total += a.sentiment ?? 0
    monthly.get(month)!.count++
  }
  return [...monthly.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, { total, count }]) => ({
      date: month,
      sentiment: total / count,
      volume: count,
      top_themes: []
    }))
}

export async function getRelatedEntities(entityId: string): Promise<Entity[]> {
  const { data: articleRows } = await db()
    .from('article_entities')
    .select('article_id')
    .eq('entity_id', entityId)
  if (!(articleRows as unknown[])?.length) return []

  const ids = (articleRows as { article_id: string }[]).map(r => r.article_id)
  const { data } = await db()
    .from('article_entities')
    .select('entities(*)')
    .in('article_id', ids)
    .neq('entity_id', entityId)
    .limit(40)

  const seen = new Set<string>()
  const entities: Entity[] = []
  for (const row of (data ?? []) as unknown as { entities: unknown }[]) {
    const e = row.entities as unknown as Entity
    if (e?.id && !seen.has(e.id)) {
      seen.add(e.id)
      entities.push(e)
    }
  }
  return entities.slice(0, 8)
}
