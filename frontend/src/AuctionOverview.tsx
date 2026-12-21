import { useState } from 'react'
import type { Snapshot } from './useAuction'
import { demo, formatCrores, teamColor, Portrait } from './presentation'
import { PlayerResults } from './Players'
import { RefreshCw } from 'lucide-react'
import type { CSSProperties } from 'react'
const MAX_SQUAD_SIZE = 25
const MAX_OVERSEAS_PLAYERS = 8
const slots = (n: number, label = '') => n + ' ' + label + (n === 1 ? 'slot' : 'slots')
export function AuctionOverview({
  data: snapshot,
  onSelectTeam,
  onViewTeams,
  refresh,
  busy,
  checked,
}: {
  checked: string
  onViewTeams: () => void
  data: Snapshot
  onSelectTeam: (id: string) => void
  refresh: () => void
  busy: boolean
}) {
  const [rankingMetric, setRankingMetric] = useState(0)
  const [activePanel, setActivePanel] = useState(0)
  const [showAllSets, setShowAllSets] = useState(false)
  // Only new auction purchases count toward spending. Retention costs are already deducted.
  const sold = snapshot.players.filter((player) => player.status === 'sold')
  const stats = [
    ['Total spending', formatCrores(sold.reduce((n, player) => n + player.winningBid, 0))],
    ['Players sold', sold.length],
    [
      'Combined remaining purse',
      formatCrores(snapshot.teams.reduce((n, franchise) => n + franchise.purseRemaining, 0)),
    ],
    [
      'Remaining squad slots',
      snapshot.teams.reduce((n, franchise) => n + MAX_SQUAD_SIZE - franchise.totalPlayers, 0),
    ],
  ]
  const rankedTeams = snapshot.teams
    .map((franchise) => {
      const spent = sold.reduce(
        (sum, player) => sum + (player.teamId === franchise.id ? player.winningBid : 0),
        0,
      )
      return {
        franchise,
        opening: franchise.purseRemaining + spent,
        value: [franchise.purseRemaining, spent, franchise.playersBought][rankingMetric],
      }
    })
    .sort((a, b) => b.value - a.value)
  const sets = Array.from(new Set(snapshot.players.map((player) => player.setNumber))).sort(
    (a, b) => (a ?? Infinity) - (b ?? Infinity),
  )
  const topPurchases = [...sold].sort((a, b) => b.winningBid - a.winningBid).slice(0, 5)
  return (
    <div className="centre panel">
      <div className="intro">
        <div>
          <h1>IPL Auction Centre</h1>
          <small>
            2027 season &middot; {snapshot.auction.venue} &middot; {snapshot.auction.status}
          </small>
        </div>
        <button className="outline" disabled={busy} onClick={refresh}>
          <RefreshCw size={14} />
          {busy ? 'Loading' : demo ? 'Simulate' : 'Refresh'}
        </button>
      </div>
      <div className="source">
        {demo ? (
          <>
            <b>Simulated demo</b> Fictional players and bids. Unofficial learning project.
          </>
        ) : (
          <>
            <b>Official auction snapshot</b> Saved{' '}
            {new Date(snapshot.savedAt).toLocaleString('en-IN')}
            <span role="status">{checked && !busy ? 'Checked ' + checked : ''}</span>
          </>
        )}
      </div>
      <section>
        <h2>Select franchise</h2>
        <div className="picker">
          <button onClick={onViewTeams}>All teams</button>
          {snapshot.teams.map((franchise) => (
            <button
              key={franchise.id}
              title={franchise.name}
              style={{ '--club': teamColor(franchise) } as CSSProperties}
              onClick={() => onSelectTeam(franchise.id)}
            >
              <i style={{ background: 'var(--club)' }} />
              {franchise.shortName}
            </button>
          ))}
        </div>
      </section>
      <div className="totals">
        {stats.map(([label, value]) => (
          <div key={label}>
            <small>{label}</small>
            <b>{value}</b>
          </div>
        ))}
      </div>
      <div className="columns">
        <section id="comparison" tabIndex={-1}>
          <div className="compare">
            <h2>Team purse comparison</h2>
            <select
              aria-label="Compare teams by"
              value={rankingMetric}
              onChange={(e) => setRankingMetric(+e.target.value)}
            >
              {['Remaining purse', 'Auction spending', 'Players bought'].map((m, i) => (
                <option key={m} value={i}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          {rankedTeams.map(({ franchise, value, opening }) => (
            <button
              key={franchise.id}
              className="rank team"
              title={franchise.name}
              onClick={() => onSelectTeam(franchise.id)}
            >
              <b>{franchise.shortName}</b>
              <span className="bar">
                <span
                  style={{
                    background: teamColor(franchise),
                    width: (100 * value) / (rankedTeams[0].value || 1) + '%',
                  }}
                />
              </span>
              <strong>{rankingMetric === 2 ? value : formatCrores(value)} &rsaquo;</strong>
              <small>
                {slots(MAX_SQUAD_SIZE - franchise.totalPlayers)} &middot;{' '}
                {slots(MAX_OVERSEAS_PLAYERS - franchise.overseas, 'overseas ')}
              </small>
              <small>Opening {formatCrores(opening)}</small>
            </button>
          ))}
        </section>
        <div className="right">
          <section>
            <div className="pills">
              {[
                'Auction sets',
                'Sold (' + sold.length + ')',
                'Unsold (' + (snapshot.players.length - sold.length) + ')',
              ].map((v, i) => (
                <button key={v} aria-pressed={activePanel === i} onClick={() => setActivePanel(i)}>
                  {v}
                </button>
              ))}
            </div>
            {activePanel === 0 ? (
              <>
                <h2>Auction progress</h2>
                {sets.slice(0, showAllSets ? sets.length : 3).map((n) => {
                  const group = snapshot.players.filter((player) => player.setNumber === n)
                  const count = group.filter((player) => player.status === 'sold').length
                  return (
                    <div className="setrow" key={n ?? 'other'}>
                      <b>{n == null ? 'Unassigned' : 'Set ' + n}</b>
                      <small>
                        {count} sold &middot; {group.length - count} unsold
                      </small>
                    </div>
                  )
                })}
                {sets.length > 3 && (
                  <button
                    className="outline wide"
                    onClick={() => setShowAllSets(!showAllSets)}
                    aria-expanded={showAllSets}
                  >
                    {showAllSets ? 'Show fewer sets' : 'View all sets'}
                  </button>
                )}
                <h2>Upcoming sets</h2>
                <small>Auction complete. No upcoming sets.</small>
              </>
            ) : (
              <PlayerResults
                key={activePanel}
                onSelectTeam={onSelectTeam}
                data={snapshot}
                start={activePanel === 1 ? 'Sold' : 'Unsold'}
              />
            )}
          </section>
          <section>
            <h2>Top 5 biggest purchases</h2>
            {topPurchases.map((player, i) => {
              const franchise = snapshot.teams.find((franchise) => franchise.id === player.teamId)!
              return (
                <button key={player.id} className="buy" onClick={() => onSelectTeam(franchise.id)}>
                  <small>{i + 1}</small>
                  <Portrait name={player.displayName} />
                  <span>
                    <b>{player.displayName}</b>
                    <small>{franchise.shortName}</small>
                  </span>
                  <strong>{formatCrores(player.winningBid)}</strong>
                  <span className="bar">
                    <span
                      style={{
                        background: teamColor(franchise),
                        width: (100 * player.winningBid) / topPurchases[0].winningBid + '%',
                      }}
                    />
                  </span>
                </button>
              )
            })}
          </section>
        </div>
      </div>
      <section>
        <button className="wide primary" disabled={busy} onClick={refresh}>
          <RefreshCw size={15} />
          {busy ? 'Loading' : demo ? 'Simulate another auction' : 'Refresh auction data'}
        </button>
      </section>
    </div>
  )
}
