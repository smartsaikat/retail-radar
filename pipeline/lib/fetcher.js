import Exa from 'exa-js'

if (!process.env.EXA_API_KEY) {
  throw new Error('Missing required env var: EXA_API_KEY')
}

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
