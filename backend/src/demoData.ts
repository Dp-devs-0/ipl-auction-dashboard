const clubs = ['Chennai Super Kings','Delhi Capitals','Gujarat Titans','Kolkata Knight Riders',
  'Lucknow Super Giants','Mumbai Indians','Punjab Kings','Rajasthan Royals',
  'Royal Challengers Bengaluru','Sunrisers Hyderabad']
const codes = ['CSK','DC','GT','KKR','LSG','MI','PBKS','RR','RCB','SRH']
const first='Ari Bela Cyrus Dara Ezra Finn Gia Hari Ivo Jai Kian Leo Mira Nico Omi Pia Ravi Sam Tara Uma'.split(' ')
const last='Vale Moss North River Brook Sage Pike Fern Steel Gale Snow West Ray Lake Ash Frost Birch Rush Stone Finch'.split(' ')
export function playerName(i:number){return first[i%20]+' '+last[Math.floor(i/20)]}

export function makeRound(round:number){
  const players=Array.from({length:180},(_,i)=>{
    const team=(i+round)%10
    const sold=i<60+(round%5)*4
    return {id:String(i),displayName:playerName(i),serialNo:i+1,setNumber:1+Math.floor(i/10),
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
  return {...snapshot,source:"simulation" as const,round}
}
