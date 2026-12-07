// ---------- Botón del chat movible (en modo edición) y anclable a la barra superior ----------
(function(){
  const KEY='chat_pos';                                   // {m:'barra'} | {m:'libre',x,y} | nada = sitio original
  const app=document.getElementById('app'),chat=document.getElementById('chat'),btn=document.getElementById('chatBtn'),hdr=document.querySelector('#app>header');
  if(!app||!chat||!btn||!hdr)return;
  const caja=document.getElementById('chatBox');
  const slot=document.createElement('span');slot.id='chatSlot';
  hdr.insertBefore(slot,hdr.querySelector('.usr')||null);

  const enEdicion=()=>app.classList.contains('edit');
  const lee=()=>{try{return JSON.parse(localStorage[KEY]||'null')}catch{return null}};
  const guarda=p=>{try{if(p)localStorage[KEY]=JSON.stringify(p);else localStorage.removeItem(KEY)}catch{}};

  // La ventana del chat se abre hacia donde haya sitio, según dónde esté el botón
  function ubicaCaja(){
    if(chat.classList.contains('enBarra'))return;
    const r=btn.getBoundingClientRect();
    chat.classList.toggle('abajo',r.top+r.height/2<innerHeight/2);
    chat.classList.toggle('izq',r.left+r.width/2<innerWidth/2)}
  function aBarra(){
    slot.append(btn);chat.classList.add('enBarra');chat.classList.remove('libre','abajo','izq');
    chat.style.removeProperty('--cx');chat.style.removeProperty('--cy')}
  function aLibre(x,y){
    chat.append(btn);chat.classList.remove('enBarra');
    if(x==null||y==null){chat.classList.remove('libre');chat.style.removeProperty('--cx');chat.style.removeProperty('--cy')}
    else{
      const mx=Math.max(4,innerWidth-btn.offsetWidth-4),my=Math.max(4,innerHeight-btn.offsetHeight-4);
      x=Math.min(Math.max(4,+x),mx);y=Math.min(Math.max(4,+y),my);
      chat.classList.add('libre');chat.style.setProperty('--cx',x+'px');chat.style.setProperty('--cy',y+'px')}
    ubicaCaja()}
  function aplica(){const p=lee();if(p&&p.m==='barra')aBarra();else if(p&&p.m==='libre')aLibre(p.x,p.y);else aLibre()}

  // ----- Arrastrar (solo en modo edición) -----
  let drag=null,suprime=false;
  const mueve=e=>{
    if(!drag)return;
    if(!drag.mov){
      if(Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<5)return;
      drag.mov=true;caja.hidden=true;
      document.body.append(btn);btn.classList.add('arrastrando')}
    btn.style.left=(e.clientX-drag.ox)+'px';btn.style.top=(e.clientY-drag.oy)+'px';
    hdr.classList.toggle('drop',e.clientY<hdr.getBoundingClientRect().bottom)};
  const suelta=e=>{
    removeEventListener('pointermove',mueve);removeEventListener('pointerup',suelta);removeEventListener('pointercancel',suelta);
    const d=drag;drag=null;hdr.classList.remove('drop');
    if(!d||!d.mov)return;
    suprime=true;setTimeout(()=>{suprime=false},0);          // el clic que sigue al soltar no debe abrir el chat
    btn.classList.remove('arrastrando');btn.style.left=btn.style.top='';
    if(e.type!=='pointercancel'&&e.clientY<hdr.getBoundingClientRect().bottom){aBarra();guarda({m:'barra'})}
    else{const x=e.clientX-d.ox,y=e.clientY-d.oy;aLibre(x,y);guarda({m:'libre',x:Math.round(x),y:Math.round(y)})}};
  btn.addEventListener('pointerdown',e=>{
    if(!enEdicion()||e.button!==0)return;
    const r=btn.getBoundingClientRect();
    drag={sx:e.clientX,sy:e.clientY,ox:e.clientX-r.left,oy:e.clientY-r.top,mov:false};
    addEventListener('pointermove',mueve);addEventListener('pointerup',suelta);addEventListener('pointercancel',suelta)});
  btn.addEventListener('click',e=>{if(suprime){e.stopImmediatePropagation();e.preventDefault()}},true);
  btn.addEventListener('click',()=>ubicaCaja());
  btn.addEventListener('dblclick',e=>{if(!enEdicion())return;e.preventDefault();guarda(null);aplica()});   // vuelve a su sitio original
  addEventListener('resize',()=>{const p=lee();if(p&&p.m==='libre')aLibre(p.x,p.y);else ubicaCaja()});

  window.chatPos={                                            // también lo usa Claudio
    anclar(){aBarra();guarda({m:'barra'})},
    flotar(x,y){if(x==null||y==null){guarda(null);aLibre();return}aLibre(+x,+y);guarda({m:'libre',x:Math.round(+x),y:Math.round(+y)})},
    aplica,modo:()=>chat.classList.contains('enBarra')?'barra':'flotante'};
  aplica();
})();