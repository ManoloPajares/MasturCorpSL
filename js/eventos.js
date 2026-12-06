// ---------- Eventos globales: calendario de administración ----------
let d=new Date(),evs=[];d.setDate(1);
const estrecho=()=>innerWidth<700;
const editar=ev=>{if(ev){$('#dlg').close();formEvento({ev,global:true,done:load})}};
const nuevo=date=>{$('#dlg').close();formEvento({date,global:true,done:load})};

async function load(){
  const y=d.getFullYear(),m=d.getMonth(),n=new Date(y,m+1,0).getDate();
  const {data,error}=await sb.from('events').select('*').is('owner',null).gte('date',`${y}-${pad2(m+1)}-01`).lte('date',`${y}-${pad2(m+1)}-${pad2(n)}`).order('date');
  if(error){$('#cal').innerHTML=`<p class="mut">No se pueden cargar los eventos: ${esc(error.message)}</p>`;return}
  evs=(data||[]).sort(porHora);draw()}

function draw(){
  const y=d.getFullYear(),m=d.getMonth(),n=new Date(y,m+1,0).getDate(),off=(d.getDay()+6)%7,t=ymd(new Date());
  $('#mes').textContent=d.toLocaleDateString('es-ES',{month:'long',year:'numeric'});
  let g='<div class="eg">'+[...'LMXJVSD'].map(x=>`<div class="eg-w">${x}</div>`).join('')+'<div></div>'.repeat(off);
  for(let i=1;i<=n;i++){const ds=`${y}-${pad2(m+1)}-${pad2(i)}`,e=evs.filter(x=>x.date==ds);
    g+=`<div class="eg-d${ds==t?' hoy':''}" data-d="${ds}"><span class="n">${i}</span>`
      +e.slice(0,3).map(x=>{const c=evColor(x),t=(x.hora?hm(x.hora)+' ':'')+x.title;return `<div class="eg-c" draggable="true" data-e="${x.id}" style="background:${esc(c)};color:${contraste(c)}" title="${esc(t)}">${esc(t)}</div>`}).join('')
      +(e.length>3?`<div class="eg-m">+${e.length-3} más</div>`:'')+'</div>'}
  $('#cal').innerHTML=g+'</div>'+(evs.length?'':'<p class="mut">No hay eventos globales este mes.</p>')}

// Lista de un día (en pantallas estrechas, donde los eventos son demasiado pequeños para pulsarlos)
function diaModal(ds){
  const e=evs.filter(x=>x.date==ds);
  modal(`<h2 style="text-transform:capitalize">${esc(fmtLarga(ds))}</h2><ul>${e.map(x=>`<li><a data-e="${x.id}" style="color:var(--ink)"><span style="display:inline-block;width:.8em;height:.8em;border-radius:50%;background:${esc(evColor(x))};margin-right:.4em"></span>${x.hora?esc(horaTxt(x))+' · ':''}${esc(x.title)}</a></li>`).join('')||'<li><small>Sin eventos.</small></li>'}</ul><button id="dn">＋ Añadir evento</button>`);
  $('#dlg').querySelector('ul').onclick=ev=>{const a=ev.target.closest('[data-e]');if(a)editar(evs.find(x=>x.id==a.dataset.e))};
  $('#dn').onclick=()=>nuevo(ds)}

const g=$('#cal');
g.onclick=e=>{const c=e.target.closest('[data-e]'),cell=e.target.closest('[data-d]');if(!cell)return;
  if(e.target.closest('.eg-m'))return diaModal(cell.dataset.d);
  if(c&&!estrecho())return editar(evs.find(x=>x.id==c.dataset.e));
  estrecho()?diaModal(cell.dataset.d):nuevo(cell.dataset.d)};
// Arrastrar un evento a otro día para cambiarle la fecha
g.ondragstart=e=>{const c=e.target.closest('[data-e]');if(c)e.dataTransfer.setData('text/plain',c.dataset.e)};
g.ondragover=e=>{const c=e.target.closest('[data-d]');if(c){e.preventDefault();c.classList.add('over')}};
g.ondragleave=e=>e.target.closest?.('[data-d]')?.classList.remove('over');
g.ondrop=async e=>{const cell=e.target.closest('[data-d]');if(!cell)return;e.preventDefault();cell.classList.remove('over');
  const ev=evs.find(x=>x.id==e.dataTransfer.getData('text/plain'));if(!ev||ev.date==cell.dataset.d)return;
  const {data,error}=await sb.from('events').update({date:cell.dataset.d}).eq('id',ev.id).select('id');
  if(error||!data?.length)alert('No se pudo mover el evento: '+(error?.message||'no tienes permiso'));
  load()};

$('#prev').onclick=()=>{d=new Date(d.getFullYear(),d.getMonth()-1,1);load()};
$('#next').onclick=()=>{d=new Date(d.getFullYear(),d.getMonth()+1,1);load()};
$('#hoy').onclick=()=>{d=new Date();d.setDate(1);load()};
$('#nuevo').onclick=()=>formEvento({date:ymd(new Date()),global:true,done:load});

// Arranque:
(async()=>{
  const {data:{session}}=await sb.auth.getSession();
  if(!session)return location.replace('index.html');
  const {data}=await sb.from('profiles').select('*').eq('id',session.user.id).maybeSingle();
  if(!data||!data.active)return location.replace('index.html');
  me=data;if(!canGlobal())return location.replace('index.html');
  await load()})();
