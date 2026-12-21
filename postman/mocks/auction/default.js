// Synthetic read-only scenarios. No network client or upstream.
const http = require('node:http');
const prefix = '/api/bff/auction/2027/';
const teams = [
  {id:'A', name:'Amber Comets', shortName:'AC'},
  {id:'B', name:'Blue Kites', shortName:'BK'}
];
const budget = 10000000;
const money = n => 'INR ' + n.toLocaleString('en-IN');

function snapshot(after) {
  const data = {competition:'Practice League', seasonYear:2027,
    lastUpdatedAt: after ? '2027-01-01T10:01:00Z' : '2027-01-01T10:00:00Z'};
  const details = {...data, id:'demo', title:'Practice Auction', status:'IN_PROGRESS',
    venue:'Demo Hall', auctionDate:'2027-01-01', auctionTime:'10:00:00Z',
    totalPursePerTeam:budget, totalPursePerTeamDisplay:money(budget)};
  const players = ['One','Two','Three','Four','Five'].map((label,i)=>({
    id:'P'+(i+1), displayName:'Demo Player '+label, nationality:'India',
    isOverseas:false, role:i%2?'Bowler':'Batter', capped:false, basePrice:500000,
    basePriceDisplay:money(500000), status:i===2?'UNSOLD':'PENDING',
    rtmUsed:false, age:23+i, setNumber:1, serialNo:i+1, setNo:1, lotNo:i+1
  }));
  function sell(index,team,bid) {
    Object.assign(players[index],{status:'SOLD', team, soldTeam:team,
      winningBid:bid, winningBidDisplay:money(bid), squadStatus:'BOUGHT'});
  }
  sell(0,teams[0],1000000);
  sell(1,teams[1],2000000);
  if(after) sell(3,teams[0],3000000);
  const sold = players.filter(p=>p.status==='SOLD');
  const standings = teams.map(t=>{
    const bought = sold.filter(p=>p.soldTeam.id===t.id);
    const spent = bought.reduce((sum,p)=>sum+p.winningBid,0);
    return {...t,purseTotal:budget,purseTotalDisplay:money(budget),
      purseSpent:spent,purseSpentDisplay:money(spent),retainedSpent:0,
      purseRemaining:budget-spent,purseRemainingDisplay:money(budget-spent),
      totalPlayers:bought.length,playersBought:bought.length,capped:0,
      uncapped:bought.length,overseas:0};
  });
  function list(rows,key='players') {
    return {...data,auctionStatus:details.status,[key]:rows,
      meta:{total:rows.length,page:1,limit:10,totalPages:1}};
  }
  return new Map([
    ['details',details],['teams',list(standings,'teams')],['sold',list(sold)],
    ['sold?filter=top_buys',list([...sold].sort((a,b)=>b.winningBid-a.winningBid).slice(0,1))],
    ['unsold',list(players.filter(p=>p.status==='UNSOLD'))],
    ['to-be-auctioned',list(players.filter(p=>p.status==='PENDING'))]
  ]);
}
const server = http.createServer((req,res)=>{
  const scenario=req.headers['x-demo-scenario'] || 'before';
  function reply(status,data,message) {
    res.writeHead(status,{'Content-Type':'application/json','X-Data-Source':'synthetic',
      'Cache-Control':'no-store',...(status===429?{'Retry-After':'60'}:{})});
    res.end(JSON.stringify({status,data,error:message?{message}:{}}));
  }
  if(req.method!=='GET') return reply(405,null,'GET only');
  const lot = /^lot-(0|[1-9]\d{0,2})$/.exec(scenario);
  if(lot ? Number(lot[1])>240 : !['before','after','limited'].includes(scenario)) return reply(400,null,'Unknown scenario');
  const data = lot ? require('./league.js')(Number(lot[1])) : snapshot(scenario==='after');
  const result=req.url.startsWith(prefix) && data.get(req.url.slice(prefix.length));
  if(!result) return reply(404,null,'Unknown mock route');
  if(scenario==='limited') return reply(429,null,'Synthetic rate limit');
  reply(200,result);
});
server.listen(Number(process.env.PORT || 4617),'127.0.0.1');
module.exports=server;
