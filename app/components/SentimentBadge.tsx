interface Props {
  sentiment: number
}

export default function SentimentBadge({ sentiment }: Props) {
  const label = sentiment > 0.1 ? 'Positive' : sentiment < -0.1 ? 'Negative' : 'Neutral'
  const color =
    sentiment > 0.1
      ? 'bg-green-100 text-green-700'
      : sentiment < -0.1
      ? 'bg-red-100 text-red-700'
      : 'bg-gray-100 text-gray-600'
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${color}`}>{label}</span>
  )
}
