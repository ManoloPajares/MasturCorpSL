// ---------- Lista de tierlists (todos los empleados la ven; solo los editores crean y editan) ----------
let rows=[],emp={};
const puedeBorrar=r=>canTier()&&(r.author==me.id||me.role=='Administrador');
function card(r){
  const t=r.datos?.tiers||[],n=Object.keys(r.datos?.imgs||{}).length;
  return `<div class="mr-c" data-id="${r.id}">
    <div class="mr-h"><b>${esc(r.titulo)}</b><span class="mr-n">${n} imagen${n==1?'':'es'}</span></div>
    <small>Autor: ${esc(emp[r.author]?.username||'(sin autor)')} · actualizada el ${new Date(r.updated_at).toLocaleDateString('es-ES')}</small>
    ${r.descripcion?`<p class="mr-b">${esc(r.descripcion)}</p>`:''}
    <div class="tl-mini">${t.slice(0,10).map(x=>`<span style="background:${esc(x.c)};color:${tlContraste(x.c)}">${esc(x.n)}<b>${(x.imgs||[]).length}</b></span>`).join('')}</div>
    <div class="mr-a"><a href="tierlist.html?id=${r.id}">Abrir</a>${canTier()?`<a href="tierlist.html?id=${r.id}&editar=1">Editar</a>`:''}
      ${puedeBorrar(r)?'<button type="button" class="g peligro" data-a="borrar">Eliminar</button>':''}</div></div>`}
function draw(){
  const q=$('#q').value.trim().toLowerCase();
  const v=rows.filter(r=>!q||[r.titulo,r.descripcion,emp[r.author]?.username].join(' ').toLowerCase().includes(q));
  $('#res').textContent=`${v.length} tierlist${v.length==1?'':'s'}`;
  $('#lista').innerHTML=v.map(card).join('')||`<p class="mut">${rows.length?'Ninguna tierlist coincide.':'Todavía no hay tierlists.'+(canTier()?' Crea la primera con «＋ Nueva tierlist».':'')}</p>`}
async function load(){
  const [a,b]=await Promise.all([sb.from('tierlists').select('*').order('updated_at',{ascending:false}),sb.from('profiles').select('id,username')]);
  if(a.error){$('#lista').innerHTML=`<p class="mut">No se pueden cargar las tierlists: ${esc(a.error.message)} (¿has ejecutado tierlists.sql en Supabase?)</p>`;return}
  rows=a.data||[];emp={};(b.data||[]).forEach(u=>emp[u.id]=u);draw()}
async function borrar(r){
  if(!confirm('¿Eliminar la tierlist «'+r.titulo+'»? Se borrará del todo.'))return;
  if(!confirm('Última confirmación: no se puede deshacer. ¿Eliminar definitivamente?'))return;
  const {data,error}=await sb.from('tierlists').delete().eq('id',r.id).select('id');
  if(error||!data?.length)return alert('No se pudo eliminar: '+(error?.message||'sin permiso'));
  const p=tlRutas(r.datos);if(p.length)sb.storage.from(TL_BUCKET).remove(p);
  load()}
$('#lista').onclick=e=>{const b=e.target.closest('button[data-a]');if(!b)return;
  const r=rows.find(x=>x.id==b.closest('[data-id]').dataset.id);if(r)borrar(r)};
$('#q').oninput=draw;
addEventListener('claudio:tierlist',()=>{if(me)load()});   // Claudio ha creado o editado una tierlist
(async()=>{
  const {data:{session}}=await sb.auth.getSession();
  if(!session)return location.replace('index.html');
  const {data}=await sb.from('profiles').select('*').eq('id',session.user.id).maybeSingle();
  if(!data||!data.active)return location.replace('index.html');
  me=data;$('#nueva').hidden=!canTier();await load()})();
