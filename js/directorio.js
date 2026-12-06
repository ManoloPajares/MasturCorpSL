// ---------- Directorio de empleados: iniciar o retomar un chat privado ----------
let list=[],directos={};                       // directos: id del empleado -> id de la sala que ya tenéis en común

function draw(){
  const q=$('#q').value.trim().toLowerCase();
  const rows=list.filter(u=>!q||(u.username+' '+u.role).toLowerCase().includes(q));
  $('#emp').innerHTML=`<small>${rows.length} empleado${rows.length==1?'':'s'}</small><div class="elist">`
    +rows.map(u=>{const yo=u.id==me.id,txt=directos[u.id]?'Ir al chat':'Iniciar chat';
      return `<div class="drow"><img src="${esc(u.avatar_url||ini(u.username))}" alt=""><b>${esc(u.username)}${yo?' <small>(tú)</small>':''}</b><span class="rol">${esc(u.role)}</span>`
        +(yo?'<span></span>':`<button type="button" data-u="${u.id}" data-t="${txt}">${txt}</button>`)+'</div>'}).join('')
    +'</div>'+(rows.length?'':'<p class="mut">Ningún empleado coincide.</p>')}

async function load(){
  const {data,error}=await sb.from('profiles').select('id,username,role,active,avatar_url').order('username');
  if(error){$('#emp').innerHTML=`<p class="mut">No se puede cargar el directorio: ${esc(error.message)}</p>`;return}
  list=(data||[]).filter(u=>u.active);
  const {data:d}=await sb.rpc('chats_directos');   // si aún no existe en Supabase, simplemente no se distingue «Ir al chat»
  directos={};(d||[]).forEach(x=>directos[x.otro]=x.sala);
  draw()}

$('#q').oninput=draw;
$('#emp').onclick=async e=>{const b=e.target.closest('button[data-u]');if(!b)return;
  b.disabled=true;b.textContent='Abriendo…';
  const {data,error}=await sb.rpc('chat_directo',{otro:b.dataset.u});
  if(error||!data){b.disabled=false;b.textContent=b.dataset.t;
    return alert('No se pudo abrir la conversación: '+(error?.message||'respuesta vacía')+'\n\n¿Has ejecutado chat-directo.sql en Supabase?')}
  localStorage.chat_open=data;location.href='index.html'};   // el panel abre ese chat al cargar

// Arranque: cualquier empleado activo con sesión
(async()=>{
  const {data:{session}}=await sb.auth.getSession();
  if(!session)return location.replace('index.html');
  const {data}=await sb.from('profiles').select('*').eq('id',session.user.id).maybeSingle();
  if(!data||!data.active)return location.replace('index.html');
  me=data;await load()})();
