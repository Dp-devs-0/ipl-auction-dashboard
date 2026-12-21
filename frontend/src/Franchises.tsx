import type { Snapshot } from './useAuction'
import { Club, formatCrores, teamColor } from './presentation'
export function Franchises({
  data,
  onSelectTeam,
}: {
  data: Snapshot
  onSelectTeam: (id: string) => void
}) {
  const teamsByPurse = [...data.teams].sort((a, b) => b.purseRemaining - a.purseRemaining)
  return (
    <section className="panel purses">
      <div className="heading">
        <h2>Franchises</h2>
      </div>
      <div className="clubs">
        {teamsByPurse.map((franchise) => (
          <button className="team" key={franchise.id} onClick={() => onSelectTeam(franchise.id)}>
            <div>
              <Club team={franchise} />
              <strong>{formatCrores(franchise.purseRemaining)}</strong>
            </div>
            <div className="rail">
              <div
                style={{
                  background: teamColor(franchise),
                  width: (100 * franchise.purseRemaining) / franchise.purseTotal + '%',
                }}
              />
            </div>
            <small>{franchise.totalPlayers} in squad · View squad ↗</small>
          </button>
        ))}
      </div>
    </section>
  )
}
