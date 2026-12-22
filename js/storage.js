// ---------- Guardado en localStorage ----------
var KEY='magical-athlete-reparto-v1';
export function saveState(state){try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){}}
export function loadState(){try{var s=JSON.parse(localStorage.getItem(KEY));if(s&&s.phase&&s.setup)return s}catch(e){}return null}
