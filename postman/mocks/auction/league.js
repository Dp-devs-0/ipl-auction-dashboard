// Fictional practice league. Integer prices are whole rupees.
const lakh = 100000;
const budget = 10000 * lakh;
const clubs = ['Amber Comets','Blue Kites','Coral Waves','Deccan Owls','Emerald Foxes',
  'Golden Lynx','Hill Falcons','Indigo Orcas','Jade Wolves','Kaveri Stags'];
const first = 'Aarav Dhruv Kabir Om Rohan Sahil Vivek Arjun Vihaan Nikhil Aditya Dev Ishaan Rahul Yash Manav'.split(' ');
const last = 'Joshi Mehra Kulkarni Nair Sen Reddy Batra Desai Roy Gill Shah Yadav Bose Saini Rao'.split(' ');

// Replay the same bidding decisions for every prefix of the auction.
function league(lot) {
  let seed = 2027;
  const pick = n => {
    seed = (Math.imul(1664525,seed) + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * n);
  };
  const teams = clubs.map((name,i)=>({
    id:'T'+(i+1), name, shortName:name.split(' ').map(w=>w[0]).join(''),
    purseTotal:budget, purseRemaining:budget, purseSpent:0, retainedSpent:0, playersBought:0
  }));
  const players = Array.from({length:240},(_,i)=>({
    id:'L'+(i+1), displayName:first[i%16]+' '+last[Math.floor(i/16)],
    role:['Batter','Bowler','All-rounder','Bowler','Wicketkeeper'][pick(5)],
    basePrice:[30,50,75,100,150,200][pick(6)]*lakh, status:'PENDING'
  }));
  for (const p of players.slice(0,lot)) {
    p.status = 'UNSOLD';
    if (pick(5) === 0) continue;
    const offers = teams.filter(t=>t.playersBought < 25 && t.purseRemaining >= p.basePrice)
      .map(team=>({team, limit:Math.min(team.purseRemaining,
        p.basePrice + (1 + pick(80)) * 10 * lakh)}))
      .sort((a,b)=>b.limit-a.limit).slice(0,10);
    // A subset of teams expresses interest. Bid until only one can continue.
    const interested = offers.filter(()=>pick(4)===0);
    if (!interested.length) continue;
    const {team,limit} = interested[0];
    const bid = interested.length === 1 ? p.basePrice : Math.min(limit,interested[1].limit+10*lakh);
    team.purseSpent += bid;
    team.purseRemaining -= bid;
    team.playersBought++;
    Object.assign(p,{status:'SOLD',soldTeam:{id:team.id},winningBid:bid});
  }
  const common = {competition:'Practice League',seasonYear:2027,
    lastUpdatedAt:new Date(Date.UTC(2027,1,1,10,lot)).toISOString()};
  const status = lot === 240 ? 'COMPLETED' : lot ? 'IN_PROGRESS' : 'UPCOMING';
  const list = (rows,key='players')=>({...common,auctionStatus:status,[key]:rows,
    meta:{page:1,total:rows.length,limit:240,totalPages:1}});
  const sold = players.filter(p=>p.status==='SOLD');
  return new Map([
    ['details',{...common,status,title:'Practice League 2027',venue:'Riverfront Hall',totalPursePerTeam:budget}],
    ['teams',list(teams,'teams')],['sold',list(sold)],
    ['sold?filter=top_buys',list([...sold].sort((a,b)=>b.winningBid-a.winningBid).slice(0,10))],
    ['unsold',list(players.filter(p=>p.status==='UNSOLD'))],
    ['to-be-auctioned',list(players.filter(p=>p.status==='PENDING'))]
  ]);
}
module.exports = league;
