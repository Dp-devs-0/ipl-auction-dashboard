const clubs = {
  csk: 'Chennai Super Kings',
  dc: 'Delhi Capitals',
  gt: 'Gujarat Titans',
  kkr: 'Kolkata Knight Riders',
  lsg: 'Lucknow Super Giants',
  mi: 'Mumbai Indians',
  pbks: 'Punjab Kings',
  rr: 'Rajasthan Royals',
  rcb: 'Royal Challengers Bengaluru',
  srh: 'Sunrisers Hyderabad',
}
export function LeagueLogo() {
  return <img className="leagueLogo" src="/logos/ipl.png" alt="TATA IPL" />
}
export function TeamStrip() {
  return (
    <div className="crestStrip" aria-label="IPL franchises">
      {Object.entries(clubs).map(([code, name]) => (
        <img key={code} src={'/logos/' + code + '.svg'} alt={name} title={name} />
      ))}
    </div>
  )
}
export function OfficialTeam({ name }: { name: string }) {
  const clean = (s: string) =>
    s
      .toLowerCase()
      .replace('bangalore', 'bengaluru')
      .replace(/[^a-z]/g, '')
  const code = Object.entries(clubs).find(([id, label]) =>
    [id, clean(label)].includes(clean(name)),
  )?.[0]
  return (
    <span className="club">
      {code && <img className="crest" src={'/logos/' + code + '.svg'} alt="" />}
      {name}
    </span>
  )
}
