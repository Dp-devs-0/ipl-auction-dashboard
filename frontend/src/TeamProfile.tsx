import { useState, type CSSProperties } from 'react'
import { ArrowUpRight, Globe2, IndianRupee, Search, UserPlus, Users } from 'lucide-react'
import { demo, formatCrores, Portrait, teamColor } from './presentation'
import { earlierPlayers } from './rosters'
import type { Snapshot, Team } from './useAuction'

type Props = {
  data: Snapshot
  selected: Team
  onSelectTeam: (id: string) => void
  onCompare: () => void
}

export function Crest({ team }: { team: Team }) {
  if (demo) return null
  return <img data-club={team.shortName} alt="" src={'/logos/' + team.shortName.toLowerCase() + '.svg'} />
}

export function TeamProfile({ data, selected, onSelectTeam, onCompare }: Props) {
  const metrics = [
    { label: 'Remaining purse', value: formatCrores(selected.purseRemaining), Icon: IndianRupee },
    { label: 'Squad size', value: selected.totalPlayers + ' / 25', Icon: Users },
    { label: 'Overseas', value: selected.overseas + ' / 8', Icon: Globe2 },
    { label: 'New purchases', value: selected.playersBought, Icon: UserPlus },
  ]
  return (
    <section className="profile" data-team={selected.shortName} style={{ '--accent': teamColor(selected) } as CSSProperties}>
      <div className="teamChoices" role="group" aria-label="Select team">
        {data.teams.map((team) => (
          <button key={team.id} title={team.name} aria-pressed={team.id === selected.id}
            onClick={() => onSelectTeam(team.id)}>
            <Crest team={team} />
            {team.shortName}
          </button>
        ))}
      </div>

      <div className="teamBanner">
        <Crest team={selected} />
        <div>
          <b>Franchise profile　 /　 IPL {data.season}</b>
          <h1 aria-live="polite">{selected.name}</h1>
          <button onClick={onCompare}>Compare team purses <ArrowUpRight size={16} /></button>
        </div>
        <i aria-hidden="true">{selected.shortName}</i>
      </div>

      <dl className="teamMetrics">
        {metrics.map(({ label, value, Icon }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
            <Icon aria-hidden="true" />
          </div>
        ))}
      </dl>
      {/* A new team starts with a clear search and its complete squad. */}
      <SquadCards key={selected.id} data={data} team={selected} />
    </section>
  )
}

type Member = { name: string; role: string; bid: number | null }

function SquadCards({ data, team }: { data: Snapshot; team: Team }) {
  const [group, setGroup] = useState('Full squad')
  const [role, setRole] = useState('')
  const [search, setSearch] = useState('')
  const earlierCount = team.totalPlayers - team.playersBought
  const names = earlierPlayers[team.shortName] ?? []
  const matchesRoster = names.length === earlierCount
  const earlier: Member[] = matchesRoster
    ? names.map((name) => ({ name, role: 'Unlisted', bid: null }))
    : []
  const purchases: Member[] = []
  for (const player of data.players) {
    if (player.status === 'sold' && player.teamId === team.id) {
      purchases.push({ name: player.displayName, role: player.role, bid: player.winningBid })
    }
  }
  const squad = [...earlier, ...purchases]
  const groups: Record<string, Member[]> = {
    'Full squad': squad,
    'Auction buys': purchases,
    'Earlier squad': earlier,
  }
  const query = search.trim().toLowerCase()
  const visible = groups[group].filter((member) =>
    (!role || member.role === role) && member.name.toLowerCase().includes(query),
  )
  return (
    <>
      <div className="squadTools">
        <div role="group" aria-label="Squad view">
          {Object.entries(groups).map(([label, members]) => (
            <button key={label} aria-pressed={group === label}
              onClick={() => { setGroup(label); setRole('') }}>
              {label} <span>{members.length}</span>
            </button>
          ))}
        </div>
        <label>
          <Search size={16} />
          <input type="search" aria-label="Search squad" placeholder="Search squad"
            value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
        <select aria-label="Player role" value={role} onChange={(event) => setRole(event.target.value)}>
          <option value="">All roles</option>
          {[...new Set(groups[group].map((member) => member.role))].map((name) =>
            <option key={name}>{name}</option>
          )}
        </select>
      </div>
      {!matchesRoster && group !== 'Auction buys' && <p>Earlier names unavailable for this squad size.</p>}
      <span className="resultCount" role="status">{visible.length} players shown</span>
      <ul className="playerCards">
        {visible.map(({ name, role, bid }) => (
          <li key={name}>
            <div className="cardPhoto">
              <Portrait name={name} />
              <Crest team={team} />
            </div>
            <h3>{name}</h3>
            <p>{bid === null ? 'Earlier squad' : role + ' · ' + formatCrores(bid)}</p>
          </li>
        ))}
      </ul>
      {!visible.length && <p>No players match this selection.</p>}
    </>
  )
}
