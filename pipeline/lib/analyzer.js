import Groq from 'groq-sdk'

const VALID_CATEGORIES = new Set([
  'ecommerce', 'brickmortar', 'fmcg', 'fashion', 'grocery',
  'electronics', 'ma', 'financial', 'consumer_trends', 'supply_chain',
  'regulatory', 'reports'
])

const VALID_ENTITY_TYPES = new Set(['company', 'brand', 'person', 'retailer', 'category'])
const VALID_ROLES = new Set(['subject', 'mentioned', 'acquirer', 'target'])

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

const BATCH_SIZE = 5
const BATCH_DELAY_MS = 30_000

export async function analyzeArticlesBatch(articles, groqClient) {
  const results = []
  for (let i = 0; i < articles.length; i += BATCH_SIZE) {
    const batch = articles.slice(i, i + BATCH_SIZE)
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
    if (i + BATCH_SIZE < articles.length) {
      await new Promise(r => setTimeout(r, BATCH_DELAY_MS))
    }
  }
  return results
}
