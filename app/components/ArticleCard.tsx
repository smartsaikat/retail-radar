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
