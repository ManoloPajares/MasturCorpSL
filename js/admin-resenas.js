// ---------- Gestionar las reseñas de todos los empleados (solo administradores) ----------
const ESTADOS=['No empezado','Empezado','A medias','Casi terminado','Por publicar'];
let rows=[],emp={};
const pub=r=>r.status==='publicada';
const quien=id=>emp[id]?.username||'(sin autor)';
const estadoDe=r=>pub(r)?'Publicada':(r.status||ESTADOS[0]);
const notaDe=r=>{if(r.nota!=null)return Number(r.nota);const m=String(r.body||'').match(/—\s*([\d.]+)\/10/);return m?Number(m[1]):null};
const tituloDe=r=>r.titulo||(String(r.body||'').match(/«(.+?)»/)||[])[1]||r.game;
const fechaDe=r=>r.data?.fecha?r.data.fecha.split('-').reverse().join('/'):new Date(r.created_at).toLocaleDateString('es-ES');
const abrir=(h,w)=>{$('#dlg').style.width=w||'';modal(h)};          // cada ventana con su ancho
const fallo=(m,e)=>alert(m+': '+(e?.message||'no tienes permiso (¿has ejecutado admin-resenas-y-avatares.sql en Supabase?)'));

function card(r){
  const n=notaDe(r),num=r.numero||r.data?.num,url=safeUrl(r.url);
  return `<div class="mr-c" data-id="${r.id}">
    <div class="mr-h"><b>${esc(tituloDe(r))}</b><span>${n!=null?`<span class="mr-n">${n}/10</span>`:''}<span class="mr-e${pub(r)?' ok':''}">${esc(estadoDe(r))}</span></span></div>
    <small>Juego: ${esc(r.game)} · Autor: ${esc(quien(r.author))}${num?' · Nº '+esc(num):''} · ${fechaDe(r)}</small>
    ${!r.data&&r.body?`<p class="mr-b">${esc(r.body)}</p>`:''}
    <div class="mr-a">
      ${r.texto?'<button type="button" data-a="texto">Ver / copiar texto</button>':''}
      ${pub(r)&&r.data?'<button type="button" class="g" data-a="editar">Editar reseña</button>':''}
      <button type="button" class="g" data-a="datos">Editar datos</button>
      ${url?`<a href="${esc(url)}" target="_blank" rel="noopener">Steam ↗</a>`:''}
      ${pub(r)?'<button type="button" class="g" data-a="despub">Despublicar</button>':'<button type="button" class="g" data-a="publ">Marcar publicada</button>'}
      <button type="button" class="g peligro" data-a="borrar">Eliminar</button>
    </div></div>`}

function draw(){
  const q=$('#q').value.trim().toLowerCase(),a=$('#fa').value,e=$('#fe').value,o=$('#ord').value;
  const v=rows.filter(r=>(!q||[r.game,tituloDe(r),r.body,quien(r.author)].join(' ').toLowerCase().includes(q))
    &&(!a||(a=='none'?!r.author:r.author==a))
    &&(!e||(e=='pend'?!pub(r):e=='publicada'?pub(r):!pub(r)&&estadoDe(r)==e)));
  v.sort((x,y)=>o=='ant'?new Date(x.created_at)-new Date(y.created_at):o=='nota'?(notaDe(y)??-1)-(notaDe(x)??-1)
    :o=='juego'?x.game.localeCompare(y.game,'es'):o=='autor'?quien(x.author).localeCompare(quien(y.author),'es')
    :new Date(y.created_at)-new Date(x.created_at));
  $('#res').textContent=`${v.length} de ${rows.length} reseña${rows.length==1?'':'s'}`;
  $('#lista').innerHTML=v.map(card).join('')||`<p class="mut">${rows.length?'Ninguna reseña coincide.':'Todavía no hay reseñas.'}</p>`}

async function load(){
  const [a,b]=await Promise.all([
    sb.from('reviews').select('*').order('created_at',{ascending:false}),
    sb.from('profiles').select('id,username,role,active').order('username')]);
  if(a.error){$('#lista').innerHTML=`<p class="mut">No se pueden cargar las reseñas: ${esc(a.error.message)}</p>`;return}
  rows=a.data||[];emp={};(b.data||[]).forEach(u=>emp[u.id]=u);
  const sel=$('#fa'),prev=sel.value;
  sel.innerHTML='<option value="">Todos los autores</option><option value="none">Sin autor</option>'
    +Object.values(emp).map(u=>`<option value="${u.id}">${esc(u.username)}</option>`).join('');
  sel.value=prev;draw()}

// ----- Acciones -----
function verTexto(r){
  const t=r.texto||'';
  abrir(`<h2>${esc(tituloDe(r))}</h2><small>Autor: ${esc(quien(r.author))}</small>
    <textarea id="rt" rows="16" readonly style="font:13px/1.4 ui-monospace,Consolas,monospace"></textarea>
    <small>${t.length.toLocaleString('es-ES')} caracteres</small><button id="cp">Copiar al portapapeles</button><small id="cm2"></small>`,'min(820px,96vw)');
  const ta=$('#rt');ta.value=t;ta.onfocus=()=>ta.select();
  $('#cp').onclick=async()=>{let ok=false;
    try{await navigator.clipboard.writeText(t);ok=true}catch{ta.focus();ta.select();try{ok=document.execCommand('copy')}catch{}}
    $('#cm2').textContent=ok?'Copiado ✔':'No se pudo copiar automáticamente: selecciona el texto y pulsa Ctrl+C'}}

function datos(r){
  const actual=pub(r)?'publicada':(r.status||ESTADOS[0]);
  const lista=['publicada',...ESTADOS];if(!lista.includes(actual))lista.push(actual);   // por si tiene un estado antiguo
  abrir(`<h2>Editar datos</h2><form id="df">
    <label>Nombre del juego<input name="g" required value="${esc(r.game)}"></label>
    <label>Descripción / resumen<textarea name="b" rows="3">${esc(r.body||'')}</textarea></label>
    <label>Enlace de Steam (opcional)<input name="u" type="url" placeholder="https://store.steampowered.com/app/..." value="${esc(r.url||'')}"></label>
    <label>Estado<select name="s">${lista.map(s=>`<option value="${esc(s)}"${s==actual?' selected':''}>${s=='publicada'?'Publicada':esc(s)}</option>`).join('')}</select></label>
    <label>Autor<select name="a"><option value="">(sin autor)</option>${Object.values(emp).map(u=>`<option value="${u.id}"${u.id==r.author?' selected':''}>${esc(u.username)}</option>`).join('')}</select></label>
    <button>Guardar</button><small id="dm"></small></form>`);
  $('#df').onsubmit=async e=>{e.preventDefault();const f=e.target;
    const fila={game:f.g.value.trim(),body:f.b.value.trim()||null,url:safeUrl(f.u.value)||null,status:f.s.value,author:f.a.value||null};
    if(r.data)fila.data={...r.data,juego:fila.game};            // mantiene coherente la reseña si se reabre en el creador
    const {data,error}=await sb.from('reviews').update(fila).eq('id',r.id).select('id');
    if(error||!data?.length)return $('#dm').textContent='No se pudo guardar: '+(error?.message||'sin permiso (¿has ejecutado admin-resenas-y-avatares.sql?)');
    $('#dlg').close();load()}}

async function cambiarEstado(r,estado,pregunta,errorMsg){
  if(!confirm(pregunta))return;
  const {data,error}=await sb.from('reviews').update({status:estado}).eq('id',r.id).select('id');
  if(error||!data?.length)return fallo(errorMsg,error);
  load()}
const despublicar=r=>cambiarEstado(r,'Por publicar','¿Despublicar «'+tituloDe(r)+'» de '+quien(r.author)+'? Dejará de aparecer en «Reseñas publicadas» y volverá a pendientes como «Por publicar».','No se pudo despublicar');
const publicar=r=>cambiarEstado(r,'publicada','¿Marcar «'+tituloDe(r)+'» de '+quien(r.author)+' como publicada?','No se pudo marcar como publicada');

async function borrar(r){
  if(!confirm('¿Eliminar la reseña «'+tituloDe(r)+'» de '+quien(r.author)+'? Se borrará del todo.'))return;
  if(!confirm('Última confirmación: no se puede deshacer. ¿Eliminar definitivamente?'))return;
  const {data,error}=await sb.from('reviews').delete().eq('id',r.id).select('id');
  if(error||!data?.length)return fallo('No se pudo eliminar',error);
  load()}

$('#lista').onclick=e=>{const b=e.target.closest('button[data-a]');if(!b)return;
  const r=rows.find(x=>x.id==b.closest('[data-id]').dataset.id);if(!r)return;
  ({texto:verTexto,editar:x=>location.href='resena.html?editar='+x.id+'&volver=admin',datos,despub:despublicar,publ:publicar,borrar})[b.dataset.a](r)};
$('#q').oninput=draw;['#fa','#fe','#ord'].forEach(s=>$(s).onchange=draw);

// Arranque: solo administradores activos
(async()=>{
  const {data:{session}}=await sb.auth.getSession();
  if(!session)return location.replace('index.html');
  const {data}=await sb.from('profiles').select('*').eq('id',session.user.id).maybeSingle();
  if(!data||!data.active||data.role!=='Administrador')return location.replace('index.html');
  me=data;await load()})();
