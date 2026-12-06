// ---------- Chat ----------
const seen=new Set();
const salaIc=n=>`<svg class="ic"><use href="#${n}"/></svg>`;   // iconos del sprite de index.html
$('#chatBtn').onclick=()=>{$('#chatBox').hidden=!$('#chatBox').hidden;$('#msgs').scrollTop=1e9};
async function loadRooms(){
  const {data,error}=await sb.from('rooms').select('id,name,is_global').order('is_global',{ascending:false}).order('name');
  rl=data||[];
  $('#rooms').innerHTML=rl.map(r=>`<a data-r="${r.id}" class="${room?.id==r.id?'on':''}">${r.is_global?salaIc('i-globe'):'<span class="hs">#</span>'}${esc(r.name)}</a>`).join('')
    +(typeof iaOpen=='function'?`<a id="iaLink" class="${typeof modoIA!='undefined'&&modoIA?'on':''}">${salaIc('i-bot')}Claudio</a>`:'')
    +'<button class="g" id="nr">＋ Nuevo chat</button>';
  $('#rooms').onclick=e=>{
    const a=e.target.closest('a[data-r]');if(a)openRoom(rl.find(r=>r.id==a.dataset.r));
    if(e.target.closest('#nr'))newRoom();
    if(e.target.closest('#iaLink')&&typeof iaOpen=='function')iaOpen()};
  if(error){if(!room)$('#msgs').innerHTML=`<p class="mut">No se pueden cargar los chats: ${esc(error.message)}</p>`}
  else if(!rl.length){if(!room)$('#msgs').innerHTML='<p class="mut">No hay chats disponibles. Ejecuta sql/reparar.sql en Supabase.</p>'}
  else{const w=localStorage.chat_open,t=w&&rl.find(r=>r.id==w);
    if(t){localStorage.removeItem('chat_open');$('#chatBox').hidden=false;openRoom(t)}   // viene del directorio
    else if(!room)openRoom(rl[0])}
}
setInterval(()=>{if(me){loadRooms();loadUsers()}},20000);
async function openRoom(r){
  if(typeof iaClose=='function')iaClose();room=r;seen.clear();if(chan)sb.removeChannel(chan);
  document.querySelectorAll('#rooms a').forEach(a=>a.classList.toggle('on',a.dataset.r==r.id));
  const {data}=await sb.from('messages').select('*').eq('room_id',r.id).order('created_at',{ascending:false}).limit(100);
  $('#msgs').innerHTML='';(data||[]).reverse().forEach(addMsg);
  chan=sb.channel('room-'+r.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:'room_id=eq.'+r.id},p=>addMsg(p.new)).subscribe();
}
function addMsg(m){if(seen.has(m.id))return;seen.add(m.id);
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