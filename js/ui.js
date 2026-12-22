// ---------- Interfaz ----------
import {RACERS} from '../data/racers.js';
import {OPTIONAL_SETS,defaultState,racerPool,interactionsFor,maxRaces,targetHand,beginOrder,orderRemaining,orderAdd,orderUndo,beginDraft,pick,undoPick} from './logic.js';
import {saveState,loadState} from './storage.js';

var state;
var BY_ID=new Map(RACERS.map(function(r){return [r.id,r]}));
function racerName(i){var r=state.racers[i];return r.id?BY_ID.get(r.id).name:r.name}
var PAWNS=['#E23A2E','#FFC72C','#3CCB8F','#FF8FC2','#4FA3F7','#FF8A2B','#9B7BF2','#B5DD4A'];
var $=function(id){return document.getElementById(id)};
function esc(t){return String(t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function save(){saveState(state)}
function pcolor(i){return PAWNS[i%PAWNS.length]}
function pawn(i,big){return '<svg class="pawn'+(big?' big':'')+'" viewBox="0 0 20 26" aria-hidden="true" fill="'+pcolor(i)+'"><path d="M3 25c0-7 3-11 7-11s7 4 7 11z"/><circle cx="10" cy="7.5" r="5.5"/></svg>'}
function rawName(i){return state.players[i].name||'Jugador '+(i+1)}
function pname(i){return esc(rawName(i))}
function ptag(i){return pawn(i)+' '+pname(i)}
function cardFace(i,extra){
  var r=BY_ID.get(state.racers[i].id);
  var top=r?'<span class="art"><img src="'+r.image+'" alt="Ilustración de '+esc(r.name)+'" loading="lazy" width="300" height="300"></span>'
    :'<span class="band" style="background-color:hsl('+((i*47+12)%360)+' 88% 64%)"><span class="num">'+(i+1)+'</span></span>';
  return top+'<span class="body"><span class="nm">'+esc(racerName(i))+'</span>'+(extra||'')+
    (r?'<span class="power">'+esc(r.power)+'</span><span class="rule">'+esc(r.rule)+'</span>':'')+'</span>';
}
// Desplegable aparte: no puede ir adentro del botón de la carta.
function cardNotes(i){
  var id=state.racers[i].id,list=id?interactionsFor(id,state.racers):[];
  if(!list.length)return '';
  return '<details class="notes" data-notes="'+i+'"><summary>Interacciones ('+list.length+')</summary><ul>'+list.map(function(x){
    var others=x.racers.filter(function(r){return r!==id}).map(function(r){return esc(BY_ID.get(r).name)});
    return '<li><b>'+(x.general?'General':'Con '+others.join(', '))+'</b> '+esc(x.text)+'</li>';
  }).join('')+'</ul></details>';
}

function render(){
  // Al redibujar se conservan abiertas las interacciones que se estaban leyendo.
  var openNotes=[].map.call(document.querySelectorAll('.notes[open]'),function(n){return n.dataset.notes});
  ['setup','order','draft','game'].forEach(function(p){
    $('p-'+p).hidden=state.phase!==p;
    document.querySelector('[data-step="'+p+'"]').classList.toggle('on',state.phase===p);
  });
  $('reset-box').hidden=state.phase==='setup';
  $('reset').hidden=false;$('reset-confirm').hidden=true;
  if(state.phase==='setup')renderSetup(true);
  else if(state.phase==='order')renderOrder();
  else if(state.phase==='draft')renderDraft();
  else renderGame();
  openNotes.forEach(function(i){var n=document.querySelector('.phase:not([hidden]) [data-notes="'+i+'"]');if(n)n.open=true});
  save();
}

// --- 1 Mesa ---
function renderSetup(full){
  var c=state.setup;
  if(full){
    $('players-count').value=c.count;$('custom').value=c.custom;
    OPTIONAL_SETS.forEach(function(k){$('set-'+k).checked=c.sets[k]});
    $('mode-seat').checked=c.mode==='seat';$('mode-random').checked=c.mode==='random';
    drawNames();
  }
  if(c.doubleAuto)c.double=c.count<=3;
  $('double').checked=c.double;
  var R=racerPool(c).length,per=c.double?2:1,max=maxRaces(R,c.count,per);
  if(c.racesAuto)c.races=Math.min(4,Math.max(1,max));
  if(max>=1&&c.races>max)c.races=max;
  if(c.races<1)c.races=1;
  if(document.activeElement!==$('races')||full)$('races').value=c.races;
  $('races').max=Math.max(1,max);
  $('roster-count').textContent='('+R+')';
  $('races-max').textContent=max>=1?'máximo '+max+' con '+c.count+' jugadores':'';
  var sum=$('setup-sum'),ok=max>=1&&c.count>=2;
  if(c.count<2)sum.textContent='Hacen falta al menos 2 jugadores.';
  else if(!ok)sum.textContent='No alcanzan los corredores: '+c.count+' jugadores necesitan al menos '+(c.count*per)+' y hay '+R+'. Sumá una expansión, agregá corredores o bajá la cantidad de jugadores.';
  else sum.textContent='Cada jugador termina con '+(c.races*per)+' corredores'+(per===2?' (2 por carrera)':'')+'. Se reparten '+(c.races*per*c.count)+' de '+R+'.';
  sum.classList.toggle('bad',!ok);
  $('start').disabled=!ok;
  $('start').textContent=c.mode==='random'?'Sortear el orden completo':'Sortear quién arranca';
  save();
}
function drawNames(){
  var c=state.setup,h='';
  for(var i=0;i<c.count;i++)h+='<input type="text" id="name-'+i+'" placeholder="Jugador '+(i+1)+'" aria-label="Nombre del jugador '+(i+1)+'" value="'+esc(c.names[i]||'')+'" style="border-left:12px solid '+pcolor(i)+'">';
  $('names').innerHTML=h;
}
$('players-count').addEventListener('input',function(e){
  var n=parseInt(e.target.value,10);if(!(n>=1))return;
  state.setup.count=Math.min(n,500);drawNames();renderSetup();
});
$('names').addEventListener('input',function(e){var i=+e.target.id.split('-')[1];state.setup.names[i]=e.target.value;save()});
$('custom').addEventListener('input',function(e){state.setup.custom=e.target.value;renderSetup()});
OPTIONAL_SETS.forEach(function(k){$('set-'+k).addEventListener('change',function(e){state.setup.sets[k]=e.target.checked;renderSetup()})});
$('double').addEventListener('change',function(e){state.setup.double=e.target.checked;state.setup.doubleAuto=false;renderSetup()});
$('races').addEventListener('input',function(e){var n=parseInt(e.target.value,10);if(!(n>=1))return;state.setup.races=n;state.setup.racesAuto=false;renderSetup()});
$('races').addEventListener('blur',function(){$('races').value=state.setup.races});
$('mode-seat').addEventListener('change',function(){state.setup.mode='seat';renderSetup()});
$('mode-random').addEventListener('change',function(){state.setup.mode='random';renderSetup()});
$('start').addEventListener('click',function(){beginOrder(state);render();scrollTo(0,0)});

// --- 2 Orden ---
function renderOrder(){
  var s=state,rest=orderRemaining(s),full=rest.length===0,seat=s.setup.mode==='seat';
  var last=s.order[s.order.length-1],first=s.order[0];
  var h='<h2>Orden de elección</h2>';
  h+='<p class="lead">Arranca <b>'+pname(first)+'</b></p>';
  h+='<ol class="order">'+s.order.map(function(p,i){return '<li><span class="pos">'+(i+1)+'</span>'+ptag(p)+'</li>'}).join('')+'</ol>';
  if(!full){
    h+='<div class="panel stack"><p class="lead" style="font-size:18px">¿Quién está sentado después de '+pname(last)+'?</p><div class="row">'+
      rest.map(function(p){return '<button class="btn" data-next="'+p+'">'+ptag(p)+'</button>'}).join('')+'</div></div>';
  }else{
    h+='<p class="sum">'+pname(last)+' elige 2 seguidos y la vuelta regresa hasta '+pname(first)+'. En cada ronda se abren '+Math.min(2*s.players.length,s.racers.length)+' corredores, hasta que cada jugador tenga '+targetHand(s)+'.</p>';
  }
  h+='<div class="row"><button class="btn go" id="to-draft"'+(full?'':' disabled')+'>Empezar el reparto</button>';
  if(seat&&s.order.length>1)h+='<button class="btn" id="order-undo">Deshacer</button>';
  h+='<button class="btn" id="order-again">Volver a sortear</button><button class="btn ghost" id="order-back">Cambiar la mesa</button></div>';
  $('p-order').innerHTML=h;
}
$('p-order').addEventListener('click',function(e){
  var b=e.target.closest('button');if(!b)return;
  if(b.dataset.next!==undefined)orderAdd(state,+b.dataset.next);
  else if(b.id==='order-undo')orderUndo(state);
  else if(b.id==='order-again')beginOrder(state);
  else if(b.id==='order-back')state.phase='setup';
  else if(b.id==='to-draft'){beginDraft(state);scrollTo(0,0)}
  else return;
  render();
});

// --- 3 Reparto ---
function renderDraft(){
  var s=state,d=s.draft,T=targetHand(s),rounds=Math.ceil(T/2),cur=d.seq[d.pos];
  var h='<div class="turn"><h2>'+pawn(cur,true)+' Le toca a <span>'+pname(cur)+'</span></h2><p class="lead" style="font-size:17px">Ronda '+d.round+' de '+rounds+' · elección '+(d.pos+1)+' de '+d.seq.length+'</p></div>';
  h+='<ol class="seq">'+d.seq.map(function(p,i){return '<li class="'+(i<d.pos?'done':i===d.pos?'now':'')+'">'+ptag(p)+'</li>'}).join('')+'</ol>';
  h+='<div class="bibs">'+d.table.map(function(c,i){
    var taken=c.by!==null;
    return '<div class="slot"><button class="bib" data-pick="'+i+'"'+(taken?' disabled':'')+'>'+cardFace(c.id,taken?'<span class="tag">'+ptag(c.by)+'</span>':'')+'</button>'+cardNotes(c.id)+'</div>';
  }).join('')+'</div>';
  h+='<div class="row"><button class="btn" id="undo"'+(s.history.length?'':' disabled')+'>Deshacer la última elección</button><span class="onbg">Quedan '+d.deck.length+' en el mazo</span></div>';
  h+='<div class="panel hands">'+s.order.map(function(p){
    var pl=s.players[p];
    return '<div class="hand"><b>'+ptag(p)+' <span class="muted">'+pl.hand.length+'/'+T+'</span></b>'+pl.hand.map(function(id){return '<span class="chip">'+esc(racerName(id))+'</span>'}).join('')+'</div>';
  }).join('')+'</div>';
  $('p-draft').innerHTML=h;
}
$('p-draft').addEventListener('click',function(e){
  var b=e.target.closest('button');if(!b||b.disabled)return;
  if(b.dataset.pick!==undefined){pick(state,+b.dataset.pick);if(state.phase==='game')scrollTo(0,0)}
  else if(b.id==='undo')undoPick(state);
  else return;
  render();
});

// --- 4 Carreras ---
function renderGame(){
  var s=state,g=s.game;
  var h='<div class="racebar"><h2>Carrera <span>'+g.race+'</span> de '+s.races+'</h2><div class="row">'+
    '<button class="btn sm" id="race-prev"'+(g.race<=1?' disabled':'')+'>Anterior</button>'+
    '<button class="btn sm" id="race-next"'+(g.race>=s.races?' disabled':'')+'>Siguiente carrera</button>'+
    '<button class="btn sm go" id="show-all">'+(g.showAll?'Ocultar todos':'Mostrar todos')+'</button>'+
    '<button class="btn sm ghost" id="back-draft">Volver al reparto</button></div></div>';
  var rank=s.players.map(function(p,i){return i}).sort(function(a,b){return s.players[b].score-s.players[a].score});
  h+='<ol class="podium">'+rank.map(function(i,n){return '<li><span class="medal">'+(n+1)+'</span>'+ptag(i)+' · '+esc(s.players[i].score)+'</li>'}).join('')+'</ol>';
  h+=s.order.map(function(p){
    var pl=s.players[p];
    var cards=pl.hand.map(function(id){
      var used=g.used[id],open=g.showAll||g.shown[id]||used;
      if(!open)return '<div class="slot"><button class="bib back" data-flip="'+id+'" aria-label="Ver corredor oculto de '+pname(p)+'"><span class="num">?</span><span class="nm">Tocar para ver</span></button></div>';
      return '<div class="slot"><button class="bib'+(used?' used':'')+'" data-flip="'+id+'">'+cardFace(id,used?'<span class="tag" style="padding-left:9px">Corrió · carrera '+used+'</span>':'')+'</button>'+
        '<button class="btn sm" data-use="'+id+'">'+(used?'Desmarcar':'Corre en carrera '+g.race)+'</button>'+cardNotes(id)+'</div>';
    }).join('');
    return '<div class="panel player" style="--pc:'+pcolor(p)+'"><div class="player-head"><h3>'+pawn(p,true)+pname(p)+'</h3><div class="score">'+
      '<button class="btn sm" data-score="'+p+'" data-d="-1" aria-label="Restar 1 punto a '+pname(p)+'">−1</button>'+
      '<input type="number" id="score-'+p+'" value="'+esc(pl.score)+'" aria-label="Puntos de '+pname(p)+'">'+
      '<button class="btn sm go" data-score="'+p+'" data-d="1" aria-label="Sumar 1 punto a '+pname(p)+'">+1</button></div></div>'+
      '<div class="bibs">'+cards+'</div></div>';
  }).join('');
  $('p-game').innerHTML=h;
}
$('p-game').addEventListener('click',function(e){
  var b=e.target.closest('button');if(!b||b.disabled)return;
  var g=state.game,d=b.dataset;
  if(d.flip!==undefined){if(g.used[d.flip])return;g.shown[d.flip]=!g.shown[d.flip];if(g.showAll){g.showAll=false;g.shown={}}}
  else if(d.use!==undefined){if(g.used[d.use])delete g.used[d.use];else g.used[d.use]=g.race}
  else if(d.score!==undefined)state.players[+d.score].score=(Number(state.players[+d.score].score)||0)+(+d.d);
  else if(b.id==='race-prev')g.race--;
  else if(b.id==='race-next'){g.race++;g.shown={};g.showAll=false}
  else if(b.id==='show-all'){g.showAll=!g.showAll;if(!g.showAll)g.shown={}}
  else if(b.id==='back-draft')undoPick(state);
  else return;
  render();
});
$('p-game').addEventListener('change',function(e){
  if(e.target.id.indexOf('score-')!==0)return;
  state.players[+e.target.id.split('-')[1]].score=Number(e.target.value)||0;render();
});

// --- Nueva partida ---
$('reset').addEventListener('click',function(){$('reset').hidden=true;$('reset-confirm').hidden=false});
$('reset-no').addEventListener('click',function(){$('reset').hidden=false;$('reset-confirm').hidden=true});
$('reset-yes').addEventListener('click',function(){
  state.phase='setup';state.players=[];state.order=[];state.draft=null;state.history=[];state.game=null;
  render();scrollTo(0,0);
});

export function start(){
  var saved=loadState();
  state=saved.state||defaultState();
  $('notice').hidden=!saved.migrated;
  render();
}
$('notice-close').addEventListener('click',function(){$('notice').hidden=true});
