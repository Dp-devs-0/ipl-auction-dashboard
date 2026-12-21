import { useState } from 'react'
import type { Snapshot, Team } from './useAuction'
import { demo, formatCrores, Portrait, Club } from './presentation'
import { ChevronRight, ChevronLeft, Search } from 'lucide-react'
import { earlierPlayers } from './rosters'
const statuses = ['All', 'Sold', 'Unsold']
export function PlayerResults({
  data: snapshot,
  initial = '',
  onSelectTeam,
  start = 'All',
}: {
  onSelectTeam: (id: string) => void
  data: Snapshot
  initial?: string
  start?: string
}) {
  const [status, setStatus] = useState(initial ? 'Sold' : start)
  const [search, setSearch] = useState('')
  const [team, setTeam] = useState(initial)
  const [role, setRole] = useState('')
  const [page, setPage] = useState(0)
  const searchTerm = search.toLowerCase().trim()
  const rows = snapshot.players
    .filter(
      (player) =>
        (status === 'All' || player.status === status.toLowerCase()) &&
        (!team || team === player.teamId) &&
        (!role || role === player.role) &&
        player.displayName.toLowerCase().includes(searchTerm),
    )
    .sort((a, b) => (a.serialNo ?? Infinity) - (b.serialNo ?? Infinity))
  const pageSize = 12
  const lastPage = Math.max(0, Math.ceil(rows.length / pageSize) - 1)
  const currentPage = Math.min(page, lastPage)
  const selected = snapshot.teams.find((franchise) => franchise.id === team)
  return (
    <>
      {selected && <Squad team={selected} />}
      <section className="panel results">
        <div className="heading">
          <h2>{selected ? '2027 auction buys' : 'Players'}</h2>
          <small role="status">{rows.length} results</small>
        </div>
        <div className="filters" onChange={() => setPage(0)}>
          <label>
            <Search size={16} />
            <input
              type="search"
              placeholder="Search players"
              aria-label="Search players"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <select
            aria-label="Status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value)
              setTeam('')
            }}
          >
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">All roles</option>
            {Array.from(new Set(snapshot.players.map((player) => player.role))).map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
          <select
            aria-label="Franchise"
            value={team}
            onChange={(e) => {
              setTeam(e.target.value)
              if (e.target.value) setStatus('Sold')
            }}
          >
            <option value="">All franchises</option>
            {snapshot.teams.map((franchise) => (
              <option key={franchise.id} value={franchise.id}>
                {franchise.name}
              </option>
            ))}
          </select>
        </div>
        <div className="scroll">
          <table aria-label="Player results">
            <thead>
              <tr>
                <th>No.</th>
                <th>Player</th>
                <th>Franchise</th>
                <th>Base price</th>
                <th>Winning bid</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(currentPage * pageSize, (currentPage + 1) * pageSize).map((player) => {
                const franchise = snapshot.teams.find((franchise) => franchise.id === player.teamId)
                return (
                  <tr key={player.id}>
                    <td>{player.serialNo ?? '—'}</td>
                    <td>
                      <div className="playerLine">
                        <Portrait name={player.displayName} />
                        <div>
                          <b>{player.displayName}</b>
                          <small>{player.role}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      {franchise ? (
                        <button className="teamLink" onClick={() => onSelectTeam(franchise.id)}>
                          <Club team={franchise} />
                        </button>
                      ) : (
                        <span className={'badge ' + player.status.toUpperCase()}>
                          {player.status.toLowerCase()}
                        </span>
                      )}
                    </td>
                    <td>{formatCrores(player.basePrice)}</td>
                    <td>{player.winningBid ? formatCrores(player.winningBid) : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {!rows.length && <p className="empty">No players match your filters.</p>}
        {rows.length > 0 && (
          <div className="pages">
            <button
              disabled={!currentPage}
              aria-label="Previous page"
              onClick={() => setPage(currentPage - 1)}
            >
              <ChevronLeft />
            </button>
            Page {currentPage + 1} of {lastPage + 1}
            <button
              disabled={currentPage >= lastPage}
              aria-label="Next page"
              onClick={() => setPage(currentPage + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        )}
      </section>
    </>
  )
}
function Squad({ team }: { team: Team }) {
  const earlier = team.totalPlayers - team.playersBought
  const names = earlierPlayers[team.shortName] ?? []
  return (
    <section className="panel squad">
      <div className="heading">
        <h2>
          <Club team={team} />
        </h2>
        <strong>{team.totalPlayers} players</strong>
      </div>
      <div className="split">
        <span style={{ width: (100 * earlier) / team.totalPlayers + '%' }} />
      </div>
      <div className="breakdown">
        <b>{earlier} before auction</b>
        <b>{team.playersBought} auction buys</b>
      </div>
      <h3>Pre-auction squad</h3>
      {names.length === earlier ? (
        <>
          <small>{demo ? 'Fictional pre-auction roster' : 'Retentions and trades'}</small>
          <ul className="roster">
            {names.map((name) => (
              <li className="playerLine" key={name}>
                <Portrait name={name} />
                {name}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>Earlier names unavailable for this squad size.</p>
      )}
    </section>
  )
}
