// ---------- Panel de widgets (posición y tamaño libres) ----------
const els={};
const WI={pend:'i-list',play:'i-play',buy:'i-bag',cal:'i-cal',clock:'i-clock',steam:'i-zap',notes:'i-note',pub:'i-check',nov:'i-flame',rank:'i-award',claudio:'i-bot'};   // icono de cada widget (sprite de index.html)
const saveLayout=async()=>{
  const {error}=await sb.from('profiles').update({layout}).eq('id',me.id);
  if(error)alert('No se pudo guardar la disposición del panel: '+error.message)};
const place=(el,w)=>Object.assign(el.style,{left:w.x+'px',top:w.y+'px',width:w.w+'px',height:w.h+'px',zIndex:w.z});
function fixLayout(l){return l.filter(w=>B[w.t]).map((w,i)=>({id:w.id||crypto.randomUUID(),t:w.t,
  x:w.x??20+(i%3)*330,y:w.y??20+Math.floor(i/3)*270,w:w.x==null?300:w.w,h:w.h??250,z:w.z??i+1}))}
function norm(){layout.slice().sort((a,b)=>a.z-b.z).forEach((l,i)=>l.z=i+1);layout.forEach(l=>els[l.id]&&place(els[l.id],l))}
function fit(){const g=$('#grid');g.style.minHeight=Math.max(innerHeight-60,...layout.map(w=>w.y+w.h+60))+'px';g.style.minWidth=Math.max(0,...layout.map(w=>w.x+w.w+40))+'px'}

$('#menuBtn').onclick=()=>$('#side').classList.toggle('hide');
if(innerWidth<700)$('#side').classList.add('hide');

$('#addList').innerHTML='<small>Añadir widget</small>'+Object.entries(WN).map(([k,v])=>`<button class="nb" data-t="${k}">＋ ${v}</button>`).join('');
$('#addList').onclick=e=>{const t=e.target.dataset.t;if(!t)return;const n=layout.length;
  layout.push({id:crypto.randomUUID(),t,x:30+n*24%240,y:30+n*24%240,w:TAM[t]?.w||300,h:TAM[t]?.h||250,z:n+1});norm();saveLayout();renderGrid()};
$('#editBtn').onclick=()=>{edit=!edit;$('#editBtn').classList.toggle('on',edit);
  ($('#editBtn span')||$('#editBtn')).textContent=edit?'Terminar edición':'Editar panel';
  $('#app').classList.toggle('edit',edit);$('#addList').hidden=!edit;renderGrid()};

function renderGrid(){
  const g=$('#grid');g.innerHTML='';
  layout.forEach(w=>{
    const el=document.createElement('section');el.className='card';els[w.id]=el;place(el,w);
    el.innerHTML=`<h3><b class="ct"><span class="ci"><svg class="ic"><use href="#${WI[w.t]||'i-layout'}"/></svg></span>${WN[w.t]}</b><span>${ACT[w.t]?'<button class="plus" data-a="+" title="Añadir">＋</button>':''}${edit?'<button data-a="c" title="Posición y tamaño exactos">⚙</button><button data-a="f" title="Traer al frente">▲</button><button data-a="b" title="Enviar al fondo">▼</button><button data-a="d" title="Quitar">✕</button>':''}</span></h3><div></div>${edit?'<i class="rz"></i>':''}`;
    el.onclick=ev=>{const a=ev.target.dataset.a;if(!a)return;if(a=='+')return ACT[w.t]();
      if(a=='d'){layout.splice(layout.indexOf(w),1);saveLayout();renderGrid()}
      else if(a=='f'||a=='b'){w.z=a=='f'?1e6:-1;norm();saveLayout()}
      else widgetBox(w)};
    if(edit){el.querySelector('h3').onpointerdown=ev=>{if(!ev.target.closest('button'))startDrag(ev,w,'m')};
      el.querySelector('.rz').onpointerdown=ev=>startDrag(ev,w,'r')}
    g.append(el);B[w.t](el.children[1]);
  });
  fit();
  if(!layout.length)g.innerHTML='<p class="mut" style="padding:20px">Panel vacío. Pulsa «Editar panel» y añade widgets.</p>';
}
function startDrag(ev,w,mode){
  ev.preventDefault();w.z=1e6;norm();
  const sx=ev.clientX,sy=ev.clientY,o={...w},el=els[w.id];
  const mv=e=>{const dx=e.clientX-sx,dy=e.clientY-sy;
    if(mode=='m'){w.x=Math.max(0,o.x+dx);w.y=Math.max(0,o.y+dy)}else{w.w=Math.max(160,o.w+dx);w.h=Math.max(100,o.h+dy)}
    place(el,w);fit()};
  const up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);saveLayout()};
  addEventListener('pointermove',mv);addEventListener('pointerup',up)}
function widgetBox(w){
  modal(`<h2>${WN[w.t]}</h2><form id="wf">${[['x','Posición X (px)'],['y','Posición Y (px)'],['w','Ancho (px)'],['h','Alto (px)'],['z','Capa (mayor = más al frente)']].map(([k,l])=>`<label>${l}<input name="${k}" type="number" step="1" value="${w[k]}"></label>`).join('')}<button>Aplicar</button></form>`);
  $('#wf').onsubmit=e=>{e.preventDefault();const f=e.target;
    w.x=Math.max(0,+f.x.value||0);w.y=Math.max(0,+f.y.value||0);w.w=Math.max(100,+f.w.value||300);w.h=Math.max(60,+f.h.value||250);w.z=+f.z.value||1;
    norm();fit();saveLayout();$('#dlg').close()}}

B.clock=box=>{const t=()=>{if(!box.isConnected)return clearInterval(iv);const d=new Date();
  box.innerHTML=`<div class="clock">${d.toLocaleTimeString('es-ES')}<small>${d.toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long'})}</small></div>`};
  const iv=setInterval(t,1000);t()};
