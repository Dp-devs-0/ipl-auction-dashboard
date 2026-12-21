import {useState} from 'react'

// Standalone Pages entry. No network client or private data imports.
const clubs = ['Chennai Super Kings','Delhi Capitals','Gujarat Titans','Kolkata Knight Riders',
  'Lucknow Super Giants','Mumbai Indians','Punjab Kings','Rajasthan Royals',
  'Royal Challengers Bengaluru','Sunrisers Hyderabad']
const codes = ['CSK','DC','GT','KKR','LSG','MI','PBKS','RR','RCB','SRH']
const first='Ari Bela Cyrus Dara Ezra Finn Gia Hari Ivo Jai Kian Leo Mira Nico Omi Pia Ravi Sam Tara Uma'.split(' ')
const last='Vale Moss North River Brook Sage Pike Fern Steel Gale Snow West Ray Lake Ash Frost Birch Rush Stone Finch'.split(' ')
function name(i:number){return first[i%20]+' '+last[Math.floor(i/20)]}
export const photos:Record<string,string>={}
export const earlierPlayers=Object.fromEntries(codes.map((c,i)=>[c,Array.from({length:15},(_,j)=>name(200+i*15+j))]))
export function LeagueLogo(){return <span aria-hidden="true">🏏</span>}
export function OfficialTeam({name}:{name:string}){return <span className="club">{name}</span>}

export function useAuction(){
  const [round,setRound]=useState(0)
  const players=Array.from({length:180},(_,i)=>{
    const team=(i+round)%10
    const sold=i<60+(round%5)*4
    return {id:String(i),displayName:name(i),serialNo:i+1,setNumber:1+Math.floor(i/10),
      role:['Batter','Bowler','Wicketkeeper','All-rounder'][(i*7+Math.floor(i/10))%4],
      basePrice:0.3,status:sold?'sold':'unsold',teamId:sold?codes[team]:null,
      winningBid:sold?(50+((i*137+round*53)%775))/100:null}
  })
  const teams=clubs.map((name,i)=>{
    const id=codes[i], buys=players.filter(p=>p.teamId===id)
    const spent=buys.reduce((s,p)=>s+(p.winningBid??0),0)
    return {id,name,shortName:id,playersBought:buys.length,totalPlayers:15+buys.length,
      overseas:4+i%5,purseTotal:130,purseRemaining:60+i-spent}
  })
  const snapshot={players,teams,season:2027,auction:{venue:'Practice auction',status:'completed'}}
  return {archive:{snapshot},busy:false,error:'',checked:'',refresh:()=>setRound(n=>(n+1)%10)}
}
