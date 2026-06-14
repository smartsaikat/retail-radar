import type { CompetitiveSnapshot as Snapshot } from '@/lib/types'

interface Props {
  snapshot: Snapshot
  generatedAt: string
}

export default function CompetitiveSnapshot({ snapshot, generatedAt }: Props) {
  const date = new Date(generatedAt).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric'
  })
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-gray-800">Competitive Landscape</h2>
        <span className="text-xs text-gray-400">Updated {date}</span>
      </div>

      {snapshot.market_dynamics && (
        <p className="text-sm text-gray-600 bg-blue-50 rounded-lg p-3">{snapshot.market_dynamics}</p>
      )}

      {snapshot.key_themes?.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Key Themes</h3>
          <div className="flex flex-wrap gap-2">
            {snapshot.key_themes.map(theme => (
              <span key={theme} className="text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded">
                {theme}
              </span>
            ))}
          </div>
        </div>
      )}

      {snapshot.players?.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Players</h3>
          <div className="grid gap-3">
            {snapshot.players.map(player => (
              <div key={player.name} className="border border-gray-200 rounded-lg p-3">
                <p className="text-sm font-medium text-gray-900 mb-1">{player.name}</p>
                <p className="text-xs text-gray-600 mb-2">{player.position}</p>
                {player.recent_moves?.length > 0 && (
                  <ul className="space-y-1">
                    {player.recent_moves.map((move, i) => (
                      <li key={i} className="text-xs text-gray-500 flex gap-2">
                        <span className="text-blue-400 shrink-0">→</span>
                        {move}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
