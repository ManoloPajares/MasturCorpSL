const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ROLES=['Administrador','Reseñador experto','Pajero pro','Pajerillo','Developer'];
const WN={pend:'Reseñas pendientes',play:'Pendientes de jugar',buy:'Pendientes de comprar',cal:'Calendario',clock:'Reloj',steam:'Steam',notes:'Notas',pub:'Reseñas publicadas',nov:'Steam +18',rank:'Clasificación',claudio:'Claudio'};
const TAM={claudio:{w:420,h:540}};   // tamaño inicial de los widgets que necesitan más sitio (por defecto 300×250)
const DEF=['pend','cal','clock','steam'].map((t,i)=>({id:'d'+i,t}));
let me,layout,edit=false,users={},room,rl=[],chan,B={};
const isAdmin=()=>me?.role==='Administrador';
const ROLES_GLOBAL=['Administrador','Reseñador experto','Pajero pro','Developer'];
const canGlobal=()=>ROLES_GLOBAL.includes(me?.role);
const ini=n=>'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#b4175a"/><text x="20" y="27" font-size="20" text-anchor="middle" fill="#fff" font-family="sans-serif">${esc((n||'?')[0].toUpperCase())}</text></svg>`);
const theme=t=>{document.documentElement.dataset.theme=t;localStorage.theme=t};theme(localStorage.theme||'light');
function modal(h){$('#dlg').innerHTML=h+'<button class="x" type="button" onclick="dlg.close()">✕</button>';$('#dlg').showModal()}

// Utilidades compartidas por los widgets
const ACT={};  // acción del botón "+" de cada widget
const emit=t=>dispatchEvent(new Event('data:'+t));
function onData(t,box,fn){const h=()=>box.isConnected?fn():removeEventListener('data:'+t,h);addEventListener('data:'+t,h)}
const safeUrl=u=>/^https?:\/\//i.test((u||'').trim())?u.trim():'';
const eur=n=>Number(n).toLocaleString('es-ES',{style:'currency',currency:'EUR'});
const appIdOf=u=>(String(u||'').match(/steampowered\.com\/app\/(\d+)/)||[])[1]||null;
const openUrl=u=>{if(u)open(u,'_blank','noopener')};