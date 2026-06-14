# RetailRadar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build RetailRadar — a public consumer/retail news and market intelligence platform with a Node.js daily pipeline (Exa + Groq + Supabase) and a Next.js frontend deployed on Vercel.

**Architecture:** Monorepo at `C:\Claude_Projects\retail-radar\` with `pipeline/` (Node.js ESM daily runner) and `app/` (Next.js 14 App Router). The pipeline fetches articles via Exa, analyzes them with Groq, persists to Supabase, and rebuilds market maps. The frontend reads exclusively from Supabase.

**Tech Stack:** Node.js 20 ESM, Exa JS SDK, Groq SDK, Supabase JS, Next.js 14 App Router, TypeScript, Tailwind CSS, Recharts, Vitest (pipeline tests), Vercel (frontend hosting)

---

## File Map

```
retail-radar/
  pipeline/
    package.json
    daily-run.js
    config.json
    run-daily.bat
    .env.example
    lib/
      db.js
      fetcher.js
      analyzer.js
      mapper.js
    logs/                  (created at runtime)
    tests/
      analyzer.test.js
      mapper.test.js

  app/
    package.json
    next.config.ts
    tailwind.config.ts
    tsconfig.json
    .env.local.example
    app/
      globals.css
      layout.tsx
      page.tsx
      feed/
        page.tsx
      market-map/
        [category]/
          page.tsx
      company/
        [slug]/
          page.tsx
    components/
      ArticleCard.tsx
      CategoryFilter.tsx
      SentimentBadge.tsx
      TrendChart.tsx
      CompetitiveSnapshot.tsx
      TodayMovers.tsx
    lib/
      types.ts
      supabase.ts

  .env.example
  package.json
  .gitignore
```

---

## Phase 1: Pipeline

---

### Task 1: Monorepo Scaffold

**Files:**
- Create: `retail-radar/package.json`
- Create: `retail-radar/.gitignore`
- Create: `retail-radar/.env.example`

- [ ] **Step 1: Create root package.json**

```json
{
  "name": "retail-radar",
  "private": true,
  "workspaces": ["pipeline", "app"]
}
```

Save to `C:\Claude_Projects\retail-radar\package.json`.

- [ ] **Step 2: Create .gitignore**

```
node_modules/
.env
.env.local
logs/
pipeline/logs/
.next/
```

Save to `C:\Claude_Projects\retail-radar\.gitignore`.

- [ ] **Step 3: Create .env.example**

```
# Exa — https://exa.ai
EXA_API_KEY=

# Groq — https://console.groq.com
GROQ_API_KEY=

# Supabase — https://supabase.com
SUPABASE_URL=
SUPABASE_SERVICE_KEY=
SUPABASE_ANON_KEY=
```

Save to `C:\Claude_Projects\retail-radar\.env.example`.

- [ ] **Step 4: Copy .env.example to .env and fill in real keys**

```bash
cp .env.example .env
# Edit .env with actual API keys
```

- [ ] **Step 5: Commit**

```bash
cd C:\Claude_Projects\retail-radar
git add package.json .gitignore .env.example
git commit -m "chore: monorepo scaffold"
```

---

### Task 2: Supabase Schema

**Files:**
- Create: `retail-radar/pipeline/schema.sql`

- [ ] **Step 1: Write schema SQL**

```sql
-- articles
create table articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  url text not null unique,
  source text,
  published_at timestamptz,
  summary text,
  sentiment float,
  signal_category text,
  created_at timestamptz default now()
);

-- entities
create table entities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  type text check (type in ('company','brand','person','retailer','category')),
  description text,
  founded_year int,
  hq_country text
);

-- article_entities (junction)
create table article_entities (
  article_id uuid references articles(id) on delete cascade,
  entity_id uuid references entities(id) on delete cascade,
  role text check (role in ('subject','mentioned','acquirer','target')),
  primary key (article_id, entity_id)
);

-- market_maps
create table market_maps (
  id uuid primary key default gen_random_uuid(),
  category text not null unique,
  generated_at timestamptz default now(),
  competitive_snapshot jsonb,
  trend_timeline jsonb default '[]'::jsonb
);

-- company_profiles
create table company_profiles (
  entity_id uuid primary key references entities(id) on delete cascade,
  market_position text,
  key_products jsonb,
  recent_moves jsonb,
  last_updated timestamptz default now()
);

-- indexes
create index on articles(signal_category);
create index on articles(created_at desc);
create index on articles(published_at desc);
create index on article_entities(entity_id);
create index on article_entities(article_id);
```

Save to `C:\Claude_Projects\retail-radar\pipeline\schema.sql`.

- [ ] **Step 2: Run schema in Supabase**

Open your Supabase project dashboard → SQL Editor → paste the contents of `pipeline/schema.sql` → Run.

Verify all 5 tables appear in the Table Editor: `articles`, `entities`, `article_entities`, `market_maps`, `company_profiles`.

- [ ] **Step 3: Commit**

```bash
git add pipeline/schema.sql
git commit -m "feat: supabase schema"
```

---

### Task 3: Pipeline Package Setup

**Files:**
- Create: `retail-radar/pipeline/package.json`
- Create: `retail-radar/pipeline/.env.example`

- [ ] **Step 1: Create pipeline/package.json**

```json
{
  "name": "retail-radar-pipeline",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "start": "node daily-run.js",
    "test": "vitest run"
  },
  "dependencies": {
    "@supabase/supabase-js": "^2.45.0",
    "dotenv": "^16.4.5",
    "exa-js": "^1.7.0",
    "groq-sdk": "^0.7.0"
  },
  "devDependencies": {
    "vitest": "^1.6.0"
  }
}
```

Save to `C:\Claude_Projects\retail-radar\pipeline\package.json`.

- [ ] **Step 2: Install pipeline dependencies**

```bash
cd C:\Claude_Projects\retail-radar\pipeline
npm install
```

Expected: `node_modules/` created, no errors.

- [ ] **Step 3: Commit**

```bash
cd C:\Claude_Projects\retail-radar
git add pipeline/package.json pipeline/package-lock.json
git commit -m "chore: pipeline package setup"
```

---

### Task 4: pipeline/lib/db.js

**Files:**
- Create: `retail-radar/pipeline/lib/db.js`

- [ ] **Step 1: Write db.js**

```javascript
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
)

export async function articleExists(url) {
  const { data } = await supabase
    .from('articles')
    .select('id')
    .eq('url', url)
    .maybeSingle()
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
    .upsert({ article_id: articleId, entity_id: entityId, role }, { onConflict: 'article_id,entity_id', ignoreDuplicates: true })
  if (error) throw new Error(`insertArticleEntity: ${error.message}`)
}

export async function upsertMarketMap(category, competitiveSnapshot, trendTimeline) {
  const { error } = await supabase
    .from('market_maps')
    .upsert(
      { category, competitive_snapshot: competitiveSnapshot, trend_timeline: trendTimeline, generated_at: new Date().toISOString() },
      { onConflict: 'category' }
    )
  if (error) throw new Error(`upsertMarketMap: ${error.message}`)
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
  const { data } = await supabase
    .from('market_maps')
    .select('trend_timeline')
    .eq('category', category)
    .maybeSingle()
  return data?.trend_timeline ?? []
}
```

Save to `C:\Claude_Projects\retail-radar\pipeline\lib\db.js`.

- [ ] **Step 2: Commit**

```bash
git add pipeline/lib/db.js
git commit -m "feat: pipeline db helpers"
```

---

### Task 5: pipeline/lib/fetcher.js

**Files:**
- Create: `retail-radar/pipeline/lib/fetcher.js`

- [ ] **Step 1: Write fetcher.js**

```javascript
import Exa from 'exa-js'

const exa = new Exa(process.env.EXA_API_KEY)

export async function fetchArticlesByCategory(category, queries) {
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().split('T')[0]
  const results = []

  for (const query of queries) {
    const q = typeof query === 'string' ? query : query.q
    const opts = {
      numResults: 10,
      text: true,
      startPublishedDate: yesterday
    }
    if (typeof query === 'object' && query.domains) {
      opts.includeDomains = query.domains
    }

    try {
      const res = await exa.searchAndContents(q, opts)
      for (const r of res.results) {
        results.push({
          title: r.title ?? '',
          url: r.url,
          source: new URL(r.url).hostname.replace('www.', ''),
          published_at: r.publishedDate ?? new Date().toISOString(),
          content: (r.text ?? '').slice(0, 2000),
          signal_category: category
        })
      }
    } catch (err) {
      console.error(`[fetcher] Exa error for "${q}": ${err.message}`)
    }
  }

  return results
}
```

Save to `C:\Claude_Projects\retail-radar\pipeline\lib\fetcher.js`.

- [ ] **Step 2: Commit**

```bash
git add pipeline/lib/fetcher.js
git commit -m "feat: pipeline exa fetcher"
```

---

### Task 6: pipeline/config.json

**Files:**
- Create: `retail-radar/pipeline/config.json`

- [ ] **Step 1: Write config.json**

```json
{
  "categories": {
    "ecommerce": [
      "Amazon retail news ecommerce",
      "Shopify DTC brand news",
      "online marketplace trends",
      { "q": "ecommerce funding acquisition", "domains": ["techcrunch.com", "retaildive.com"] },
      "direct to consumer brand launch"
    ],
    "brickmortar": [
      "Walmart Target Costco retail news",
      "brick and mortar store openings closures 2025",
      "retail real estate expansion",
      { "q": "department store news", "domains": ["retaildive.com", "wsj.com"] },
      "physical retail foot traffic"
    ],
    "fmcg": [
      "CPG consumer packaged goods news",
      "Procter Gamble Unilever Nestle update",
      "FMCG brand launch innovation",
      { "q": "consumer goods earnings revenue", "domains": ["foodnavigator.com", "consumergoods.com"] },
      "private label grocery brand"
    ],
    "fashion": [
      "fashion retail brand news",
      "luxury fashion acquisition funding",
      "fast fashion Zara H&M Shein news",
      { "q": "apparel footwear brand earnings", "domains": ["businessoffashion.com", "retaildive.com"] },
      "streetwear brand launch collab"
    ],
    "grocery": [
      "grocery retail supermarket news",
      "food delivery grocery ecommerce",
      "Kroger Albertsons Aldi Lidl news",
      { "q": "grocery private label inflation", "domains": ["supermarketnews.com", "progressivegrocer.com"] },
      "meal kit subscription grocery trend"
    ],
    "electronics": [
      "consumer electronics retail news",
      "Best Buy electronics market trend",
      "smart home devices launch",
      { "q": "consumer tech gadget sales", "domains": ["theverge.com", "cnet.com"] },
      "Apple Samsung electronics earnings retail"
    ],
    "ma": [
      "retail brand acquisition merger 2025",
      "consumer goods company buyout",
      "private equity retail deal",
      { "q": "retail M&A deal announcement", "domains": ["retaildive.com", "wsj.com", "reuters.com"] },
      "brand acquisition DTC ecommerce deal"
    ],
    "financial": [
      "retail company earnings revenue 2025",
      "consumer brand IPO funding round",
      "retail stock earnings report",
      { "q": "retail financial results quarterly", "domains": ["wsj.com", "cnbc.com", "bloomberg.com"] },
      "consumer goods company valuation funding"
    ],
    "consumer_trends": [
      "consumer spending behavior trend 2025",
      "Gen Z millennial shopping habits",
      "sustainability conscious consumer",
      { "q": "retail consumer trend report", "domains": ["mckinsey.com", "hbr.org", "forrester.com"] },
      "social commerce TikTok shop trend"
    ],
    "supply_chain": [
      "retail supply chain disruption news",
      "logistics last mile delivery innovation",
      "inventory management retail",
      { "q": "supply chain tariff sourcing news", "domains": ["supplychaindive.com", "wsj.com"] },
      "nearshoring reshoring manufacturing retail"
    ],
    "regulatory": [
      "retail regulation FTC news 2025",
      "consumer protection law ecommerce",
      "tariff import retail impact",
      { "q": "retail regulatory compliance news", "domains": ["wsj.com", "reuters.com", "politico.com"] },
      "packaging sustainability regulation retail"
    ],
    "reports": [
      "Circana NielsenIQ retail market report",
      "McKinsey retail consumer report 2025",
      "Euromonitor retail industry analysis",
      { "q": "retail market research report", "domains": ["mckinsey.com", "deloitte.com", "pwc.com"] },
      "emarketer retail ecommerce forecast"
    ]
  }
}
```

Save to `C:\Claude_Projects\retail-radar\pipeline\config.json`.

- [ ] **Step 2: Commit**

```bash
git add pipeline/config.json
git commit -m "feat: pipeline search config"
```

---

### Task 7: pipeline/lib/analyzer.js + Tests

**Files:**
- Create: `retail-radar/pipeline/lib/analyzer.js`
- Create: `retail-radar/pipeline/tests/analyzer.test.js`

- [ ] **Step 1: Write analyzer.js**

```javascript
import Groq from 'groq-sdk'

const VALID_CATEGORIES = new Set([
  'ecommerce','brickmortar','fmcg','fashion','grocery',
  'electronics','ma','financial','consumer_trends','supply_chain','regulatory','reports'
])

const VALID_ENTITY_TYPES = new Set(['company','brand','person','retailer','category'])
const VALID_ROLES = new Set(['subject','mentioned','acquirer','target'])

const SYSTEM_PROMPT = `You are a retail and consumer industry analyst. Analyze the given article and return a JSON object with exactly these fields:
- summary: string (2 sentences max, factual)
- sentiment: number (-1.0 to 1.0, negative=bad news, positive=good news, 0=neutral)
- entities: array of { name: string, type: "company"|"brand"|"person"|"retailer"|"category", role: "subject"|"mentioned"|"acquirer"|"target" }
- signal_category: string (one of: ecommerce, brickmortar, fmcg, fashion, grocery, electronics, ma, financial, consumer_trends, supply_chain, regulatory, reports)

Return ONLY valid JSON. No markdown, no explanation.`

export function parseAnalysisResponse(raw, fallbackCategory) {
  const summary = typeof raw.summary === 'string' ? raw.summary.trim() : ''
  const sentiment = typeof raw.sentiment === 'number'
    ? Math.max(-1, Math.min(1, raw.sentiment))
    : 0
  const signal_category = VALID_CATEGORIES.has(raw.signal_category)
    ? raw.signal_category
    : fallbackCategory
  const entities = Array.isArray(raw.entities)
    ? raw.entities
        .filter(e => e && typeof e.name === 'string' && e.name.trim())
        .map(e => ({
          name: e.name.trim(),
          type: VALID_ENTITY_TYPES.has(e.type) ? e.type : 'company',
          role: VALID_ROLES.has(e.role) ? e.role : 'mentioned'
        }))
    : []
  return { summary, sentiment, signal_category, entities }
}

export function buildArticlePrompt(article) {
  return `Title: ${article.title}\n\nContent: ${article.content ?? ''}`
}

export async function analyzeArticle(article, groqClient) {
  const client = groqClient ?? new Groq({ apiKey: process.env.GROQ_API_KEY })
  const response = await client.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: buildArticlePrompt(article) }
    ],
    temperature: 0.1,
    response_format: { type: 'json_object' }
  })
  const raw = JSON.parse(response.choices[0].message.content)
  return parseAnalysisResponse(raw, article.signal_category)
}

export async function analyzeArticlesBatch(articles, groqClient) {
  const results = []
  for (let i = 0; i < articles.length; i += 10) {
    const batch = articles.slice(i, i + 10)
    const settled = await Promise.allSettled(
      batch.map(a => analyzeArticle(a, groqClient))
    )
    for (let j = 0; j < settled.length; j++) {
      if (settled[j].status === 'fulfilled') {
        results.push({ article: batch[j], analysis: settled[j].value })
      } else {
        console.error(`[analyzer] Failed "${batch[j].title}": ${settled[j].reason.message}`)
      }
    }
  }
  return results
}
```

Save to `C:\Claude_Projects\retail-radar\pipeline\lib\analyzer.js`.

- [ ] **Step 2: Write failing tests**

```javascript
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

  it('filters out entities with missing names', () => {
    const raw = { summary: 'x', sentiment: 0, signal_category: 'fmcg', entities: [{ name: '', type: 'company', role: 'subject' }] }
    const result = parseAnalysisResponse(raw, 'fmcg')
    expect(result.entities).toHaveLength(0)
  })

  it('handles missing entities array gracefully', () => {
    const result = parseAnalysisResponse({ summary: 'x', sentiment: 0, signal_category: 'fmcg' }, 'fmcg')
    expect(result.entities).toEqual([])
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
```

Save to `C:\Claude_Projects\retail-radar\pipeline\tests\analyzer.test.js`.

- [ ] **Step 3: Run tests — verify they fail**

```bash
cd C:\Claude_Projects\retail-radar\pipeline
npm test
```

Expected: FAIL — `parseAnalysisResponse is not a function` (file doesn't exist yet, or if you wrote the test before the implementation).

> Note: If you wrote both files at once (which is fine here since we're testing logic in the same file), the tests should pass immediately — skip to Step 5.

- [ ] **Step 4: Run tests — verify they pass**

```bash
cd C:\Claude_Projects\retail-radar\pipeline
npm test
```

Expected output:
```
✓ tests/analyzer.test.js (7)
  ✓ parseAnalysisResponse > returns valid fields from a well-formed response
  ✓ parseAnalysisResponse > clamps sentiment to [-1, 1]
  ✓ parseAnalysisResponse > falls back to fallbackCategory when signal_category is invalid
  ✓ parseAnalysisResponse > defaults sentiment to 0 when missing
  ✓ parseAnalysisResponse > defaults entity type to company when invalid
  ✓ parseAnalysisResponse > filters out entities with missing names
  ✓ parseAnalysisResponse > handles missing entities array gracefully
  ✓ buildArticlePrompt > formats title and content into prompt
  ✓ buildArticlePrompt > handles missing content gracefully

Test Files  1 passed (1)
Tests       9 passed (9)
```

- [ ] **Step 5: Commit**

```bash
cd C:\Claude_Projects\retail-radar
git add pipeline/lib/analyzer.js pipeline/tests/analyzer.test.js
git commit -m "feat: groq article analyzer with tests"
```

---

### Task 8: pipeline/lib/mapper.js + Tests

**Files:**
- Create: `retail-radar/pipeline/lib/mapper.js`
- Create: `retail-radar/pipeline/tests/mapper.test.js`

- [ ] **Step 1: Write mapper.js**

```javascript
import Groq from 'groq-sdk'

const COMPETITIVE_PROMPT = (category, articleSummaries) =>
  `You are a retail market analyst. Based on these recent articles about the "${category}" sector, produce a competitive landscape snapshot as JSON with:
- players: array of { name: string, position: string, recent_moves: string[] }
- key_themes: string[] (top 3-5 themes right now)
- market_dynamics: string (2-3 sentences on overall market direction)

Return ONLY valid JSON, no markdown.

Articles:
${articleSummaries}`

const TREND_PROMPT = (category, date, articleSummaries) =>
  `You are a retail market analyst. Summarize the following articles from ${date} for the "${category}" sector as JSON with:
- date: "${date}"
- sentiment: number (-1.0 to 1.0 average across articles)
- volume: ${articleSummaries.split('\n').length}
- top_themes: string[] (top 3 themes)

Return ONLY valid JSON, no markdown.

Articles:
${articleSummaries}`

export function parseCompetitiveSnapshot(raw) {
  return {
    players: Array.isArray(raw.players)
      ? raw.players.map(p => ({
          name: String(p.name ?? ''),
          position: String(p.position ?? ''),
          recent_moves: Array.isArray(p.recent_moves) ? p.recent_moves.map(String) : []
        }))
      : [],
    key_themes: Array.isArray(raw.key_themes) ? raw.key_themes.map(String) : [],
    market_dynamics: String(raw.market_dynamics ?? '')
  }
}

export function parseTrendPoint(raw, fallbackDate) {
  const date = typeof raw.date === 'string' ? raw.date : fallbackDate
  const sentiment = typeof raw.sentiment === 'number'
    ? Math.max(-1, Math.min(1, raw.sentiment))
    : 0
  const volume = typeof raw.volume === 'number' ? Math.max(0, raw.volume) : 0
  const top_themes = Array.isArray(raw.top_themes) ? raw.top_themes.map(String) : []
  return { date, sentiment, volume, top_themes }
}

function summarizeArticles(articles) {
  return articles
    .slice(0, 50)
    .map(a => `- ${a.title} (${a.source ?? 'unknown'}): ${a.summary ?? ''}`)
    .join('\n')
}

export async function buildCompetitiveSnapshot(category, articles, groqClient) {
  const client = groqClient ?? new Groq({ apiKey: process.env.GROQ_API_KEY })
  const articleSummaries = summarizeArticles(articles)
  const response = await client.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    messages: [{ role: 'user', content: COMPETITIVE_PROMPT(category, articleSummaries) }],
    temperature: 0.2,
    response_format: { type: 'json_object' }
  })
  const raw = JSON.parse(response.choices[0].message.content)
  return parseCompetitiveSnapshot(raw)
}

export async function buildTrendPoint(category, todayArticles, groqClient) {
  const client = groqClient ?? new Groq({ apiKey: process.env.GROQ_API_KEY })
  const today = new Date().toISOString().split('T')[0]
  const articleSummaries = summarizeArticles(todayArticles)
  const response = await client.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    messages: [{ role: 'user', content: TREND_PROMPT(category, today, articleSummaries) }],
    temperature: 0.1,
    response_format: { type: 'json_object' }
  })
  const raw = JSON.parse(response.choices[0].message.content)
  return parseTrendPoint(raw, today)
}
```

Save to `C:\Claude_Projects\retail-radar\pipeline\lib\mapper.js`.

- [ ] **Step 2: Write failing tests**

```javascript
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

  it('clamps sentiment to [-1, 1]', () => {
    const result = parseTrendPoint({ date: '2025-06-10', sentiment: 3, volume: 5, top_themes: [] }, '2025-06-10')
    expect(result.sentiment).toBe(1)
  })

  it('uses fallbackDate when date is missing', () => {
    const result = parseTrendPoint({ sentiment: 0, volume: 0, top_themes: [] }, '2025-01-01')
    expect(result.date).toBe('2025-01-01')
  })

  it('defaults volume to 0 when negative', () => {
    const result = parseTrendPoint({ date: '2025-06-10', sentiment: 0, volume: -5, top_themes: [] }, '2025-06-10')
    expect(result.volume).toBe(0)
  })
})
```

Save to `C:\Claude_Projects\retail-radar\pipeline\tests\mapper.test.js`.

- [ ] **Step 3: Run tests — verify they pass**

```bash
cd C:\Claude_Projects\retail-radar\pipeline
npm test
```

Expected output:
```
✓ tests/analyzer.test.js (9)
✓ tests/mapper.test.js (7)

Test Files  2 passed (2)
Tests       16 passed (16)
```

- [ ] **Step 4: Commit**

```bash
cd C:\Claude_Projects\retail-radar
git add pipeline/lib/mapper.js pipeline/tests/mapper.test.js
git commit -m "feat: groq market mapper with tests"
```

---

### Task 9: pipeline/daily-run.js

**Files:**
- Create: `retail-radar/pipeline/daily-run.js`

- [ ] **Step 1: Write daily-run.js**

```javascript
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
const config = JSON.parse(readFileSync('./config.json', 'utf8'))

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`
  console.log(line)
  appendFileSync('./logs/daily.log', line + '\n')
}

function toSlug(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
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

  // Stage 2: Deduplicate
  log('Stage 2: Deduplicating...')
  const newArticles = []
  for (const article of allRaw) {
    if (!(await articleExists(article.url))) {
      newArticles.push(article)
    }
  }
  log(`  New: ${newArticles.length}, Duplicates removed: ${allRaw.length - newArticles.length}`)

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
        const savedEntity = await upsertEntity({ name: entity.name, slug, type: entity.type })
        await insertArticleEntity(saved.id, savedEntity.id, entity.role)
      }
    } catch (err) {
      log(`  ERROR persisting "${article.title}": ${err.message}`)
    }
  }
  log(`  Persisted: ${Object.values(categoryNewCounts).reduce((s, n) => s + n, 0)} articles`)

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
```

Save to `C:\Claude_Projects\retail-radar\pipeline\daily-run.js`.

- [ ] **Step 2: Commit**

```bash
git add pipeline/daily-run.js
git commit -m "feat: daily pipeline orchestrator"
```

---

### Task 10: run-daily.bat + Smoke Test

**Files:**
- Create: `retail-radar/pipeline/run-daily.bat`

- [ ] **Step 1: Write run-daily.bat**

```bat
@echo off
cd /d C:\Claude_Projects\retail-radar\pipeline
node daily-run.js >> logs\daily.log 2>&1
```

Save to `C:\Claude_Projects\retail-radar\pipeline\run-daily.bat`.

- [ ] **Step 2: Run pipeline smoke test**

```bash
cd C:\Claude_Projects\retail-radar\pipeline
node daily-run.js
```

Watch the output. Expected to see:
```
[2025-xx-xx] === RetailRadar daily run started ===
[2025-xx-xx] Stage 1: Fetching articles...
[2025-xx-xx]   ecommerce: N fetched
...
[2025-xx-xx] === RetailRadar daily run complete ===
```

Verify in Supabase dashboard that rows appear in `articles` and `entities` tables.

- [ ] **Step 3: Schedule in Windows Task Scheduler**

1. Open Task Scheduler → Create Basic Task
2. Name: `RetailRadar Daily Pipeline`
3. Trigger: Daily at 7:00 AM
4. Action: Start a program → `C:\Claude_Projects\retail-radar\pipeline\run-daily.bat`
5. Finish

- [ ] **Step 4: Commit**

```bash
cd C:\Claude_Projects\retail-radar
git add pipeline/run-daily.bat
git commit -m "feat: windows task scheduler launcher"
```

---

## Phase 2: Next.js Frontend

---

### Task 11: Next.js App Scaffold

**Files:**
- Create: `retail-radar/app/package.json`
- Create: `retail-radar/app/next.config.ts`
- Create: `retail-radar/app/tsconfig.json`
- Create: `retail-radar/app/tailwind.config.ts`
- Create: `retail-radar/app/postcss.config.js`
- Create: `retail-radar/app/.env.local.example`

- [ ] **Step 1: Create app/package.json**

```json
{
  "name": "retail-radar-app",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start"
  },
  "dependencies": {
    "@supabase/supabase-js": "^2.45.0",
    "next": "14.2.5",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "recharts": "^2.12.7"
  },
  "devDependencies": {
    "@types/node": "^20",
    "@types/react": "^18",
    "@types/react-dom": "^18",
    "autoprefixer": "^10.4.19",
    "postcss": "^8.4.39",
    "tailwindcss": "^3.4.4",
    "typescript": "^5"
  }
}
```

Save to `C:\Claude_Projects\retail-radar\app\package.json`.

- [ ] **Step 2: Create app/next.config.ts**

```typescript
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  experimental: { typedRoutes: false }
}

export default nextConfig
```

Save to `C:\Claude_Projects\retail-radar\app\next.config.ts`.

- [ ] **Step 3: Create app/tsconfig.json**

```json
{
  "compilerOptions": {
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

Save to `C:\Claude_Projects\retail-radar\app\tsconfig.json`.

- [ ] **Step 4: Create app/tailwind.config.ts**

```typescript
import type { Config } from 'tailwindcss'

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: { extend: {} },
  plugins: []
}

export default config
```

Save to `C:\Claude_Projects\retail-radar\app\tailwind.config.ts`.

- [ ] **Step 5: Create app/postcss.config.js**

```javascript
module.exports = {
  plugins: { tailwindcss: {}, autoprefixer: {} }
}
```

Save to `C:\Claude_Projects\retail-radar\app\postcss.config.js`.

- [ ] **Step 6: Create app/.env.local.example**

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

Save to `C:\Claude_Projects\retail-radar\app\.env.local.example`.

- [ ] **Step 7: Copy .env.local.example → .env.local and fill in values**

The `NEXT_PUBLIC_SUPABASE_URL` is your Supabase project URL (from the `.env` root file, same as `SUPABASE_URL`).  
The `NEXT_PUBLIC_SUPABASE_ANON_KEY` is the anon/public key from Supabase Settings → API.

- [ ] **Step 8: Install app dependencies**

```bash
cd C:\Claude_Projects\retail-radar\app
npm install
```

- [ ] **Step 9: Commit**

```bash
cd C:\Claude_Projects\retail-radar
git add app/package.json app/package-lock.json app/next.config.ts app/tsconfig.json app/tailwind.config.ts app/postcss.config.js app/.env.local.example
git commit -m "chore: next.js app scaffold"
```

---

### Task 12: app/lib/types.ts + app/lib/supabase.ts

**Files:**
- Create: `retail-radar/app/lib/types.ts`
- Create: `retail-radar/app/lib/supabase.ts`

- [ ] **Step 1: Write app/lib/types.ts**

```typescript
export interface Article {
  id: string
  title: string
  url: string
  source: string
  published_at: string
  summary: string
  sentiment: number
  signal_category: string
  created_at: string
}

export interface Entity {
  id: string
  name: string
  slug: string
  type: 'company' | 'brand' | 'person' | 'retailer' | 'category'
  description: string | null
  founded_year: number | null
  hq_country: string | null
}

export interface CompetitivePlayer {
  name: string
  position: string
  recent_moves: string[]
}

export interface CompetitiveSnapshot {
  players: CompetitivePlayer[]
  key_themes: string[]
  market_dynamics: string
}

export interface TrendPoint {
  date: string
  sentiment: number
  volume: number
  top_themes: string[]
}

export interface MarketMap {
  id: string
  category: string
  generated_at: string
  competitive_snapshot: CompetitiveSnapshot
  trend_timeline: TrendPoint[]
}

export const CATEGORIES = [
  'ecommerce', 'brickmortar', 'fmcg', 'fashion', 'grocery',
  'electronics', 'ma', 'financial', 'consumer_trends', 'supply_chain',
  'regulatory', 'reports'
] as const

export type Category = typeof CATEGORIES[number]

export const CATEGORY_LABELS: Record<Category, string> = {
  ecommerce: 'E-Commerce',
  brickmortar: 'Brick & Mortar',
  fmcg: 'FMCG',
  fashion: 'Fashion',
  grocery: 'Grocery',
  electronics: 'Electronics',
  ma: 'M&A',
  financial: 'Financial',
  consumer_trends: 'Consumer Trends',
  supply_chain: 'Supply Chain',
  regulatory: 'Regulatory',
  reports: 'Reports'
}
```

Save to `C:\Claude_Projects\retail-radar\app\lib\types.ts`.

- [ ] **Step 2: Write app/lib/supabase.ts**

```typescript
import { createClient } from '@supabase/supabase-js'
import type { Article, Entity, MarketMap, TrendPoint } from './types'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

export async function getTodayArticles(category?: string): Promise<Article[]> {
  const today = new Date().toISOString().split('T')[0]
  let q = supabase
    .from('articles')
    .select('*')
    .gte('created_at', today)
    .order('created_at', { ascending: false })
  if (category) q = q.eq('signal_category', category)
  const { data, error } = await q
  if (error) throw error
  return data ?? []
}

export async function getTodayMovers(): Promise<{ entity: Entity; count: number }[]> {
  const today = new Date().toISOString().split('T')[0]
  const { data: articleRows } = await supabase
    .from('articles')
    .select('id')
    .gte('created_at', today)
  if (!articleRows?.length) return []

  const ids = articleRows.map(r => r.id)
  const { data, error } = await supabase
    .from('article_entities')
    .select('entity_id, entities(*)')
    .in('article_id', ids)
  if (error) throw error

  const counts = new Map<string, { entity: Entity; count: number }>()
  for (const row of data ?? []) {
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
  let q = supabase
    .from('articles')
    .select('*')
    .order('published_at', { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1)
  if (category) q = q.eq('signal_category', category)
  if (search) q = q.or(`title.ilike.%${search}%,summary.ilike.%${search}%`)
  const { data, error } = await q
  if (error) throw error
  return data ?? []
}

export async function getMarketMap(category: string): Promise<MarketMap | null> {
  const { data, error } = await supabase
    .from('market_maps')
    .select('*')
    .eq('category', category)
    .maybeSingle()
  if (error || !data) return null
  return data as MarketMap
}

export async function getEntity(slug: string): Promise<Entity | null> {
  const { data, error } = await supabase
    .from('entities')
    .select('*')
    .eq('slug', slug)
    .maybeSingle()
  if (error || !data) return null
  return data as Entity
}

export async function getEntityArticles(entityId: string, days = 30): Promise<Article[]> {
  const since = new Date(Date.now() - days * 86_400_000).toISOString()
  // Two-step: get article ids for this entity, then fetch articles filtered by date
  const { data: junctionRows, error: jErr } = await supabase
    .from('article_entities')
    .select('article_id')
    .eq('entity_id', entityId)
  if (jErr) throw jErr
  if (!junctionRows?.length) return []

  const ids = junctionRows.map(r => r.article_id)
  const { data, error } = await supabase
    .from('articles')
    .select('*')
    .in('id', ids)
    .gte('published_at', since)
    .order('published_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function getEntityTrend(entityId: string): Promise<TrendPoint[]> {
  const { data, error } = await supabase
    .from('article_entities')
    .select('articles(sentiment, published_at)')
    .eq('entity_id', entityId)
  if (error) throw error

  const monthly = new Map<string, { total: number; count: number }>()
  for (const row of data ?? []) {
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
  const { data: articleRows } = await supabase
    .from('article_entities')
    .select('article_id')
    .eq('entity_id', entityId)
  if (!articleRows?.length) return []

  const ids = articleRows.map(r => r.article_id)
  const { data } = await supabase
    .from('article_entities')
    .select('entities(*)')
    .in('article_id', ids)
    .neq('entity_id', entityId)
    .limit(40)

  const seen = new Set<string>()
  const entities: Entity[] = []
  for (const row of data ?? []) {
    const e = row.entities as unknown as Entity
    if (e?.id && !seen.has(e.id)) {
      seen.add(e.id)
      entities.push(e)
    }
  }
  return entities.slice(0, 8)
}
```

Save to `C:\Claude_Projects\retail-radar\app\lib\supabase.ts`.

- [ ] **Step 3: Commit**

```bash
cd C:\Claude_Projects\retail-radar
git add app/lib/types.ts app/lib/supabase.ts
git commit -m "feat: frontend types and supabase client"
```

---

### Task 13: SentimentBadge + ArticleCard Components

**Files:**
- Create: `retail-radar/app/components/SentimentBadge.tsx`
- Create: `retail-radar/app/components/ArticleCard.tsx`

- [ ] **Step 1: Write SentimentBadge.tsx**

```tsx
interface Props {
  sentiment: number
}

export default function SentimentBadge({ sentiment }: Props) {
  const label = sentiment > 0.1 ? 'Positive' : sentiment < -0.1 ? 'Negative' : 'Neutral'
  const color =
    sentiment > 0.1
      ? 'bg-green-100 text-green-700'
      : sentiment < -0.1
      ? 'bg-red-100 text-red-700'
      : 'bg-gray-100 text-gray-600'
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${color}`}>{label}</span>
  )
}
```

Save to `C:\Claude_Projects\retail-radar\app\components\SentimentBadge.tsx`.

- [ ] **Step 2: Write ArticleCard.tsx**

```tsx
import type { Article } from '@/lib/types'
import { CATEGORY_LABELS } from '@/lib/types'
import SentimentBadge from './SentimentBadge'

interface Props {
  article: Article
}

export default function ArticleCard({ article }: Props) {
  const label = CATEGORY_LABELS[article.signal_category as keyof typeof CATEGORY_LABELS] ?? article.signal_category
  const date = article.published_at
    ? new Date(article.published_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : ''

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-sm transition-shadow">
      <div className="flex items-start justify-between gap-3 mb-2">
        <a
          href={article.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm font-semibold text-gray-900 hover:text-blue-600 leading-snug line-clamp-2"
        >
          {article.title}
        </a>
        <SentimentBadge sentiment={article.sentiment} />
      </div>
      <p className="text-xs text-gray-600 mb-3 line-clamp-3">{article.summary}</p>
      <div className="flex items-center gap-2 text-xs text-gray-400">
        <span className="bg-blue-50 text-blue-600 px-2 py-0.5 rounded">{label}</span>
        <span>{article.source}</span>
        <span>·</span>
        <span>{date}</span>
      </div>
    </div>
  )
}
```

Save to `C:\Claude_Projects\retail-radar\app\components\ArticleCard.tsx`.

- [ ] **Step 3: Commit**

```bash
git add app/components/SentimentBadge.tsx app/components/ArticleCard.tsx
git commit -m "feat: SentimentBadge and ArticleCard components"
```

---

### Task 14: CategoryFilter + TodayMovers Components

**Files:**
- Create: `retail-radar/app/components/CategoryFilter.tsx`
- Create: `retail-radar/app/components/TodayMovers.tsx`

- [ ] **Step 1: Write CategoryFilter.tsx**

```tsx
'use client'
import { CATEGORIES, CATEGORY_LABELS, type Category } from '@/lib/types'

interface Props {
  selected: string | null
  onChange: (category: string | null) => void
}

export default function CategoryFilter({ selected, onChange }: Props) {
  return (
    <div className="flex flex-wrap gap-2">
      <button
        onClick={() => onChange(null)}
        className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
          selected === null
            ? 'bg-blue-600 text-white'
            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
        }`}
      >
        All
      </button>
      {CATEGORIES.map(cat => (
        <button
          key={cat}
          onClick={() => onChange(cat === selected ? null : cat)}
          className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
            selected === cat
              ? 'bg-blue-600 text-white'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          }`}
        >
          {CATEGORY_LABELS[cat]}
        </button>
      ))}
    </div>
  )
}
```

Save to `C:\Claude_Projects\retail-radar\app\components\CategoryFilter.tsx`.

- [ ] **Step 2: Write TodayMovers.tsx**

```tsx
import type { Entity } from '@/lib/types'

interface Mover {
  entity: Entity
  count: number
}

interface Props {
  movers: Mover[]
}

export default function TodayMovers({ movers }: Props) {
  if (!movers.length) return null
  return (
    <aside className="w-64 shrink-0">
      <h2 className="text-sm font-semibold text-gray-700 mb-3">Today's Movers</h2>
      <ul className="space-y-2">
        {movers.map(({ entity, count }) => (
          <li key={entity.id}>
            <a
              href={`/company/${entity.slug}`}
              className="flex items-center justify-between group"
            >
              <span className="text-sm text-gray-800 group-hover:text-blue-600 truncate">
                {entity.name}
              </span>
              <span className="text-xs text-gray-400 ml-2 shrink-0">{count} mentions</span>
            </a>
          </li>
        ))}
      </ul>
    </aside>
  )
}
```

Save to `C:\Claude_Projects\retail-radar\app\components\TodayMovers.tsx`.

- [ ] **Step 3: Commit**

```bash
git add app/components/CategoryFilter.tsx app/components/TodayMovers.tsx
git commit -m "feat: CategoryFilter and TodayMovers components"
```

---

### Task 15: TrendChart Component

**Files:**
- Create: `retail-radar/app/components/TrendChart.tsx`

- [ ] **Step 1: Write TrendChart.tsx**

```tsx
'use client'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ReferenceLine, ResponsiveContainer
} from 'recharts'
import type { TrendPoint } from '@/lib/types'

interface Props {
  data: TrendPoint[]
  title?: string
}

export default function TrendChart({ data, title }: Props) {
  if (!data.length) {
    return <p className="text-sm text-gray-400 italic">No trend data yet.</p>
  }
  return (
    <div>
      {title && <h3 className="text-sm font-semibold text-gray-700 mb-3">{title}</h3>}
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={data} margin={{ top: 4, right: 8, bottom: 4, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 11, fill: '#9ca3af' }}
            tickLine={false}
          />
          <YAxis
            domain={[-1, 1]}
            tick={{ fontSize: 11, fill: '#9ca3af' }}
            tickLine={false}
            axisLine={false}
            tickFormatter={v => v.toFixed(1)}
          />
          <ReferenceLine y={0} stroke="#e5e7eb" />
          <Tooltip
            formatter={(value: number) => [value.toFixed(2), 'Sentiment']}
            contentStyle={{ fontSize: 12, borderRadius: 6 }}
          />
          <Line
            type="monotone"
            dataKey="sentiment"
            stroke="#2563eb"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
```

Save to `C:\Claude_Projects\retail-radar\app\components\TrendChart.tsx`.

- [ ] **Step 2: Commit**

```bash
git add app/components/TrendChart.tsx
git commit -m "feat: TrendChart recharts component"
```

---

### Task 16: CompetitiveSnapshot Component

**Files:**
- Create: `retail-radar/app/components/CompetitiveSnapshot.tsx`

- [ ] **Step 1: Write CompetitiveSnapshot.tsx**

```tsx
import type { CompetitiveSnapshot as Snapshot } from '@/lib/types'

interface Props {
  snapshot: Snapshot
  generatedAt: string
}

export default function CompetitiveSnapshot({ snapshot, generatedAt }: Props) {
  const date = new Date(generatedAt).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric'
  })
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-gray-800">Competitive Landscape</h2>
        <span className="text-xs text-gray-400">Updated {date}</span>
      </div>

      {snapshot.market_dynamics && (
        <p className="text-sm text-gray-600 bg-blue-50 rounded-lg p-3">{snapshot.market_dynamics}</p>
      )}

      {snapshot.key_themes?.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Key Themes</h3>
          <div className="flex flex-wrap gap-2">
            {snapshot.key_themes.map(theme => (
              <span key={theme} className="text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded">
                {theme}
              </span>
            ))}
          </div>
        </div>
      )}

      {snapshot.players?.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Players</h3>
          <div className="grid gap-3">
            {snapshot.players.map(player => (
              <div key={player.name} className="border border-gray-200 rounded-lg p-3">
                <p className="text-sm font-medium text-gray-900 mb-1">{player.name}</p>
                <p className="text-xs text-gray-600 mb-2">{player.position}</p>
                {player.recent_moves?.length > 0 && (
                  <ul className="space-y-1">
                    {player.recent_moves.map((move, i) => (
                      <li key={i} className="text-xs text-gray-500 flex gap-2">
                        <span className="text-blue-400 shrink-0">→</span>
                        {move}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
```

Save to `C:\Claude_Projects\retail-radar\app\components\CompetitiveSnapshot.tsx`.

- [ ] **Step 2: Commit**

```bash
git add app/components/CompetitiveSnapshot.tsx
git commit -m "feat: CompetitiveSnapshot component"
```

---

### Task 17: app/layout.tsx + globals.css

**Files:**
- Create: `retail-radar/app/app/globals.css`
- Create: `retail-radar/app/app/layout.tsx`

- [ ] **Step 1: Write globals.css**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

Save to `C:\Claude_Projects\retail-radar\app\app\globals.css`.

- [ ] **Step 2: Write layout.tsx**

```tsx
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'RetailRadar — Consumer & Retail Intelligence',
  description: 'Daily news, market maps, and intelligence for retail and consumer industry professionals.'
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${inter.className} bg-gray-50 min-h-screen`}>
        <nav className="bg-white border-b border-gray-200 sticky top-0 z-10">
          <div className="max-w-6xl mx-auto px-6 py-3 flex items-center gap-8">
            <a href="/" className="text-lg font-bold text-blue-600 tracking-tight">
              RetailRadar
            </a>
            <div className="flex gap-6 text-sm">
              <a href="/" className="text-gray-600 hover:text-blue-600 transition-colors">Today</a>
              <a href="/feed" className="text-gray-600 hover:text-blue-600 transition-colors">Archive</a>
              <a href="/market-map/ecommerce" className="text-gray-600 hover:text-blue-600 transition-colors">
                Market Maps
              </a>
            </div>
          </div>
        </nav>
        <main className="max-w-6xl mx-auto px-6 py-8">{children}</main>
        <footer className="border-t border-gray-200 mt-16 py-6 text-center text-xs text-gray-400">
          RetailRadar — powered by Groq + Exa
        </footer>
      </body>
    </html>
  )
}
```

Save to `C:\Claude_Projects\retail-radar\app\app\layout.tsx`.

- [ ] **Step 3: Commit**

```bash
git add app/app/globals.css app/app/layout.tsx
git commit -m "feat: app layout and global styles"
```

---

### Task 18: app/app/page.tsx (Home Feed)

**Files:**
- Create: `retail-radar/app/app/page.tsx`

- [ ] **Step 1: Write page.tsx**

```tsx
import { getTodayArticles, getTodayMovers } from '@/lib/supabase'
import ArticleCard from '@/components/ArticleCard'
import TodayMovers from '@/components/TodayMovers'

export const revalidate = 3600

export default async function HomePage() {
  const [articles, movers] = await Promise.all([
    getTodayArticles().catch(() => []),
    getTodayMovers().catch(() => [])
  ])

  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Today's Retail Intelligence</h1>
        <p className="text-sm text-gray-500 mt-1">{today} · {articles.length} stories</p>
      </div>

      <div className="flex gap-8">
        <div className="flex-1 min-w-0">
          {articles.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-lg p-8 text-center">
              <p className="text-gray-500 text-sm">No articles yet for today. The pipeline runs daily at 7:00 AM.</p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {articles.map(article => (
                <ArticleCard key={article.id} article={article} />
              ))}
            </div>
          )}
        </div>
        <TodayMovers movers={movers} />
      </div>
    </div>
  )
}
```

Save to `C:\Claude_Projects\retail-radar\app\app\page.tsx`.

- [ ] **Step 2: Start dev server and verify**

```bash
cd C:\Claude_Projects\retail-radar\app
npm run dev
```

Open `http://localhost:3000` in a browser. Expected: page loads with today's articles (if pipeline has run) or an empty state message. No console errors.

- [ ] **Step 3: Commit**

```bash
cd C:\Claude_Projects\retail-radar
git add app/app/page.tsx
git commit -m "feat: home page today feed"
```

---

### Task 19: app/app/feed/page.tsx (Archive)

**Files:**
- Create: `retail-radar/app/app/feed/page.tsx`

- [ ] **Step 1: Write feed/page.tsx**

```tsx
import { getArticlesFeed } from '@/lib/supabase'
import { CATEGORY_LABELS, CATEGORIES } from '@/lib/types'
import ArticleCard from '@/components/ArticleCard'

export const revalidate = 3600

interface Props {
  searchParams: { category?: string; q?: string; page?: string }
}

export default async function FeedPage({ searchParams }: Props) {
  const category = CATEGORIES.includes(searchParams.category as typeof CATEGORIES[number])
    ? searchParams.category
    : undefined
  const search = searchParams.q?.trim() || undefined
  const page = Math.max(1, parseInt(searchParams.page ?? '1', 10))

  const articles = await getArticlesFeed({ category, search, page, pageSize: 24 }).catch(() => [])

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Article Archive</h1>
        <p className="text-sm text-gray-500 mt-1">Browse all retail and consumer news</p>
      </div>

      <form method="get" className="flex gap-3 mb-6">
        <input
          name="q"
          defaultValue={search}
          placeholder="Search articles..."
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm w-64 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <select
          name="category"
          defaultValue={category ?? ''}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All categories</option>
          {CATEGORIES.map(c => (
            <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
          ))}
        </select>
        <button
          type="submit"
          className="bg-blue-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
        >
          Search
        </button>
        {(search || category) && (
          <a href="/feed" className="text-sm text-gray-500 hover:text-gray-700 flex items-center">
            Clear
          </a>
        )}
      </form>

      {articles.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-lg p-8 text-center">
          <p className="text-gray-500 text-sm">No articles found.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {articles.map(article => (
            <ArticleCard key={article.id} article={article} />
          ))}
        </div>
      )}

      <div className="flex justify-between mt-8">
        {page > 1 && (
          <a
            href={`/feed?${new URLSearchParams({ ...(category ? { category } : {}), ...(search ? { q: search } : {}), page: String(page - 1) })}`}
            className="text-sm text-blue-600 hover:underline"
          >
            ← Previous
          </a>
        )}
        {articles.length === 24 && (
          <a
            href={`/feed?${new URLSearchParams({ ...(category ? { category } : {}), ...(search ? { q: search } : {}), page: String(page + 1) })}`}
            className="text-sm text-blue-600 hover:underline ml-auto"
          >
            Next →
          </a>
        )}
      </div>
    </div>
  )
}
```

Save to `C:\Claude_Projects\retail-radar\app\app\feed\page.tsx`.

- [ ] **Step 2: Verify in dev server**

With `npm run dev` still running, open `http://localhost:3000/feed`. Expected: archive page loads with search box, category filter, and article cards.

- [ ] **Step 3: Commit**

```bash
git add app/app/feed/page.tsx
git commit -m "feat: feed archive page with search and category filter"
```

---

### Task 20: app/app/market-map/[category]/page.tsx

**Files:**
- Create: `retail-radar/app/app/market-map/[category]/page.tsx`

- [ ] **Step 1: Write market-map/[category]/page.tsx**

```tsx
import { getMarketMap } from '@/lib/supabase'
import { CATEGORIES, CATEGORY_LABELS, type Category } from '@/lib/types'
import CompetitiveSnapshot from '@/components/CompetitiveSnapshot'
import TrendChart from '@/components/TrendChart'
import { notFound } from 'next/navigation'

export const revalidate = 3600

export function generateStaticParams() {
  return CATEGORIES.map(category => ({ category }))
}

interface Props {
  params: { category: string }
}

export default async function MarketMapPage({ params }: Props) {
  if (!CATEGORIES.includes(params.category as Category)) notFound()

  const category = params.category as Category
  const map = await getMarketMap(category).catch(() => null)
  const label = CATEGORY_LABELS[category]

  return (
    <div>
      <div className="mb-8">
        <div className="flex flex-wrap gap-2 mb-6">
          {CATEGORIES.map(c => (
            <a
              key={c}
              href={`/market-map/${c}`}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                c === category
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {CATEGORY_LABELS[c]}
            </a>
          ))}
        </div>
        <h1 className="text-2xl font-bold text-gray-900">{label} Market Map</h1>
      </div>

      {!map ? (
        <div className="bg-white border border-gray-200 rounded-lg p-8 text-center">
          <p className="text-gray-500 text-sm">
            No market map yet for {label}. Maps are generated once a category receives 3+ articles in a single day.
          </p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white border border-gray-200 rounded-lg p-6">
            <CompetitiveSnapshot
              snapshot={map.competitive_snapshot}
              generatedAt={map.generated_at}
            />
          </div>
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <TrendChart
              data={map.trend_timeline}
              title="Sentiment Over Time"
            />
          </div>
        </div>
      )}
    </div>
  )
}
```

Save to `C:\Claude_Projects\retail-radar\app\app\market-map\[category]\page.tsx`.

- [ ] **Step 2: Verify in dev server**

Open `http://localhost:3000/market-map/ecommerce`. Expected: category nav chips, page title "E-Commerce Market Map", and either the map content or the empty state message.

- [ ] **Step 3: Commit**

```bash
git add "app/app/market-map/[category]/page.tsx"
git commit -m "feat: market map page with competitive snapshot and trend chart"
```

---

### Task 21: app/app/company/[slug]/page.tsx

**Files:**
- Create: `retail-radar/app/app/company/[slug]/page.tsx`

- [ ] **Step 1: Write company/[slug]/page.tsx**

```tsx
import { getEntity, getEntityArticles, getEntityTrend, getRelatedEntities } from '@/lib/supabase'
import ArticleCard from '@/components/ArticleCard'
import TrendChart from '@/components/TrendChart'
import { notFound } from 'next/navigation'

export const revalidate = 3600

interface Props {
  params: { slug: string }
}

export default async function CompanyPage({ params }: Props) {
  const entity = await getEntity(params.slug).catch(() => null)
  if (!entity) notFound()

  const [articles, trend, related] = await Promise.all([
    getEntityArticles(entity.id, 30).catch(() => []),
    getEntityTrend(entity.id).catch(() => []),
    getRelatedEntities(entity.id).catch(() => [])
  ])

  return (
    <div>
      <div className="mb-8">
        <div className="flex items-start gap-4">
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-gray-900">{entity.name}</h1>
            <div className="flex gap-3 mt-1 text-sm text-gray-500">
              <span className="capitalize bg-gray-100 px-2 py-0.5 rounded text-xs">{entity.type}</span>
              {entity.hq_country && <span>{entity.hq_country}</span>}
              {entity.founded_year && <span>Est. {entity.founded_year}</span>}
            </div>
            {entity.description && (
              <p className="mt-3 text-sm text-gray-600 max-w-2xl">{entity.description}</p>
            )}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6 mb-8">
        <div className="lg:col-span-2">
          <h2 className="text-base font-semibold text-gray-800 mb-4">
            Recent Coverage <span className="text-gray-400 font-normal text-sm">(last 30 days)</span>
          </h2>
          {articles.length === 0 ? (
            <p className="text-sm text-gray-400 italic">No recent articles found.</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {articles.map(article => (
                <ArticleCard key={article.id} article={article} />
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="bg-white border border-gray-200 rounded-lg p-5">
            <TrendChart data={trend} title="Sentiment Trend" />
          </div>

          {related.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-lg p-5">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">Frequently Co-mentioned</h3>
              <ul className="space-y-2">
                {related.map(e => (
                  <li key={e.id}>
                    <a
                      href={`/company/${e.slug}`}
                      className="text-sm text-gray-700 hover:text-blue-600 transition-colors"
                    >
                      {e.name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
```

Save to `C:\Claude_Projects\retail-radar\app\app\company\[slug]\page.tsx`.

- [ ] **Step 2: Verify in dev server**

Once the pipeline has run and created entities in Supabase, navigate to `http://localhost:3000/company/<slug>` (replace `<slug>` with a slug from the `entities` table in Supabase). Expected: entity header, articles, trend chart, related entities.

- [ ] **Step 3: Commit**

```bash
git add "app/app/company/[slug]/page.tsx"
git commit -m "feat: company profile page"
```

---

### Task 22: Vercel Deployment

**Files:**
- Create: `retail-radar/vercel.json`

- [ ] **Step 1: Create vercel.json**

```json
{
  "rootDirectory": "app",
  "framework": "nextjs",
  "buildCommand": "npm run build",
  "outputDirectory": ".next"
}
```

Save to `C:\Claude_Projects\retail-radar\vercel.json`.

- [ ] **Step 2: Push repository to GitHub**

Create a new GitHub repository named `retail-radar` (via github.com), then:

```bash
cd C:\Claude_Projects\retail-radar
git remote add origin https://github.com/<your-username>/retail-radar.git
git push -u origin master
```

- [ ] **Step 3: Connect to Vercel**

1. Go to [vercel.com](https://vercel.com) → Add New Project
2. Import the `retail-radar` GitHub repository
3. Vercel will detect `vercel.json` and use `app/` as the root directory
4. Under Environment Variables, add:
   - `NEXT_PUBLIC_SUPABASE_URL` = your Supabase project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = your Supabase anon key
5. Click Deploy

- [ ] **Step 4: Verify production deployment**

Once Vercel finishes, open the deployment URL. Verify:
- Home page loads with today's articles (or empty state)
- `/feed` page loads with search and filter
- `/market-map/ecommerce` loads (map or empty state)
- No build errors in Vercel dashboard

- [ ] **Step 5: Final commit**

```bash
git add vercel.json
git commit -m "chore: vercel deployment config"
git push
```

---

## Summary

| Phase | Tasks | Outcome |
|---|---|---|
| Phase 1: Pipeline | 1–10 | Daily pipeline running on Windows Task Scheduler, populating Supabase |
| Phase 2: Frontend | 11–22 | Next.js app on Vercel reading from Supabase |

**After completing both phases:** The pipeline runs every morning at 7 AM, fetching retail news across 12 categories, analyzing with Groq, and updating market maps. The public-facing Next.js frontend at the Vercel URL shows today's feed, an archive with search, competitive market maps by category, and company profiles with trend timelines.
