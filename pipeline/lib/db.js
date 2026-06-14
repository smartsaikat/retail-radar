import { createClient } from '@supabase/supabase-js'
import ws from 'ws'

if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) {
  throw new Error('Missing required env vars: SUPABASE_URL, SUPABASE_SERVICE_KEY')
}

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY,
  { realtime: { transport: ws } }
)

export async function articleExists(url) {
  const { data, error } = await supabase
    .from('articles')
    .select('id')
    .eq('url', url)
    .maybeSingle()
  if (error) throw new Error(`articleExists: ${error.message}`)
  return !!data
}

export async function insertArticle(article) {
  const { data, error } = await supabase
    .from('articles')
    .insert(article)
    .select()
    .single()
  if (error) throw new Error(`insertArticle: ${error.message}`)
  return data
}

export async function upsertEntity(entity) {
  const { data, error } = await supabase
    .from('entities')
    .upsert(entity, { onConflict: 'slug' })
    .select()
    .single()
  if (error) throw new Error(`upsertEntity: ${error.message}`)
  return data
}

export async function insertArticleEntity(articleId, entityId, role) {
  const { error } = await supabase
    .from('article_entities')
    .upsert({ article_id: articleId, entity_id: entityId, role }, { onConflict: 'article_id,entity_id,role', ignoreDuplicates: true })
  if (error) throw new Error(`insertArticleEntity: ${error.message}`)
}

export async function upsertMarketMap(category, competitiveSnapshot, trendTimeline) {
  const { data, error } = await supabase
    .from('market_maps')
    .upsert(
      { category, competitive_snapshot: competitiveSnapshot, trend_timeline: trendTimeline, generated_at: new Date().toISOString() },
      { onConflict: 'category' }
    )
    .select()
    .single()
  if (error) throw new Error(`upsertMarketMap: ${error.message}`)
  return data
}

export async function getRecentArticlesByCategory(category, days = 90) {
  const since = new Date(Date.now() - days * 86_400_000).toISOString()
  const { data, error } = await supabase
    .from('articles')
    .select('*')
    .eq('signal_category', category)
    .gte('published_at', since)
    .order('published_at', { ascending: false })
  if (error) throw new Error(`getRecentArticlesByCategory: ${error.message}`)
  return data ?? []
}

export async function getExistingTimeline(category) {
  const { data, error } = await supabase
    .from('market_maps')
    .select('trend_timeline')
    .eq('category', category)
    .maybeSingle()
  if (error) throw new Error(`getExistingTimeline: ${error.message}`)
  return data?.trend_timeline ?? []
}
