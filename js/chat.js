// ---------- Chat ----------
const seen=new Set();
const TITULO_BASE=document.title;
const salaIc=n=>`<svg class="ic"><use href="#${n}"/></svg>`;   // iconos del sprite de index.html
const enIA=()=>typeof modoIA!='undefined'&&modoIA;

// ----- Mensajes no leídos (la última lectura de cada sala se guarda en este navegador) -----
const noLeidos={};let iaNoLeidos=0,ultTs=null,gchan=null;
const LK=()=>'chat_leido_'+(me?.id||'');
const leidoMap=()=>{try{return JSON.parse(localStorage[LK()]||'{}')}catch{return{}}};
const guardaLeido=m=>{try{localStorage[LK()]=JSON.stringify(m)}catch{}};
const chatVisible=()=>!$('#chatBox').hidden&&!document.hidden;
const salaVista=id=>chatVisible()&&!enIA()&&room?.id==id;        // estás mirando esa sala ahora mismo

function setBadge(el,n){let b=el.querySelector(':scope>.nl');
  if(!n){if(b)b.remove();return}
  if(!b){b=document.createElement('i');b.className='nl';el.append(b)}
  b.textContent=n>99?'99+':n}
function pintaBadges(){
  document.querySelectorAll('#rooms a[data-r]').forEach(a=>setBadge(a,noLeidos[a.dataset.r]||0));
  const ia=$('#iaLink');if(ia)setBadge(ia,iaNoLeidos);
  const total=Object.values(noLeidos).reduce((s,n)=>s+n,0)+iaNoLeidos;
  setBadge($('#chatBtn'),total);
  document.title=(total?`(${total}) `:'')+TITULO_BASE}
function marcarLeido(id,ts){
  const m=leidoMap(),nuevo=ts||new Date().toISOString();
  if(!m[id]||new Date(nuevo)>new Date(m[id]))m[id]=nuevo;          // la marca nunca retrocede
  guardaLeido(m);noLeidos[id]=0;pintaBadges()}
async function contarNoLeidos(){
  if(!me||!rl.length)return;
  const desde=new Date(Date.now()-14*864e5).toISOString();
  const {data,error}=await sb.from('messages').select('room_id,created_at').neq('user_id',me.id).gte('created_at',desde).order('created_at',{ascending:false}).limit(500);
  if(error)return;
  const m=leidoMap();let cambio=false;
  rl.forEach(r=>{if(!m[r.id]){m[r.id]=(data||[]).find(x=>x.room_id==r.id)?.created_at||new Date().toISOString();cambio=true}});   // sala nueva para este navegador: todo lo anterior cuenta como leído
  if(cambio)guardaLeido(m);
  const n={};(data||[]).forEach(x=>{if(new Date(x.created_at)>new Date(m[x.room_id]))n[x.room_id]=(n[x.room_id]||0)+1});
  rl.forEach(r=>{if(salaVista(r.id)){if(n[r.id])marcarLeido(r.id,ultTs);noLeidos[r.id]=0}else noLeidos[r.id]=n[r.id]||0});
  pintaBadges()}
// Un solo canal escucha los mensajes nuevos de todas tus salas
function escucharTodo(){
  if(gchan||!me)return;
  gchan=sb.channel('notif-'+me.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages'},p=>{
    const m=p.new;if(!m||m.user_id==me.id)return;
    const r=rl.find(x=>x.id==m.room_id);
    if(!r){loadRooms().then(contarNoLeidos);return}                // sala que aún no conocía
    if(salaVista(m.room_id)){marcarLeido(m.room_id,m.created_at);return}
    noLeidos[m.room_id]=(noLeidos[m.room_id]||0)+1;pintaBadges();
    if(typeof toast=='function')toast(m.content,{titulo:(users[m.user_id]?.username||'Mensaje nuevo')+' · '+r.name,
      onClick:()=>{$('#chatBox').hidden=false;openRoom(r)}})}).subscribe()}

addEventListener('claudio:listo',()=>{if(typeof claudioVisible=='function'&&claudioVisible())return;iaNoLeidos++;pintaBadges()});
addEventListener('claudio:abierto',()=>{iaNoLeidos=0;pintaBadges()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;
  if(room&&salaVista(room.id))marcarLeido(room.id,ultTs);
  if(chatVisible()&&enIA()){iaNoLeidos=0;pintaBadges()}});

$('#chatBtn').onclick=()=>{const cb=$('#chatBox');cb.hidden=!cb.hidden;$('#msgs').scrollTop=1e9;
  if(!cb.hidden){if(enIA()){iaNoLeidos=0;pintaBadges()}else if(room)marcarLeido(room.id,ultTs)}};

async function loadRooms(){
  const {data,error}=await sb.from('rooms').select('id,name,is_global').order('is_global',{ascending:false}).order('name');
  rl=data||[];
  $('#rooms').innerHTML=rl.map(r=>`<a data-r="${r.id}" class="${room?.id==r.id?'on':''}">${r.is_global?salaIc('i-globe'):'<span class="hs">#</span>'}${esc(r.name)}</a>`).join('')
    +(typeof iaOpen=='function'?`<a id="iaLink" class="${enIA()?'on':''}">${salaIc('i-bot')}Claudio</a>`:'')
    +'<button class="g" id="nr">＋ Nuevo chat</button>';
  $('#rooms').onclick=e=>{
    const a=e.target.closest('a[data-r]');if(a)openRoom(rl.find(r=>r.id==a.dataset.r));
    if(e.target.closest('#nr'))newRoom();
    if(e.target.closest('#iaLink')&&typeof iaOpen=='function'){iaNoLeidos=0;pintaBadges();iaOpen()}};
  pintaBadges();
  if(error){if(!room)$('#msgs').innerHTML=`<p class="mut">No se pueden cargar los chats: ${esc(error.message)}</p>`}
  else if(!rl.length){if(!room)$('#msgs').innerHTML='<p class="mut">No hay chats disponibles. Ejecuta sql/reparar.sql en Supabase.</p>'}
  else{const w=localStorage.chat_open,t=w&&rl.find(r=>r.id==w);
    if(t){localStorage.removeItem('chat_open');$('#chatBox').hidden=false;openRoom(t)}   // viene del directorio
    else if(!room)openRoom(rl[0]);
    escucharTodo();contarNoLeidos()}
}
setInterval(()=>{if(me){loadRooms();loadUsers()}},20000);
async function openRoom(r){
  if(typeof iaClose=='function')iaClose();room=r;seen.clear();ultTs=null;if(chan)sb.removeChannel(chan);
  document.querySelectorAll('#rooms a').forEach(a=>a.classList.toggle('on',a.dataset.r==r.id));
  const {data}=await sb.from('messages').select('*').eq('room_id',r.id).order('created_at',{ascending:false}).limit(100);
  $('#msgs').innerHTML='';(data||[]).reverse().forEach(addMsg);
  if(chatVisible())marcarLeido(r.id,ultTs);
  chan=sb.channel('room-'+r.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:'room_id=eq.'+r.id},p=>addMsg(p.new)).subscribe();
}
function addMsg(m){if(seen.has(m.id))return;seen.add(m.id);
  if(!ultTs||new Date(m.created_at)>new Date(ultTs))ultTs=m.created_at;
  const u=users[m.user_id],d=document.createElement('div');d.className='m';
  d.innerHTML=`<img class="ma" src="${esc(u?.avatar_url||ini(u?.username))}" alt=""><div><b>${esc(u?.username||'?')}</b><small>${new Date(m.created_at).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'})}</small><br>${esc(m.content)}</div>`;
  $('#msgs').append(d);$('#msgs').scrollTop=1e9}
$('#msgForm').onsubmit=async e=>{e.preventDefault();const v=$('#msgIn').value.trim();if(!v)return;
  if(!room)return alert('No hay ningún chat seleccionado. Si la lista está vacía, ejecuta sql/reparar.sql en Supabase.');
  $('#msgIn').value='';
  const {data,error}=await sb.from('messages').insert({room_id:room.id,content:v}).select().single();
  if(error){$('#msgIn').value=v;alert('No se pudo enviar el mensaje: '+error.message)}else addMsg(data)};
function newRoom(){
  modal(`<h2>Nuevo chat</h2><form id="rf"><label>Nombre<input name="n" required></label>
   <label>Participantes (Ctrl/Cmd para elegir varios)<select name="m" multiple size="6">${Object.values(users).filter(u=>u.id!=me.id&&u.active).map(u=>`<option value="${u.id}">${esc(u.username)}</option>`).join('')}</select></label>
   <button>Crear chat</button></form>`);
  $('#rf').onsubmit=async e=>{e.preventDefault();const f=e.target;
    const {data:r,error}=await sb.from('rooms').insert({name:f.n.value.trim(),created_by:me.id}).select().single();
    if(error)return alert(error.message);
    const ids=[me.id,...[...f.m.selectedOptions].map(o=>o.value)];
    await sb.from('room_members').insert(ids.map(user_id=>({room_id:r.id,user_id})));
    $('#dlg').close();room=null;await loadRooms();openRoom(rl.find(x=>x.id==r.id))};
}