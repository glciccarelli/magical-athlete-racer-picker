// ---------- Lógica pura (sin DOM) ----------
export function defaultState(){
  return {phase:'setup',
    setup:{count:4,names:[],roster:numbered(36),double:false,doubleAuto:true,races:4,racesAuto:true,mode:'seat'},
    racers:[],players:[],order:[],perRace:1,races:4,
    draft:null,history:[],game:null};
}
export function numbered(n){var a=[];for(var i=1;i<=n;i++)a.push('Corredor '+i);return a.join('\n')}
export function parseRoster(t){return String(t||'').split(/\r?\n/).map(function(s){return s.trim()}).filter(Boolean)}
export function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t}return a}
export function maxRaces(racers,players,perRace){return Math.floor(racers/(players*perRace))}
export function targetHand(s){return s.races*s.perRace}

export function beginOrder(s){
  var c=s.setup,P=c.count;
  s.racers=parseRoster(c.roster);
  s.perRace=c.double?2:1;
  s.races=c.races;
  s.players=[];
  for(var i=0;i<P;i++)s.players.push({name:(c.names[i]||'').trim()||('Jugador '+(i+1)),hand:[],score:0});
  var all=s.players.map(function(_,i){return i});
  s.order=c.mode==='random'?shuffle(all):[all[Math.floor(Math.random()*P)]];
  s.draft=null;s.history=[];s.game=null;s.phase='order';
}
export function orderRemaining(s){return s.players.map(function(_,i){return i}).filter(function(i){return s.order.indexOf(i)<0})}
export function orderAdd(s,i){
  if(s.order.indexOf(i)>=0)return;
  s.order.push(i);
  var rest=orderRemaining(s);
  if(rest.length===1)s.order.push(rest[0]);
}
export function orderUndo(s){
  if(s.order.length<=1)return;
  if(s.order.length===s.players.length)s.order.pop(); // el último se agregó solo
  if(s.order.length>1)s.order.pop();
}
export function beginDraft(s){
  s.draft={deck:shuffle(s.racers.map(function(_,i){return i})),table:[],seq:[],pos:0,round:0};
  s.history=[];s.phase='draft';dealRound(s);
}
export function dealRound(s){
  var d=s.draft,P=s.players.length,need=targetHand(s)-s.players[0].hand.length;
  var each=Math.min(2,need);
  var n=Math.min(2*P,d.deck.length);
  d.table=d.deck.splice(0,n).map(function(id){return {id:id,by:null}});
  d.seq=each===2?s.order.concat(s.order.slice().reverse()):s.order.slice();
  d.pos=0;d.round++;
}
export function pick(s,tableIdx){
  var d=s.draft,card=d.table[tableIdx];
  if(!card||card.by!==null||d.pos>=d.seq.length)return;
  s.history.push(JSON.stringify({draft:d,hands:s.players.map(function(p){return p.hand})}));
  var p=d.seq[d.pos];
  card.by=p;s.players[p].hand.push(card.id);d.pos++;
  if(d.pos>=d.seq.length){
    if(s.players[0].hand.length>=targetHand(s)){s.phase='game';s.game={race:1,shown:{},showAll:false,used:{}};}
    else dealRound(s);
  }
}
export function undoPick(s){
  if(!s.history.length)return;
  var h=JSON.parse(s.history.pop());
  s.draft=h.draft;h.hands.forEach(function(hand,i){s.players[i].hand=hand});
  s.phase='draft';s.game=null;
}
