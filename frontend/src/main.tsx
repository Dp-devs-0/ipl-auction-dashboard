import {Analytics} from './Analytics'
import {earlierPlayers} from './rosters'
import {photos} from './photos'
import {LeagueLogo,OfficialTeam} from './Logos'
import {useState,useRef,type CSSProperties} from 'react'
import {createRoot} from 'react-dom/client'
import {ChartColumn,RefreshCw,ChevronRight,ChevronLeft,LayoutGrid,Search,Shield,Users} from 'lucide-react'
import '@fontsource-variable/manrope/index.css'
import '@fontsource/barlow-condensed/latin-700.css'
import './style.css'
import './centre.css'
import {useAuction,type Snapshot,type Team} from './useAuction'

const demo=import.meta.env.MODE==='demo'
const colors:Record<string,string>={CSK:'#ffd448',DC:'#4285ff',GT:'#8da4bc',KKR:'#a172d4',LSG:'#09b5e5',MI:'#207be0',PBKS:'#ff5361',RR:'#f05ba5',RCB:'#df303d',SRH:'#ff802b'}
const color=(t:Team)=>colors[t.shortName]
const cost=(n:number)=>'₹'+n.toFixed(2)+' Cr'
const tabs=['Overview','Players','Franchises','Analytics']
const statuses=['All','Sold','Unsold']
function Portrait({name}:{name:string}){
  const id=photos[name]
  const [failed,setFailed]=useState('')
  const initials=name.split(' ').map(word=>word[0]).slice(0,2).join('')
  return <span className="portrait" aria-hidden="true">
    {id&&failed!==id?<img src={'/players/'+id+(id.startsWith('c')?'.jpg':'.png')}
      alt="" loading="lazy" onError={()=>setFailed(id)}/>:initials}
  </span>
}
function Club({team:t}:{team:Team}){
  return <OfficialTeam name={t.name}/>
}
function Purses({data,choose,all=false,more}:{data:Snapshot,choose:(id:string)=>void,all?:boolean,more?:()=>void}){
  return <section className="panel purses"><div className="heading"><h2>{all?'Franchises':'Purse remaining'}</h2>
    {more&&<button className="link" onClick={more}>View all <ChevronRight size={15}/></button>}</div>
    <div className="clubs">{[...data.teams].sort((a,b)=>b.purseRemaining-a.purseRemaining).slice(0,all?10:5).map(t=>
    <button className="team" key={t.id} onClick={()=>choose(t.id)}>
      <div><Club team={t}/><strong>{cost(t.purseRemaining)}</strong></div>
      <div className="rail"><div style={{background:color(t),width:100*t.purseRemaining/t.purseTotal+'%'}}/></div>
      {all&&<small>{t.totalPlayers} in squad · View squad ↗</small>}
    </button>)}</div>
  </section>
}
function Results({data:d,initial='',choose,start='All'}:{choose:(id:string)=>void,data:Snapshot,initial?:string,start?:string}){
  const [status,setStatus]=useState(initial?'Sold':start)
  const [search,setSearch]=useState('')
  const [team,setTeam]=useState(initial)
  const [role,setRole]=useState('')
  const [page,setPage]=useState(0)
  const rows=d.players.filter(p=>
    (status==='All'||p.status===status.toLowerCase())&&(!team||team===p.teamId)&&(!role||role===p.role)&&
    p.displayName.toLowerCase().includes(search.toLowerCase().trim()))
    .sort((a,b)=>(a.serialNo??Infinity)-(b.serialNo??Infinity))
  const size=12
  const last=Math.max(0,Math.ceil(rows.length/size)-1)
  const current=Math.min(page,last)
  const selected=d.teams.find(t=>t.id===team)
  return <>
    {selected&&<Squad team={selected}/>}
    <section className="panel results">
    <div className="heading"><h2>{selected?'2027 auction buys':'Players'}</h2>
      <small role="status">{rows.length} results</small></div>
    <div className="filters" onChange={()=>setPage(0)}>
      <label><Search size={16}/><input type="search" placeholder="Search players" aria-label="Search players" value={search} onChange={e=>setSearch(e.target.value)}/></label>
      <select aria-label="Status" value={status} onChange={e=>{setStatus(e.target.value);setTeam('')}}>{statuses.map(s=><option key={s}>{s}</option>)}</select>
      <select aria-label="Role" value={role} onChange={e=>setRole(e.target.value)}><option value="">All roles</option>{Array.from(new Set(d.players.map(p=>p.role))).map(r=><option key={r}>{r}</option>)}</select>
      <select aria-label="Franchise" value={team} onChange={e=>{setTeam(e.target.value);if(e.target.value)setStatus('Sold')}}><option value="">All franchises</option>{d.teams.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select>
    </div>
    <div className="scroll"><table aria-label="Player results"><thead><tr><th>No.</th><th>Player</th><th>Franchise</th><th>Base price</th><th>Winning bid</th></tr></thead>
    <tbody>{rows.slice(current*size,(current+1)*size).map(p=>{
      const t=d.teams.find(t=>t.id===p.teamId)
      return <tr key={p.id}><td>{p.serialNo??'—'}</td><td><div className="playerLine"><Portrait name={p.displayName}/><div><b>{p.displayName}</b><small>{p.role}</small></div></div></td>
        <td>{t?<button className="teamLink" onClick={()=>choose(t.id)}><Club team={t}/></button>:<span className={'badge '+p.status.toUpperCase()}>{p.status.toLowerCase()}</span>}</td>
        <td>{cost(p.basePrice)}</td><td>{p.winningBid?cost(p.winningBid):'—'}</td></tr>
    })}</tbody></table></div>
    {!rows.length&&<p className="empty">No players match your filters.</p>}
    {rows.length>0&&<div className="pages"><button disabled={!current} aria-label="Previous page" onClick={()=>setPage(current-1)}><ChevronLeft/></button>Page {current+1} of {last+1}<button disabled={current>=last} aria-label="Next page" onClick={()=>setPage(current+1)}><ChevronRight/></button></div>}
  </section></>
}
function Squad({team}:{team:Team}){
  const earlier=team.totalPlayers-team.playersBought
  const names=earlierPlayers[team.shortName]??[]
  return <section className="panel squad">
    <div className="heading"><h2><Club team={team}/></h2><strong>{team.totalPlayers} players</strong></div>
    <div className="split"><span style={{width:100*earlier/team.totalPlayers+'%'}}/></div>
    <div className="breakdown"><b>{earlier} before auction</b><b>{team.playersBought} auction buys</b></div>
    <h3>Pre-auction squad</h3>
    {names.length===earlier?<><small>{demo?'Fictional pre-auction roster':'Retentions and trades'}</small>
      <ul className="roster">{names.map(name=><li className="playerLine" key={name}><Portrait name={name}/>{name}</li>)}</ul></>:
      <p>Earlier names unavailable for this squad size.</p>}
  </section>
}
const slots=(n:number,label='')=>n+' '+label+(n===1?'slot':'slots')
function Centre({data:d,choose,all,refresh,busy,checked}:{checked:string,all:()=>void,data:Snapshot,choose:(id:string)=>void,refresh:()=>void,busy:boolean}){
  const [metric,setMetric]=useState(0)
  const [view,setView]=useState(0)
  const [expand,setExpand]=useState(false)
  const sold=d.players.filter(p=>p.status==='sold')
  const stats=[
    ['Total spending',cost(sold.reduce((n,p)=>n+p.winningBid,0))],
    ['Players sold',sold.length],
    ['Combined remaining purse',cost(d.teams.reduce((n,t)=>n+t.purseRemaining,0))],
    ['Remaining squad slots',d.teams.reduce((n,t)=>n+25-t.totalPlayers,0)]
  ]
  const ranked=d.teams.map(t=>{
    const spent=sold.reduce((sum,p)=>sum+(p.teamId===t.id?p.winningBid:0),0)
    return {t,opening:t.purseRemaining+spent,value:[t.purseRemaining,spent,t.playersBought][metric]}
  }).sort((a,b)=>b.value-a.value)
  const sets=Array.from(new Set(d.players.map(p=>p.setNumber))).sort((a,b)=>(a??Infinity)-(b??Infinity))
  const top=[...sold].sort((a,b)=>b.winningBid-a.winningBid).slice(0,5)
  return <div className="centre panel">
    <div className="intro"><div><h1>IPL Auction Centre</h1><small>2027 season &middot; {d.auction.venue} &middot; {d.auction.status}</small></div>
      <button className="outline" disabled={busy} onClick={refresh}><RefreshCw size={14}/>{busy?'Loading':demo?'Simulate':'Refresh'}</button></div>
    <div className="source">{demo?<><b>Simulated demo</b> Fictional players and bids. Unofficial learning project.</>:<><b>Official auction snapshot</b> Saved {new Date(d.savedAt).toLocaleString('en-IN')}<span role="status">{checked&&!busy?'Checked '+checked:''}</span></>}</div>
    <section><h2>Select franchise</h2><div className="picker">
      <button onClick={all}>All teams</button>
      {d.teams.map(t=><button key={t.id} title={t.name} style={{"--club":color(t)} as CSSProperties} onClick={()=>choose(t.id)}><i style={{background:"var(--club)"}}/>{t.shortName}</button>)}
    </div></section>
    <div className="totals">{stats.map(([label,value])=><div key={label}><small>{label}</small><b>{value}</b></div>)}</div>
    <div className="columns">
      <section id="comparison" tabIndex={-1}><div className="compare"><h2>Team purse comparison</h2>
        <select aria-label="Compare teams by" value={metric} onChange={e=>setMetric(+e.target.value)}>
          {['Remaining purse','Auction spending','Players bought'].map((m,i)=><option key={m} value={i}>{m}</option>)}
        </select></div>
        {ranked.map(({t,value,opening})=><button key={t.id} className="rank team" title={t.name} onClick={()=>choose(t.id)}>
          <b>{t.shortName}</b><span className="bar"><span style={{background:color(t),width:100*value/(ranked[0].value||1)+'%'}}/></span>
          <strong>{metric===2?value:cost(value)} &rsaquo;</strong>
          <small>{slots(25-t.totalPlayers)} &middot; {slots(8-t.overseas,'overseas ')}</small><small>Opening {cost(opening)}</small>
        </button>)}
      </section>
      <div className="right">
        <section><div className="pills">{['Auction sets','Sold ('+sold.length+')','Unsold ('+(d.players.length-sold.length)+')'].map((v,i)=><button key={v} aria-pressed={view===i} onClick={()=>setView(i)}>{v}</button>)}</div>
          {view===0?<><h2>Auction progress</h2>
            {sets.slice(0,expand?sets.length:3).map(n=>{
              const group=d.players.filter(p=>p.setNumber===n)
              const count=group.filter(p=>p.status==='sold').length
              return <div className="setrow" key={n??'other'}><b>{n==null?'Unassigned':'Set '+n}</b><small>{count} sold &middot; {group.length-count} unsold</small></div>
            })}
            {sets.length>3&&<button className="outline wide" onClick={()=>setExpand(!expand)} aria-expanded={expand}>{expand?'Show fewer sets':'View all sets'}</button>}
            <h2>Upcoming sets</h2><small>Auction complete. No upcoming sets.</small>
          </>:<Results key={view} choose={choose} data={d} start={view===1?'Sold':'Unsold'}/>}
        </section>
        <section><h2>Top 5 biggest purchases</h2>
          {top.map((p,i)=>{
            const t=d.teams.find(t=>t.id===p.teamId)!
            return <button key={p.id} className="buy" onClick={()=>choose(t.id)}>
              <small>{i+1}</small><Portrait name={p.displayName}/><span><b>{p.displayName}</b><small>{t.shortName}</small></span><strong>{cost(p.winningBid)}</strong>
              <span className="bar"><span style={{background:color(t),width:100*p.winningBid/top[0].winningBid+'%'}}/></span>
            </button>
          })}
        </section>
      </div>
    </div>
    <section><button className="wide primary" disabled={busy} onClick={refresh}><RefreshCw size={15}/>{busy?'Loading':demo?'Simulate another auction':'Refresh auction data'}</button></section>
  </div>
}
function App(){
  const a=useAuction()
  const main=useRef<HTMLElement>(null)
  const d=a.archive?.snapshot
  const [tab,setTab]=useState(0)
  const [team,setTeam]=useState('')
  function navigate(i:number,id=''){setTeam(id);setTab(i);window.scrollTo(0,0);main.current?.focus({preventScroll:true})}
  return <>
    <a className="skip" href="#content">Skip to content</a>
    <header><div className="wrap top">
      <div className="brand"><LeagueLogo/>Auction Room</div>
      <nav aria-label="Auction views">{[LayoutGrid,Users,Shield,ChartColumn].map((Icon,i)=><button key={i} aria-current={tab===i?'page':undefined} onClick={()=>navigate(i)}><Icon size={17}/>{tabs[i]}</button>)}</nav>
    </div></header>
    <main className="wrap" ref={main} tabIndex={-1} id="content" aria-label={tabs[tab]}>
      {a.error&&<div className="alert" role="alert">{a.error} <button onClick={a.retry}>{d&&!demo?'Reload saved results':'Retry'}</button></div>}
      {d&&a.archive?<>
      {tab===0?<Centre all={()=>navigate(2)} checked={a.checked} data={d} choose={id=>navigate(1,id)} refresh={a.refresh} busy={a.busy}/>:
      tab===1?<Results choose={id=>navigate(1,id)} data={d} key={team||'all'} initial={team}/>:
      tab===3?<Analytics data={d} choose={id=>navigate(1,id)}/>:<Purses all data={d} choose={id=>navigate(1,id)}/>}</>:
      a.error?null:
      <section className="panel empty">{demo?'Loading the demo. The service may take a minute to wake up.':'Loading saved auction…'}</section>}
    </main>
  </>
}
createRoot(document.getElementById('root')!).render(<App/>)

