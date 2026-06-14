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
- volume: ${articleSummaries.split('\n').filter(l => l.startsWith('-')).length}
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
