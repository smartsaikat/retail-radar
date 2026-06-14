export interface Article {
  id: string
  title: string
  url: string
  source: string
  published_at: string
  summary: string
  sentiment: number
  signal_category: string
  created_at: string
}

export interface Entity {
  id: string
  name: string
  slug: string
  type: 'company' | 'brand' | 'person' | 'retailer' | 'category'
  description: string | null
  founded_year: number | null
  hq_country: string | null
}

export interface CompetitivePlayer {
  name: string
  position: string
  recent_moves: string[]
}

export interface CompetitiveSnapshot {
  players: CompetitivePlayer[]
  key_themes: string[]
  market_dynamics: string
}

export interface TrendPoint {
  date: string
  sentiment: number
  volume: number
  top_themes: string[]
}

export interface MarketMap {
  id: string
  category: string
  generated_at: string
  competitive_snapshot: CompetitiveSnapshot
  trend_timeline: TrendPoint[]
}

export const CATEGORIES = [
  'ecommerce', 'brickmortar', 'fmcg', 'fashion', 'grocery',
  'electronics', 'ma', 'financial', 'consumer_trends', 'supply_chain',
  'regulatory', 'reports'
] as const

export type Category = typeof CATEGORIES[number]

export const CATEGORY_LABELS: Record<Category, string> = {
  ecommerce: 'E-Commerce',
  brickmortar: 'Brick & Mortar',
  fmcg: 'FMCG',
  fashion: 'Fashion',
  grocery: 'Grocery',
  electronics: 'Electronics',
  ma: 'M&A',
  financial: 'Financial',
  consumer_trends: 'Consumer Trends',
  supply_chain: 'Supply Chain',
  regulatory: 'Regulatory',
  reports: 'Reports'
}
