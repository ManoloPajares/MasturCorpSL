// ---------- Creador de anuncios (administradores y developers). Con ?editar=ID edita uno existente ----------
const ID=new URLSearchParams(location.search).get('editar'),f=$('#af');
let orig=null,ultima='';
const filaC=(c={})=>`<div class="an-row"><select>${Object.entries(AN_CAMBIOS).map(([k,v])=>`<option value="${k}"${k==(c.t||'nuevo')?' selected':''}>${v}</option>`).join('')}</select>`
  +`<input maxlength="300" placeholder="Qué ha cambiado" value="${esc(c.x||'')}"><button type="button" class="g" data-x title="Quitar">✕</button></div>`;
const cambios=()=>[...$('#cams').children].map(r=>({t:r.querySelector('select').value,x:r.querySelector('input').value.trim()})).filter(c=>c.x);
const url=u=>{u=u.trim();return u?(safeUrl(u)||safeUrl('https://'+u)||null):null};
const leer=()=>({titulo:f.titulo.value.trim(),version:f.version.value.trim(),tipo:f.tipo.value,resumen:f.resumen.value.trim()||null,
  descripcion:f.descripcion.value.trim()||null,cambios:cambios(),nota:f.nota.value.trim()||null,imagen:url(f.imagen.value),
  enlace:url(f.enlace.value),enlace_texto:f.enlace_texto.value.trim()||null,importante:f.importante.checked,popup:f.popup.checked});
const auto=()=>anSiguiente(ultima,f.bump.value);
function autoTxt(){$('#vauto').textContent=f.version.value.trim()?'':'Versión automática: '+anVersion(auto())+(ultima?' (la anterior es '+anVersion(ultima)+')':' (es el primer anuncio con versión)')}

async function guardar(pub){
  const d=leer(),m=$('#em');m.textContent='';
  if(!d.titulo)return m.textContent='Escribe un título.';
  if(!d.version)d.version=auto();
  d.publicado=pub;
  const bs=[...document.querySelectorAll('.rs-act button')];bs.forEach(b=>b.disabled=true);
  const r=ID?await sb.from('announcements').update(d).eq('id',ID).select('id'):await sb.from('announcements').insert(d).select('id');
  bs.forEach(b=>b.disabled=false);
  if(r.error||!r.data?.length)return m.textContent='No se pudo guardar: '+(r.error?.message||'sin permiso')+' (¿has ejecutado anuncios.sql en Supabase?)';
  location.href='admin-anuncios.html'}

$('#addC').onclick=()=>{$('#cams').insertAdjacentHTML('beforeend',filaC());$('#cams').lastElementChild.querySelector('input').focus()};
$('#cams').onclick=e=>{const b=e.target.closest('[data-x]');if(b)b.parentElement.remove()};
f.bump.onchange=autoTxt;f.version.oninput=autoTxt;
$('#prev').onclick=()=>{const d=leer();if(!d.titulo)return $('#em').textContent='Escribe un título.';
  $('#dlg').style.width='min(720px,96vw)';
  modal('<h2>Vista previa</h2>'+anHTML({...d,version:d.version||auto(),publicado:true,publicado_en:new Date().toISOString()}))};
$('#pub').onclick=()=>guardar(true);
$('#bor').onclick=()=>guardar(false);

(async()=>{
  const {data:{session}}=await sb.auth.getSession();
  if(!session)return location.replace('index.html');
  const {data}=await sb.from('profiles').select('*').eq('id',session.user.id).maybeSingle();
  if(!data||!data.active)return location.replace('index.html');
  me=data;if(!canAnuncios())return location.replace('index.html');
  f.tipo.innerHTML=AN_TIPOS.map(t=>`<option>${t}</option>`).join('');
  if(ID){
    const {data:a}=await sb.from('announcements').select('*').eq('id',ID).maybeSingle();
    if(!a){f.innerHTML='<p class="mut">No se encuentra el anuncio.</p>';return}
    orig=a;$('#ttl').textContent='Editar anuncio';
    for(const k of ['titulo','version','resumen','descripcion','nota','imagen','enlace','enlace_texto'])f[k].value=a[k]||'';
    if(![...f.tipo.options].some(o=>o.value==a.tipo))f.tipo.add(new Option(a.tipo));
    f.tipo.value=a.tipo;f.importante.checked=!!a.importante;f.popup.checked=!!a.popup;
    $('#cams').innerHTML=(a.cambios||[]).map(filaC).join('')||filaC();
    if(a.publicado){$('#pub').textContent='Guardar cambios';$('#bor').hidden=true}
  }else $('#cams').innerHTML=filaC();
  ultima=await anUltimaVersion(ID);autoTxt()})();
