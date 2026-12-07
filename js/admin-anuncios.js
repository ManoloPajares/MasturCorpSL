// ---------- Gestionar anuncios: editar, publicar/despublicar y borrar (administradores y developers) ----------
let rows=[],emp={};
const quien=id=>emp[id]?.username||'(sin autor)';
const fecha=a=>new Date(a.publicado_en||a.created_at).getTime();
function card(a){
  const n=(a.cambios||[]).length;
  return `<div class="mr-c" data-id="${a.id}">
    <div class="mr-h"><b>${esc(a.titulo)}</b><span>${a.version?`<span class="mr-n">${esc(anVersion(a.version))}</span>`:''}<span class="mr-e${a.publicado?' ok':''}">${a.publicado?'Publicado':'Borrador'}</span></span></div>
    <small>${esc(a.tipo)} · Autor: ${esc(quien(a.author))} · ${a.publicado?anFecha(a):'Sin publicar'} · ${n} cambio${n==1?'':'s'}${a.importante?' · Importante':''}${a.popup?'':' · Sin pop-up'}</small>
    ${a.resumen?`<p class="mr-b">${esc(a.resumen)}</p>`:''}
    <div class="mr-a"><button type="button" data-a="ver">Ver</button><a href="crear-anuncio.html?editar=${a.id}">Editar</a>
      <button type="button" class="g" data-a="${a.publicado?'despub':'publ'}">${a.publicado?'Despublicar':'Publicar'}</button>
      <button type="button" class="g peligro" data-a="borrar">Eliminar</button></div></div>`}
function draw(){
  const q=$('#q').value.trim().toLowerCase(),e=$('#fe').value,t=$('#ft').value,o=$('#ord').value;
  const v=rows.filter(a=>(!q||[a.titulo,a.version,a.resumen,quien(a.author)].join(' ').toLowerCase().includes(q))&&(!t||a.tipo==t)&&(!e||(e=='pub')==a.publicado));
  v.sort((x,y)=>o=='ant'?fecha(x)-fecha(y):o=='titulo'?x.titulo.localeCompare(y.titulo,'es'):fecha(y)-fecha(x));
  $('#res').textContent=`${v.length} de ${rows.length} anuncio${rows.length==1?'':'s'}`;
  $('#lista').innerHTML=v.map(card).join('')||`<p class="mut">${rows.length?'Ningún anuncio coincide.':'Todavía no hay anuncios. Crea el primero con «Nuevo».'}</p>`}
async function load(){
  const [a,b]=await Promise.all([sb.from('announcements').select('*').order('created_at',{ascending:false}),sb.from('profiles').select('id,username')]);
  if(a.error){$('#lista').innerHTML=`<p class="mut">No se pueden cargar los anuncios: ${esc(a.error.message)} (¿has ejecutado anuncios.sql en Supabase?)</p>`;return}
  rows=a.data||[];emp={};(b.data||[]).forEach(u=>emp[u.id]=u);draw()}
async function publicado(a,v){
  if(!confirm(v?`¿Publicar «${a.titulo}»? Los empleados verán el pop-up si está activado.`:`¿Despublicar «${a.titulo}»? Dejará de verse en el tablón.`))return;
  const {data,error}=await sb.from('announcements').update({publicado:v}).eq('id',a.id).select('id');
  if(error||!data?.length)return alert('No se pudo cambiar el estado: '+(error?.message||'sin permiso'));
  load()}
async function borrar(a){
  if(!confirm('¿Eliminar el anuncio «'+a.titulo+'»? Se borrará del todo.'))return;
  if(!confirm('Última confirmación: no se puede deshacer. ¿Eliminar definitivamente?'))return;
  const {data,error}=await sb.from('announcements').delete().eq('id',a.id).select('id');
  if(error||!data?.length)return alert('No se pudo eliminar: '+(error?.message||'sin permiso'));
  load()}
$('#lista').onclick=e=>{const b=e.target.closest('button[data-a]');if(!b)return;
  const a=rows.find(x=>x.id==b.closest('[data-id]').dataset.id);if(!a)return;
  ({ver:x=>{$('#dlg').style.width='min(720px,96vw)';modal(anHTML(x))},despub:x=>publicado(x,false),publ:x=>publicado(x,true),borrar})[b.dataset.a](a)};
$('#ft').innerHTML+=AN_TIPOS.map(t=>`<option>${t}</option>`).join('');
$('#q').oninput=draw;['#fe','#ft','#ord'].forEach(s=>$(s).onchange=draw);
(async()=>{
  const {data:{session}}=await sb.auth.getSession();
  if(!session)return location.replace('index.html');
  const {data}=await sb.from('profiles').select('*').eq('id',session.user.id).maybeSingle();
  if(!data||!data.active)return location.replace('index.html');
  me=data;if(!canAnuncios())return location.replace('index.html');
  await load()})();
