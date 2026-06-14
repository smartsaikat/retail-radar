import { getEntity, getEntityArticles, getEntityTrend, getRelatedEntities } from '@/lib/supabase'
import ArticleCard from '@/components/ArticleCard'
import TrendChartClient from '@/components/TrendChartClient'
import { notFound } from 'next/navigation'

export const revalidate = 3600

interface Props {
  params: Promise<{ slug: string }>
}

export default async function CompanyPage({ params }: Props) {
  const { slug } = await params
  const entity = await getEntity(slug).catch(() => null)
  if (!entity) notFound()

  const [articles, trend, related] = await Promise.all([
    getEntityArticles(entity.id, 30).catch(() => []),
    getEntityTrend(entity.id).catch(() => []),
    getRelatedEntities(entity.id).catch(() => [])
  ])

  return (
    <div>
      <div className="mb-8">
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

      <div className="grid lg:grid-cols-3 gap-6">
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
            <TrendChartClient data={trend} title="Sentiment Trend" />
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
