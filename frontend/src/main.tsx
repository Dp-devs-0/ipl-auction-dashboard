import { Analytics } from './Analytics'
import { LeagueLogo } from './Logos'
import { useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { ChartColumn, LayoutGrid, Shield, Users } from 'lucide-react'
import '@fontsource-variable/manrope/index.css'
import '@fontsource/barlow-condensed/latin-700.css'
import './style.css'
import './centre.css'
import { useAuction } from './useAuction'

import { AuctionOverview } from './AuctionOverview'
import { PlayerResults } from './Players'
import { Franchises } from './Franchises'
import { demo } from './presentation'
const tabs = ['Overview', 'Players', 'Franchises', 'Analytics'] as const
type Tab = (typeof tabs)[number]
function App() {
  const auction = useAuction()
  const main = useRef<HTMLElement>(null)
  const snapshot = auction.archive?.snapshot
  const [tab, setTab] = useState<Tab>('Overview')
  const [team, setTeam] = useState('')
  function navigate(destination: Tab, id = '') {
    setTeam(id)
    setTab(destination)
    window.scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }
  const showTeam = (id: string) => navigate('Players', id)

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
        // Reset the table filters when a different team is selected.
        return (
          <PlayerResults
            key={team || 'all'}
            data={snapshot}
            initial={team}
            onSelectTeam={showTeam}
          />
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
            {[LayoutGrid, Users, Shield, ChartColumn].map((Icon, i) => (
              <button
                key={i}
                aria-current={tab === tabs[i] ? 'page' : undefined}
                onClick={() => navigate(tabs[i])}
              >
                <Icon size={17} />
                {tabs[i]}
              </button>
            ))}
          </nav>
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
