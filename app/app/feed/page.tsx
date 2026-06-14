import { getArticlesFeed } from '@/lib/supabase'
import { CATEGORY_LABELS, CATEGORIES } from '@/lib/types'
import ArticleCard from '@/components/ArticleCard'

export const revalidate = 3600

interface Props {
  searchParams: Promise<{ category?: string; q?: string; page?: string }>
}

export default async function FeedPage({ searchParams }: Props) {
  const params = await searchParams
  const category = CATEGORIES.includes(params.category as typeof CATEGORIES[number])
    ? params.category
    : undefined
  const search = params.q?.trim() || undefined
  const page = Math.max(1, parseInt(params.page ?? '1', 10))

  const articles = await getArticlesFeed({ category, search, page, pageSize: 24 }).catch(() => [])

  const buildHref = (overrides: Record<string, string | undefined>) => {
    const p = { ...(category ? { category } : {}), ...(search ? { q: search } : {}), ...overrides }
    const qs = new URLSearchParams(Object.entries(p).filter(([, v]) => v !== undefined) as [string, string][])
    return `/feed?${qs}`
  }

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
          <a href={buildHref({ page: String(page - 1) })} className="text-sm text-blue-600 hover:underline">
            ← Previous
          </a>
        )}
        {articles.length === 24 && (
          <a href={buildHref({ page: String(page + 1) })} className="text-sm text-blue-600 hover:underline ml-auto">
            Next →
          </a>
        )}
      </div>
    </div>
  )
}
