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
      <h2 className="text-sm font-semibold text-gray-700 mb-3">Today&apos;s Movers</h2>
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
