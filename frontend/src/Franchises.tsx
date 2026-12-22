import type { Snapshot } from './useAuction'
import { Club, formatCrores, teamColor } from './presentation'
import { PageBanner } from './PageBanner'

export function Franchises({
  data,
  onSelectTeam,
}: {
  data: Snapshot
  onSelectTeam: (id: string) => void
}) {
  const teams = [...data.teams].sort((a, b) => b.purseRemaining - a.purseRemaining)
  return (
    <>
      <PageBanner title="Team purses" data={data} />
      <section className="purses">
        <h2>Remaining purse by franchise</h2>
        <p>Each bar shows the share of the opening auction purse left after purchases.</p>
        <div className="clubs">
          {teams.map((team) => {
            const spent = data.players.reduce((sum, player) =>
              player.status === 'sold' && player.teamId === team.id
                ? sum + player.winningBid
                : sum, 0)
            const opening = team.purseRemaining + spent
            const percent = opening ? 100 * team.purseRemaining / opening : 0
            return (
              <button className="team panel" key={team.id} onClick={() => onSelectTeam(team.id)}>
                <div>
                  <Club team={team} />
                  <strong>{formatCrores(team.purseRemaining)}</strong>
                </div>
                <div className="rail">
                  <div style={{ background: teamColor(team), width: percent + '%' }} />
                </div>
                <div>
                  <small>Opening {formatCrores(opening)}</small>
                  <small>{team.totalPlayers} players · View squad ↗</small>
                </div>
              </button>
            )
          })}
        </div>
      </section>
    </>
  )
}
