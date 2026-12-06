// ---------- Mis reseñas: administrar las reseñas publicadas por el usuario ----------
const $$=s=>document.querySelector(s);
let rows=[];

const notaDe=r=>{if(r.nota!=null)return Number(r.nota);const m=String(r.body||'').match(/—\s*([\d.]+)\/10/);return m?Number(m[1]):null};
const tituloDe=r=>r.titulo||(String(r.body||'').match(/«(.+?)»/)||[])[1]||r.game;
const fechaDe=r=>r.data?.fecha?r.data.fecha.split('-').reverse().join('/'):new Date(r.created_at).toLocaleDateString('es-ES');

function card(r){
  const n=notaDe(r),num=r.numero||r.data?.num;
  return `<div class="mr-c" data-id="${r.id}">
    <div class="mr-h"><b>${esc(tituloDe(r))}</b>${n!=null?`<span class="mr-n">${n}/10</span>`:''}</div>
    <small>Juego: ${esc(r.game)}${num?' · Nº '+esc(num):''} · ${fechaDe(r)}</small>
    ${r.data?'':'<span class="aviso">Registrada sin el contenido completo: solo se pueden editar sus datos básicos.</span>'}
    <div class="mr-a">
      <button type="button" data-a="texto">Ver / copiar texto</button>
      ${r.data?'<button type="button" class="g" data-a="editar">Editar reseña</button>':''}
      <button type="button" class="g" data-a="datos">Datos del juego</button>
      ${safeUrl(r.url)?`<a href="${esc(safeUrl(r.url))}" target="_blank" rel="noopener">Steam ↗</a>`:''}
      <button type="button" class="g" data-a="despub">Despublicar</button>
      <button type="button" class="g peligro" data-a="borrar">Eliminar</button>
    </div></div>`}

function draw(){
  const q=$$('#q').value.trim().toLowerCase(),o=$$('#ord').value;
  const v=rows.filter(r=>!q||[r.game,tituloDe(r),r.body].join(' ').toLowerCase().includes(q));
  v.sort((a,b)=>o=='ant'?new Date(a.created_at)-new Date(b.created_at):o=='nota'?(notaDe(b)??-1)-(notaDe(a)??-1):o=='juego'?a.game.localeCompare(b.game,'es'):new Date(b.created_at)-new Date(a.created_at));
  const ns=rows.map(notaDe).filter(x=>x!=null),media=ns.length?Math.round(ns.reduce((a,b)=>a+b,0)/ns.length*10)/10:null;
  $$('#res').textContent=`${rows.length} reseña${rows.length==1?'':'s'} publicada${rows.length==1?'':'s'}${media!=null?' · nota media '+media+'/10':''}`;
  $$('#lista').innerHTML=v.map(card).join('')||`<p class="mut">${rows.length?'Ninguna reseña coincide.':'Todavía no has publicado ninguna reseña. Crea la primera con «＋ Nueva».'}</p>`}

async function load(){
  const {data,error}=await sb.from('reviews').select('*').eq('author',me.id).eq('status','publicada').order('created_at',{ascending:false});
  if(error){$$('#lista').innerHTML=`<p class="mut">No se pueden cargar tus reseñas: ${esc(error.message)}</p>`;return}
  rows=data||[];draw()}

// ----- Acciones -----
function verTexto(r){
  const dlg=$$('#dlg');dlg.style.width='min(820px,96vw)';
  if(!r.texto){modal(`<h2>${esc(tituloDe(r))}</h2><p>Esta reseña se registró sin el texto completo. Resume: <i>${esc(r.body||'')}</i></p>`
    +(r.data?'<p>Ábrela con «Editar reseña» y pulsa «Vista previa» para generarlo.</p>':'<p>Para tener el texto, vuelve a crearla en el creador de reseñas.</p>'));return}
  modal(`<h2>${esc(tituloDe(r))}</h2><textarea id="rt" rows="16" readonly style="font:13px/1.4 ui-monospace,Consolas,monospace"></textarea>
    <small>${r.texto.length.toLocaleString('es-ES')} caracteres</small><button id="cp">Copiar al portapapeles</button><small id="cm2"></small>`);
  const ta=$$('#rt');ta.value=r.texto;ta.onfocus=()=>ta.select();
  $$('#cp').onclick=async()=>{let ok=false;
    try{await navigator.clipboard.writeText(r.texto);ok=true}catch{ta.focus();ta.select();try{ok=document.execCommand('copy')}catch{}}
    $$('#cm2').textContent=ok?'Copiado ✔':'No se pudo copiar automáticamente: selecciona el texto y pulsa Ctrl+C'}}

function datos(r){
  modal(`<h2>Datos del juego</h2><form id="df">
    <label>Nombre del juego<input name="g" required value="${esc(r.game)}"></label>
    <label>Enlace de Steam (opcional)<input name="u" type="url" placeholder="https://store.steampowered.com/app/..." value="${esc(r.url||'')}"></label>
    <button>Guardar</button><small id="dm"></small></form>`);
  $$('#df').onsubmit=async e=>{e.preventDefault();const f=e.target;
    const fila={game:f.g.value.trim(),url:safeUrl(f.u.value)||null};
    if(r.data)fila.data={...r.data,juego:fila.game};   // mantiene coherente la reseña si se reabre en el creador
    const {data,error}=await sb.from('reviews').update(fila).eq('id',r.id).select('id');
    if(error||!data?.length)return $$('#dm').textContent='No se pudo guardar: '+(error?.message||'no tienes permiso');
    $$('#dlg').close();load()}}

async function despublicar(r){
  if(!confirm('¿Despublicar «'+tituloDe(r)+'»? Dejará de aparecer en «Reseñas publicadas» y volverá a «Reseñas pendientes» como «Por publicar».'))return;
  const {data,error}=await sb.from('reviews').update({status:'Por publicar'}).eq('id',r.id).select('id');
  if(error||!data?.length)return alert('No se pudo despublicar: '+(error?.message||'no tienes permiso'));
  load()}

async function borrar(r){
  if(!confirm('¿Eliminar la reseña «'+tituloDe(r)+'»? Se borrará del todo.'))return;
  if(!confirm('Última confirmación: no se puede deshacer. ¿Eliminar definitivamente?'))return;
  const {data,error}=await sb.from('reviews').delete().eq('id',r.id).select('id');
  if(error||!data?.length)return alert('No se pudo eliminar: '+(error?.message||'no tienes permiso'));
  load()}

$$('#lista').onclick=e=>{const b=e.target.closest('button[data-a]');if(!b)return;
  const r=rows.find(x=>x.id==b.closest('[data-id]').dataset.id);if(!r)return;
  ({texto:verTexto,editar:x=>location.href='resena.html?editar='+x.id,datos,despub:despublicar,borrar})[b.dataset.a](r)};
$$('#q').oninput=draw;$$('#ord').onchange=draw;

// Arranque: cualquier empleado activo con sesión
(async()=>{
  const {data:{session}}=await sb.auth.getSession();
  if(!session)return location.replace('index.html');
  const {data}=await sb.from('profiles').select('*').eq('id',session.user.id).maybeSingle();
  if(!data||!data.active)return location.replace('index.html');
  me=data;await load()})();
