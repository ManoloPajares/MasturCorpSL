// ---------- Tablón de anuncios (todos los empleados, solo lectura) ----------
let rows=[];
function draw(){
  const q=$('#q').value.trim().toLowerCase(),t=$('#ft').value;
  const v=rows.filter(a=>(!t||a.tipo==t)&&(!q||[a.titulo,a.version,a.resumen,a.descripcion,JSON.stringify(a.cambios)].join(' ').toLowerCase().includes(q)));
  $('#res').textContent=`${v.length} de ${rows.length} anuncio${rows.length==1?'':'s'}`;
  $('#lista').innerHTML=v.map(a=>anHTML(a,{ultimo:a.id==rows[0]?.id})).join('')||`<p class="mut">${rows.length?'Ningún anuncio coincide.':'Todavía no hay anuncios.'}</p>`}
async function load(){
  const {data,error}=await sb.from('announcements').select('*').eq('publicado',true).order('publicado_en',{ascending:false});
  if(error){$('#lista').innerHTML=`<p class="mut">No se puede cargar el tablón: ${esc(error.message)} (¿has ejecutado anuncios.sql en Supabase?)</p>`;return}
  rows=data||[];draw();
  if(location.hash)try{document.querySelector(location.hash)?.scrollIntoView()}catch{}
  anMarcar(rows[0])}                                           // verlo aquí cuenta como visto: no saldrá el pop-up
$('#ft').innerHTML+=AN_TIPOS.map(t=>`<option>${t}</option>`).join('');
$('#q').oninput=draw;$('#ft').onchange=draw;
(async()=>{
  const {data:{session}}=await sb.auth.getSession();
  if(!session)return location.replace('index.html');
  const {data}=await sb.from('profiles').select('*').eq('id',session.user.id).maybeSingle();
  if(!data||!data.active)return location.replace('index.html');
  me=data;await load()})();
