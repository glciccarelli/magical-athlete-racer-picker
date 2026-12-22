// ---------- Guardado en localStorage ----------
import {STATE_VERSION,migrateV1} from './logic.js';

var KEY='magical-athlete-reparto-v2',OLD_KEY='magical-athlete-reparto-v1';
export function saveState(state){try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){}}
function read(key){try{return JSON.parse(localStorage.getItem(key))}catch(e){return null}}
// Devuelve {state, migrated}; state es null si no hay nada guardado.
export function loadState(){
  var s=read(KEY);
  if(s&&s.version===STATE_VERSION&&s.phase&&s.setup)return {state:s,migrated:false};
  var old=read(OLD_KEY);
  try{localStorage.removeItem(OLD_KEY)}catch(e){}
  if(old&&old.setup)return {state:migrateV1(old),migrated:true};
  return {state:null,migrated:false};
}
