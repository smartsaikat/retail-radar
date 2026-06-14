# RetailRadar — Design Spec
**Date:** 2026-06-14  
**Status:** Approved

---

## Overview

RetailRadar is a fully public consumer/retail news and market intelligence platform. It aggregates news across all retail verticals, uses Groq to analyze articles and extract entities, and produces competitive market maps and trend timelines for each category. The platform is public-facing with no login required.

**Core value proposition:**
- Free news feed (entry point) — curated retail/consumer headlines with Groq-powered summaries
- Market intelligence layer — Groq-generated competitive maps and historical trend timelines per retail category

---

## Architecture

Monorepo at `C:\Claude_Projects\retail-radar\` with two packages:

```
retail-radar/
  pipeline/          Node.js daily runner (ESM)
    daily-run.js     Main orchestrator: fetch → analyze → persist → map
    config.json      Search queries per signal category
    lib/
      fetcher.js     Exa search calls
      analyzer.js    Groq analysis + entity extraction
      mapper.js      Market map builder (competitive + trend)
      db.js          Supabase read/write helpers
    logs/            Daily run logs
    run-daily.bat    Windows Task Scheduler launcher

  app/               Next.js 14 frontend (App Router, TypeScript)
    app/
      page.tsx       Home: today's news feed
      feed/          Paginated news archive
      market-map/[category]/  Market maps by category
      company/[slug]/         Company profile + trend timeline
    components/      Shared UI components
    lib/
      supabase.ts    Supabase client + query helpers

  .env               Shared secrets (Exa, Groq, Supabase)
  package.json       Workspace root
```

**Data flow:**
1. Pipeline runs daily at 7:00 AM (Windows Task Scheduler) → fetches articles via Exa → Groq analyzes each article → persists to Supabase → rebuilds market maps for affected categories
2. Next.js frontend reads exclusively from Supabase — no direct Groq or Exa calls from frontend
3. Vercel deploys the `app/` directory; pipeline runs locally on Windows

---

## Data Model (Supabase)

### `articles`
| Column | Type | Notes |
|---|---|---|
| id | uuid | PK |
| title | text | |
| url | text | unique |
| source | text | Domain/publication name |
| published_at | timestamptz | |
| summary | text | 2-sentence Groq summary |
| sentiment | float | -1.0 to +1.0 |
| signal_category | text | e.g. "ecommerce", "fmcg" |
| created_at | timestamptz | |

### `entities`
| Column | Type | Notes |
|---|---|---|
| id | uuid | PK |
| name | text | |
| slug | text | unique, URL-safe |
| type | text | company \| brand \| person \| retailer \| category |
| description | text | |
| founded_year | int | nullable |
| hq_country | text | nullable |

### `article_entities` (junction)
| Column | Type | Notes |
|---|---|---|
| article_id | uuid | FK → articles |
| entity_id | uuid | FK → entities |
| role | text | subject \| mentioned \| acquirer \| target |

### `market_maps`
| Column | Type | Notes |
|---|---|---|
| id | uuid | PK |
| category | text | matches signal_category |
| generated_at | timestamptz | |
| competitive_snapshot | jsonb | Players, positions, recent moves |
| trend_timeline | jsonb | Monthly sentiment + volume series |

### `company_profiles`
| Column | Type | Notes |
|---|---|---|
| entity_id | uuid | FK → entities |
| market_position | text | |
| key_products | jsonb | |
| recent_moves | jsonb | |
| last_updated | timestamptz | Updated weekly |

---

## Signal Categories

| Category | Coverage |
|---|---|
| `ecommerce` | Amazon, Shopify, DTC, marketplaces |
| `brickmortar` | Target, Walmart, Costco, mall retail |
| `fmcg` | CPG brands, P&G, Unilever, food & bev |
| `fashion` | Apparel, luxury, fast fashion, footwear |
| `grocery` | Supermarkets, delivery, private label |
| `electronics` | Consumer tech, gadgets, appliances |
| `ma` | Acquisitions, mergers, brand deals |
| `financial` | Earnings, funding rounds, IPOs |
| `consumer_trends` | Spending behavior, Gen Z, sustainability |
| `supply_chain` | Logistics, sourcing, inventory |
| `regulatory` | FTC, tariffs, labor, packaging laws |
| `reports` | Circana, NielsenIQ, McKinsey, Euromonitor |

---

## Pipeline Design

`pipeline/daily-run.js` executes these stages in sequence:

### Stage 1 — FETCH
- Exa searches all signal categories using queries from `config.json`
- Returns raw articles with title, URL, source, published_at, content snippet

### Stage 2 — DEDUPLICATE
- URL exact match check against Supabase `articles` table
- Title fuzzy similarity check to catch syndicated duplicates
- Only new articles proceed to analysis

### Stage 3 — ANALYZE (Groq: llama-3.3-70b)
One Groq call per article, run as concurrent `Promise.all` batches of 10:
- 2-sentence summary
- Sentiment score (-1 to +1)
- Entity extraction (companies, brands, people) with roles
- Signal category confirmation/correction

### Stage 4 — PERSIST
- Write new articles to `articles` table
- Upsert entities to `entities` table (slug-based dedup)
- Write `article_entities` junctions

### Stage 5 — MAP UPDATE
For each category that received 3+ new articles today:
- Feed last 90 days of articles for that category to Groq
- Groq produces updated `competitive_snapshot` and appends to `trend_timeline`
- Upsert `market_maps` row for that category

Company profiles updated weekly (not daily) to manage token usage.

### Stage 6 — LOG
- Write run summary (articles fetched, analyzed, entities found, maps updated) to `logs/daily.log`

---

## Frontend Design (Next.js 14)

**Tech stack:** Next.js 14 App Router, TypeScript, Tailwind CSS, Recharts, Supabase JS client, deployed on Vercel.

### Home (`/`) — Today's Feed
- Top bar: RetailRadar logo, search box (keyword search across article titles and summaries), category filter chips
- Card grid: headline, source, category tag, sentiment indicator (green/red/neutral), 2-sentence summary
- Sidebar: "Today's Movers" — entities mentioned most in today's articles
- ISR revalidation: 1 hour

### Feed Archive (`/feed`)
- Paginated reverse-chronological list of all articles across all dates
- Filterable by category and date range
- Same card layout as home; no sidebar

### Market Map (`/market-map/[category]`)
- Category selector nav
- Competitive snapshot: structured card layout — major players, recent moves, market position (rendered from Groq JSONB)
- Trend timeline: Recharts line chart — sentiment + article volume over time
- "Last updated" timestamp

### Company Profile (`/company/[slug]`)
- Entity header: name, type, description, HQ country
- Recent articles mentioning this company (last 30 days)
- Mini trend timeline: company's sentiment arc over time (Recharts)
- Related entities: companies frequently co-mentioned

---

## Error Handling

- Pipeline failures logged to `logs/daily.log` with stage and error; partial runs persist what was completed
- Exa rate limits: exponential backoff with 3 retries
- Groq failures on individual articles: skip and log, don't halt batch
- Supabase write failures: retry once, then log and continue
- Frontend: Supabase query errors render empty state with "Data unavailable" message; no crashes

---

## Deployment

| Component | Where |
|---|---|
| Pipeline | Local Windows, Task Scheduler at 7:00 AM daily |
| Frontend | Vercel (root: `app/`) |
| Database | Supabase (hosted) |
| Secrets | `.env` locally, Vercel environment variables for frontend |

---

## Out of Scope (v1)

- User accounts / authentication
- Email newsletters or notifications
- Real-time updates (pipeline is daily batch only)
- Mobile app
- Admin CMS
