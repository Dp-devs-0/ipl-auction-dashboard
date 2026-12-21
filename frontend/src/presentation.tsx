import { useState } from 'react'
import { photos } from './photos'
import { OfficialTeam } from './Logos'
import type { Team } from './useAuction'
export const demo = import.meta.env.MODE === 'demo'
const colors: Record<string, string> = {
  CSK: '#ffd448',
  DC: '#4285ff',
  GT: '#8da4bc',
  KKR: '#a172d4',
  LSG: '#09b5e5',
  MI: '#207be0',
  PBKS: '#ff5361',
  RR: '#f05ba5',
  RCB: '#df303d',
  SRH: '#ff802b',
}
export const teamColor = (t: Team) => colors[t.shortName]
export const formatCrores = (n: number) => '₹' + n.toFixed(2) + ' Cr'
export function Portrait({ name }: { name: string }) {
  const id = photos[name]
  const [failed, setFailed] = useState('')
  const initials = name
    .split(' ')
    .map((word) => word[0])
    .slice(0, 2)
    .join('')
  return (
    <span className="portrait" aria-hidden="true">
      {id && failed !== id ? (
        <img
          src={'/players/' + id + (id.startsWith('c') ? '.jpg' : '.png')}
          alt=""
          loading="lazy"
          onError={() => setFailed(id)}
        />
      ) : (
        initials
      )}
    </span>
  )
}
export function Club({ team: t }: { team: Team }) {
  return <OfficialTeam name={t.name} />
}
