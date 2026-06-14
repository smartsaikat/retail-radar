import 'dotenv/config'
import { readFileSync, appendFileSync, mkdirSync } from 'fs'
import { fetchArticlesByCategory } from './lib/fetcher.js'
import { analyzeArticlesBatch } from './lib/analyzer.js'
import { buildCompetitiveSnapshot, buildTrendPoint } from './lib/mapper.js'
import {
  articleExists,
  insertArticle,
  upsertEntity,
  insertArticleEntity,
  upsertMarketMap,
  getRecentArticlesByCategory,
  getExistingTimeline
} from './lib/db.js'

mkdirSync('./logs', { recursive: true })
const config = JSON.parse(readFileSync(new URL('./config.json', import.meta.url)))

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`
  console.log(line)
  appendFileSync('./logs/daily.log', line + '\n')
}

function toSlug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

function titleWords(title) {
  return new Set(
    title.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(w => w.length > 3)
  )
}

function isSameStory(a, b) {
  const wa = titleWords(a), wb = titleWords(b)
  const shared = [...wa].filter(w => wb.has(w)).length
  const union = new Set([...wa, ...wb]).size
  return union > 0 && shared / union >= 0.6
}

async function run() {
  log('=== RetailRadar daily run started ===')

  // Stage 1: Fetch
  log('Stage 1: Fetching articles...')
  const allRaw = []
  for (const [category, queries] of Object.entries(config.categories)) {
    const articles = await fetchArticlesByCategory(category, queries)
    allRaw.push(...articles)
    log(`  ${category}: ${articles.length} fetched`)
  }
  log(`  Total fetched: ${allRaw.length}`)

  // Stage 2: Deduplicate (URL within-batch + Supabase + title similarity)
  log('Stage 2: Deduplicating...')
  const seenUrls = new Set()
  const uniqueUrls = []
  for (const article of allRaw) {
    if (seenUrls.has(article.url)) continue
    seenUrls.add(article.url)
    if (!(await articleExists(article.url))) {
      uniqueUrls.push(article)
    }
  }

  // Title similarity dedup — same story from multiple sources, keep first
  const newArticles = []
  for (const article of uniqueUrls) {
    if (!newArticles.some(a => isSameStory(a.title, article.title))) {
      newArticles.push(article)
    }
  }
  log(`  New: ${newArticles.length}, Duplicates removed: ${allRaw.length - newArticles.length} (URL: ${allRaw.length - uniqueUrls.length}, title: ${uniqueUrls.length - newArticles.length})`)

  // Stage 3: Analyze
  log('Stage 3: Analyzing with Groq...')
  const analyzed = await analyzeArticlesBatch(newArticles)
  log(`  Analyzed: ${analyzed.length}`)

  // Stage 4: Persist
  log('Stage 4: Persisting to Supabase...')
  const categoryNewCounts = {}
  const todayArticlesByCategory = {}

  for (const { article, analysis } of analyzed) {
    try {
      const saved = await insertArticle({
        title: article.title,
        url: article.url,
        source: article.source,
        published_at: article.published_at,
        summary: analysis.summary,
        sentiment: analysis.sentiment,
        signal_category: analysis.signal_category
      })

      const cat = saved.signal_category
      categoryNewCounts[cat] = (categoryNewCounts[cat] ?? 0) + 1
      if (!todayArticlesByCategory[cat]) todayArticlesByCategory[cat] = []
      todayArticlesByCategory[cat].push(saved)

      for (const entity of analysis.entities) {
        const slug = toSlug(entity.name)
        if (!slug) continue
        const savedEntity = await upsertEntity({ name: entity.name, slug, type: entity.type })
        await insertArticleEntity(saved.id, savedEntity.id, entity.role)
      }
    } catch (err) {
      log(`  ERROR persisting "${article.title}": ${err.message}`)
    }
  }

  const totalPersisted = Object.values(categoryNewCounts).reduce((s, n) => s + n, 0)
  log(`  Persisted: ${totalPersisted} articles`)

  // Stage 5: Map update
  log('Stage 5: Updating market maps...')
  for (const [category, count] of Object.entries(categoryNewCounts)) {
    if (count < 3) continue
    try {
      const [recentArticles, existingTimeline] = await Promise.all([
        getRecentArticlesByCategory(category, 90),
        getExistingTimeline(category)
      ])
      const todayArticles = todayArticlesByCategory[category] ?? []
      const [snapshot, trendPoint] = await Promise.all([
        buildCompetitiveSnapshot(category, recentArticles),
        buildTrendPoint(category, todayArticles)
      ])
      const updatedTimeline = [...existingTimeline, trendPoint]
      await upsertMarketMap(category, snapshot, updatedTimeline)
      log(`  Updated map: ${category}`)
    } catch (err) {
      log(`  ERROR updating map for ${category}: ${err.message}`)
    }
  }

  log('=== RetailRadar daily run complete ===')
}

run().catch(err => {
  log(`FATAL: ${err.message}`)
  process.exit(1)
})
