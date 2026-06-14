import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'RetailRadar — Consumer & Retail Intelligence',
  description: 'Daily news, market maps, and intelligence for retail and consumer industry professionals.'
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${inter.className} bg-gray-50 min-h-screen`}>
        <nav className="bg-white border-b border-gray-200 sticky top-0 z-10">
          <div className="max-w-6xl mx-auto px-6 py-3 flex items-center gap-8">
            <a href="/" className="text-lg font-bold text-blue-600 tracking-tight">
              RetailRadar
            </a>
            <div className="flex gap-6 text-sm">
              <a href="/" className="text-gray-600 hover:text-blue-600 transition-colors">Today</a>
              <a href="/feed" className="text-gray-600 hover:text-blue-600 transition-colors">Archive</a>
              <a href="/market-map/ecommerce" className="text-gray-600 hover:text-blue-600 transition-colors">
                Market Maps
              </a>
            </div>
          </div>
        </nav>
        <main className="max-w-6xl mx-auto px-6 py-8">{children}</main>
        <footer className="border-t border-gray-200 mt-16 py-6 text-center text-xs text-gray-400">
          RetailRadar — powered by Groq + Exa
        </footer>
      </body>
    </html>
  )
}
