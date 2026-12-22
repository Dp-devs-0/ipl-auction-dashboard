import type { ReactNode } from 'react'
import { formatCrores } from './presentation'
import type { Snapshot } from './useAuction'

type BannerProps = {
  data: Snapshot
  title: 'Player directory' | 'Auction analytics' | 'Team purses' | 'Auction overview'
  children?: ReactNode
}

export function PageBanner({ data, title, children }: BannerProps) {
  const sold = data.players.filter((player) => player.status === 'sold')
  const total = sold.reduce((sum, player) => sum + player.winningBid, 0)
  const remaining = data.teams.reduce((sum, team) => sum + team.purseRemaining, 0)
  const summaries = {
    'Player directory': [
      ['Listed', data.players.length],
      ['Sold', sold.length],
      ['Unsold', data.players.length - sold.length],
    ],
    'Auction analytics': [
      ['Total spent', formatCrores(total)],
      ['Average bid', sold.length ? formatCrores(total / sold.length) : '—'],
      ['Sale rate', ((100 * sold.length) / data.players.length).toFixed(1) + '%'],
    ],
    'Team purses': [
      ['Opening purse', formatCrores(total + remaining)],
      ['Spent', formatCrores(total)],
      ['Remaining', formatCrores(remaining)],
    ],
  }
  return (
    <div className="pageBanner">
      <div>
        <b>IPL {data.season}　 /　 {data.auction.venue}</b>
        <h1>{title}</h1>
      </div>
      {title === 'Auction overview' ? children : (
        <dl>
          {summaries[title].map(([label, value]) => (
            <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
          ))}
        </dl>
      )}
    </div>
  )
}
