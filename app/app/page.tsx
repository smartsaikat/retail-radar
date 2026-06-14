import { getTodayArticles, getTodayMovers } from '@/lib/supabase'
import ArticleCard from '@/components/ArticleCard'
import TodayMovers from '@/components/TodayMovers'

export const revalidate = 3600

export default async function HomePage() {
  const [articles, movers] = await Promise.all([
    getTodayArticles().catch(() => []),
    getTodayMovers().catch(() => [])
  ])

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'
  })

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Today&apos;s Retail Intelligence</h1>
        <p className="text-sm text-gray-500 mt-1">{today} · {articles.length} stories</p>
      </div>

      <div className="flex gap-8">
        <div className="flex-1 min-w-0">
          {articles.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-lg p-8 text-center">
              <p className="text-gray-500 text-sm">
                No articles yet for today. The pipeline runs daily at 7:00 AM.
              </p>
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
