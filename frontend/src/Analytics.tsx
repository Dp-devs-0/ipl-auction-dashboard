import { useState } from 'react'
import { teamColor } from './presentation'
import { PageBanner } from './PageBanner'
import { OfficialTeam } from './Logos'
import type { Snapshot } from './useAuction'

const money = (lakhs: number) => '₹' + (lakhs / 100).toFixed(2) + ' Cr'
const metrics = ['Auction spend', 'Purchases', 'Purse left']

export function Analytics({ data, choose }: { data: Snapshot; choose: (id: string) => void }) {
  const [metric, setMetric] = useState(0)
  const sales = data.players.filter((p) => p.status === 'sold')
  const teams = data.teams
    .map((team) => {
      const buys = sales.filter((p) => p.teamId === team.id)
      const spend = buys.reduce((sum, p) => sum + Math.round(p.winningBid * 100), 0)
      return { ...team, value: [spend, buys.length, Math.round(team.purseRemaining * 100)][metric] }
    })
    .sort((a, b) => b.value - a.value)
  const salePercent = 100 * sales.length / data.players.length
  const maximum = teams[0]?.value || 1
  const roles = Array.from(new Set(data.players.map((p) => p.role)), (role) => {
    const total = data.players.filter((p) => p.role === role).length
    const sold = sales.filter((p) => p.role === role).length
    return { role, total, sold, rate: sold / total }
  }).sort((a, b) => b.rate - a.rate)
  return (
    <>
      <PageBanner title="Auction analytics" data={data} />
      <div className="grid insights">
        <section className="panel">
          <div className="heading">
            <h2>Franchise rankings</h2>
          </div>
          <div className="switch" role="group" aria-label="Rank franchises by">
            {metrics.map((name, i) => (
              <button key={name} aria-pressed={i === metric} onClick={() => setMetric(i)}>
                {name}
              </button>
            ))}
          </div>
          <p>Spend excludes retention costs. Select a franchise to see its squad.</p>
          <ol aria-label={metrics[metric]}>
            {teams.map((t) => (
              <li key={t.id}>
                <button onClick={() => choose(t.id)}>
                  <OfficialTeam name={t.name} />
                  <strong>{metric === 1 ? t.value : money(t.value)}</strong>
                  <span className="track" aria-hidden="true">
                    <span style={{ background: teamColor(t), width: (100 * t.value) / maximum + '%' }} />
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>
        <section className="panel">
          <div className="heading">
            <h2>Sale rate by role</h2>
          </div>
          <p>Share of listed players sold in each role. A full bar represents 100%.</p>
          <div className="saleSummary">
            <div className="saleRing" style={{ background: 'conic-gradient(#2356cc ' + salePercent + '%, #e3eafa 0)' }}>
              <b>{sales.length}<small>sold</small></b>
            </div>
            <div>
              <b>{data.players.length} listed players</b>
              <p>{data.players.length - sales.length} unsold</p>
            </div>
          </div>
          <ul>
            {roles.map((r) => (
              <li key={r.role}>
                <b>{r.role}</b>
                <strong>{(100 * r.rate).toFixed(1)}%</strong>
                <span className="track" aria-hidden="true">
                  <span style={{ width: 100 * r.rate + '%' }} />
                </span>
                <small>
                  {r.sold} sold of {r.total} listed
                </small>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}
