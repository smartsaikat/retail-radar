import { getMarketMap } from '@/lib/supabase'
import { CATEGORIES, CATEGORY_LABELS, type Category } from '@/lib/types'
import CompetitiveSnapshot from '@/components/CompetitiveSnapshot'
import TrendChartClient from '@/components/TrendChartClient'
import { notFound } from 'next/navigation'

export const revalidate = 3600

export function generateStaticParams() {
  return CATEGORIES.map(category => ({ category }))
}

interface Props {
  params: Promise<{ category: string }>
}

export default async function MarketMapPage({ params }: Props) {
  const { category: categoryParam } = await params
  if (!CATEGORIES.includes(categoryParam as Category)) notFound()

  const category = categoryParam as Category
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
            <TrendChartClient data={map.trend_timeline} title="Sentiment Over Time" />
          </div>
        </div>
      )}
    </div>
  )
}
