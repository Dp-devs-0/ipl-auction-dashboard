import { Analytics } from './Analytics'
import { LeagueLogo } from './Logos'
import { useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { PageBanner } from './PageBanner'
import '@fontsource-variable/manrope/index.css'
import '@fontsource/barlow-condensed/latin-700.css'
import './style.css'
import './centre.css'
import './team-profile.css'
import { TeamProfile } from './TeamProfile'
import { useAuction } from './useAuction'

import { AuctionOverview } from './AuctionOverview'
import { PlayerResults } from './Players'
import { Franchises } from './Franchises'
import { demo } from './presentation'
const tabs = ['Overview', 'Teams', 'Players', 'Analytics'] as const
type Tab = (typeof tabs)[number] | 'Franchises'
function App() {
  const auction = useAuction()
  const main = useRef<HTMLElement>(null)
  const snapshot = auction.archive?.snapshot
  const [tab, setTab] = useState<Tab>('Teams')
  const [team, setTeam] = useState('')
  function navigate(destination: Tab, id = team) {
    setTeam(id)
    setTab(destination)
    window.scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }
  const showTeam = (id: string) => navigate('Teams', id)

  function renderView() {
    if (!snapshot) {
      if (auction.error) return null
      return (
        <section className="panel empty">
          {demo
            ? 'Loading the demo. The service may take a minute to wake up.'
            : 'Loading saved auction...'}
        </section>
      )
    }

    switch (tab) {
      case 'Teams': {
        const selected = snapshot.teams.find((item) => item.id === team)
          ?? snapshot.teams.find((item) => item.shortName === 'CSK')
          ?? snapshot.teams[0]
        return (
          <TeamProfile
            data={snapshot}
            selected={selected}
            onSelectTeam={setTeam}
            onCompare={() => navigate('Franchises')}
          />
        )
      }
      case 'Overview':
        return (
          <AuctionOverview
            data={snapshot}
            onViewTeams={() => navigate('Franchises')}
            checked={auction.checked}
            onSelectTeam={showTeam}
            refresh={auction.refresh}
            busy={auction.busy}
          />
        )
      case 'Players':
        return (
          <>
            <PageBanner title="Player directory" data={snapshot} />
            <PlayerResults data={snapshot} onSelectTeam={showTeam} />
          </>
        )
      case 'Franchises':
        return <Franchises data={snapshot} onSelectTeam={showTeam} />
      case 'Analytics':
        return <Analytics data={snapshot} choose={showTeam} />
    }
  }

  return (
    <>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <header>
        <div className="wrap top">
          <div className="brand">
            <LeagueLogo />
            Auction Room
          </div>
          <nav aria-label="Auction views">
            {tabs.map((label) => (
              <button
                key={label}
                aria-current={(tab === 'Franchises' ? 'Teams' : tab) === label ? 'page' : undefined}
                onClick={() => navigate(label)}
              >
                {label}
              </button>
            ))}
          </nav>
          {snapshot && (
            <div className="season">
              IPL {snapshot.season}
              <span>{demo ? 'Simulation' : snapshot.auction.status}</span>
            </div>
          )}
        </div>
      </header>
      <main className="wrap" ref={main} tabIndex={-1} id="content" aria-label={tab}>
        {auction.error && (
          <div className="alert" role="alert">
            {auction.error}{' '}
            <button onClick={auction.retry}>
              {snapshot && !demo ? 'Reload saved results' : 'Retry'}
            </button>
          </div>
        )}
        {renderView()}
      </main>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
