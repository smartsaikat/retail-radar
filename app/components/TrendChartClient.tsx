'use client'
import dynamic from 'next/dynamic'
import type { TrendPoint } from '@/lib/types'

const TrendChart = dynamic(() => import('./TrendChart'), { ssr: false })

interface Props {
  data: TrendPoint[]
  title?: string
}

export default function TrendChartClient(props: Props) {
  return <TrendChart {...props} />
}
