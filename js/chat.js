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
    if(typeof toast=='function')toast(m.content||(m.adjuntos?.length?'📎 '+m.adjuntos[0].n:''),{titulo:(users[m.user_id]?.username||'Mensaje nuevo')+' · '+r.name,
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
  if(typeof iaClose=='function')iaClose();room=r;limpiaPend();seen.clear();ultTs=null;if(chan)sb.removeChannel(chan);
  document.querySelectorAll('#rooms a').forEach(a=>a.classList.toggle('on',a.dataset.r==r.id));
  const {data}=await sb.from('messages').select('*').eq('room_id',r.id).order('created_at',{ascending:false}).limit(100);
  $('#msgs').innerHTML='';(data||[]).reverse().forEach(addMsg);
  if(chatVisible())marcarLeido(r.id,ultTs);
  chan=sb.channel('room-'+r.id).on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:'room_id=eq.'+r.id},p=>addMsg(p.new)).subscribe();
}
function addMsg(m){if(seen.has(m.id))return;seen.add(m.id);
  if(!ultTs||new Date(m.created_at)>new Date(ultTs))ultTs=m.created_at;
  const u=users[m.user_id],d=document.createElement('div');d.className='m';
  d.innerHTML=`<img class="ma" src="${esc(u?.avatar_url||ini(u?.username))}" alt=""><div><b>${esc(u?.username||'?')}</b><small>${new Date(m.created_at).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'})}</small><br>${esc(m.content)}${adjHTML(m.adjuntos)}</div>`;
  $('#msgs').append(d);resuelveImgs(d);$('#msgs').scrollTop=1e9}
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

// ---------- Adjuntos: archivos e imágenes (bucket privado «chat-files», enlaces firmados) ----------
const BUCKET='chat-files',MAX_B=10*1024*1024,MAX_N=5,BLOQ=/\.(exe|bat|cmd|com|scr|msi|vbs|ps1|jar|dll)$/i;
const ES_IMG=t=>/^image\/(jpeg|png|gif|webp)$/.test(t||'');
const tam=n=>n<1024?n+' B':n<1048576?Math.round(n/1024)+' KB':(n/1048576).toFixed(1)+' MB';
const aviso=t=>typeof toast=='function'?toast(t,{titulo:'Adjuntos'}):alert(t);
const nombreSeguro=n=>String(n).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w.-]+/g,'_').slice(-80)||'archivo';
let pend=[],enviando=false;

const adjHTML=a=>Array.isArray(a)&&a.length?'<div class="adj">'+a.map(x=>ES_IMG(x.t)
  ?`<img class="adj-i" data-p="${esc(x.p)}" data-n="${esc(x.n)}" alt="${esc(x.n)}" title="${esc(x.n)}">`
  :`<a class="adj-f" data-p="${esc(x.p)}" data-n="${esc(x.n)}" title="Descargar"><svg class="ic"><use href="#i-clip"/></svg><span>${esc(x.n)}</span><small>${tam(x.s||0)}</small></a>`).join('')+'</div>':'';

const urlCache=new Map();                                   // enlaces firmados (válidos 1 h, se reutilizan 50 min)
async function urlAdj(p,descarga){
  const k=p+(descarga?'|d':''),c=urlCache.get(k);
  if(c&&c.t>Date.now())return c.u;
  const {data,error}=await sb.storage.from(BUCKET).createSignedUrl(p,3600,descarga?{download:descarga}:undefined);
  if(error||!data)return null;
  urlCache.set(k,{u:data.signedUrl,t:Date.now()+3000e3});return data.signedUrl}
function resuelveImgs(el){
  el.querySelectorAll('img.adj-i:not([src])').forEach(async i=>{
    const u=await urlAdj(i.dataset.p);
    if(u){i.onload=()=>{$('#msgs').scrollTop=1e9};i.src=u}else i.alt='No se pudo cargar la imagen'})}
const descargar=u=>{const a=document.createElement('a');a.href=u;a.rel='noopener';document.body.append(a);a.click();a.remove()};

$('#msgs').addEventListener('click',async e=>{
  const i=e.target.closest('img.adj-i'),f=e.target.closest('a.adj-f');
  if(i&&i.src){const dlg=$('#dlg');if(dlg.open)return;
    dlg.classList.add('adj-dlg');dlg.addEventListener('close',()=>dlg.classList.remove('adj-dlg'),{once:true});
    modal(`<img class="adj-big" src="${esc(i.src)}" alt="${esc(i.dataset.n)}"><div class="adj-bar"><b>${esc(i.dataset.n)}</b><button type="button" class="g" id="adjDl">Descargar</button></div>`);
    $('#adjDl').onclick=async()=>{const u=await urlAdj(i.dataset.p,i.dataset.n);if(u)descargar(u);else aviso('No se pudo descargar la imagen.')}}
  else if(f){const u=await urlAdj(f.dataset.p,f.dataset.n);if(u)descargar(u);else aviso('No se pudo abrir el archivo.')}});

// ----- Archivos pendientes de enviar -----
const thumb=f=>f._u||(f._u=URL.createObjectURL(f));
function pintaPend(){
  const l=$('#attList');l.hidden=!pend.length;
  l.innerHTML=pend.map((f,i)=>`<div class="att">${ES_IMG(f.type)?`<img src="${esc(thumb(f))}" alt="">`:'<svg class="ic"><use href="#i-clip"/></svg>'}<span>${esc(f.name)}</span><small>${tam(f.size)}</small><button type="button" data-x="${i}" title="Quitar" aria-label="Quitar">✕</button></div>`).join('')}
function limpiaPend(){pend.forEach(f=>f._u&&URL.revokeObjectURL(f._u));pend=[];if($('#attList'))pintaPend()}
function addFiles(list){
  for(const f of list){
    if(pend.length>=MAX_N){aviso(`Máximo ${MAX_N} archivos por mensaje.`);break}
    if(!f.size){aviso(`«${f.name}» está vacío.`);continue}
    if(f.size>MAX_B){aviso(`«${f.name}» pesa más de 10 MB.`);continue}
    if(BLOQ.test(f.name)){aviso(`«${f.name}»: este tipo de archivo no se puede enviar.`);continue}
    pend.push(f)}
  pintaPend()}
// Las fotos grandes se reducen a 1600 px antes de subirlas
const reducirImg=(file,max=1600)=>new Promise(ok=>{
  if(!/^image\/(jpeg|png|webp)$/.test(file.type))return ok(file);
  const im=new Image(),u=URL.createObjectURL(file);
  im.onload=()=>{URL.revokeObjectURL(u);const k=Math.min(1,max/Math.max(im.width,im.height));
    if(k==1)return ok(file);
    const c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);
    c.getContext('2d').drawImage(im,0,0,c.width,c.height);
    c.toBlob(b=>ok(b?new File([b],file.name,{type:b.type}):file),file.type,.88)};
  im.onerror=()=>{URL.revokeObjectURL(u);ok(file)};im.src=u});

$('#attBtn').onclick=()=>$('#attIn').click();
$('#attIn').onchange=e=>{addFiles(e.target.files);e.target.value=''};
$('#attList').onclick=e=>{const b=e.target.closest('[data-x]');if(!b)return;
  const f=pend.splice(+b.dataset.x,1)[0];if(f&&f._u)URL.revokeObjectURL(f._u);pintaPend()};
$('#msgIn').addEventListener('paste',e=>{const fs=[...(e.clipboardData?.files||[])];if(fs.length){e.preventDefault();addFiles(fs)}});
const cbx=$('#chatBox');
cbx.addEventListener('dragover',e=>{if(!enIA()&&e.dataTransfer?.types?.includes('Files')){e.preventDefault();cbx.classList.add('soltar')}});
cbx.addEventListener('dragleave',e=>{if(!cbx.contains(e.relatedTarget))cbx.classList.remove('soltar')});
cbx.addEventListener('drop',e=>{cbx.classList.remove('soltar');if(enIA())return;
  if(e.dataTransfer?.files?.length){e.preventDefault();addFiles(e.dataTransfer.files)}});

// ----- Enviar (texto y/o archivos) -----
$('#msgForm').onsubmit=async e=>{e.preventDefault();
  const v=$('#msgIn').value.trim();if((!v&&!pend.length)||enviando)return;
  if(!room)return alert('No hay ningún chat seleccionado. Si la lista está vacía, ejecuta sql/reparar.sql en Supabase.');
  const btn=e.target.querySelector('button:not([type=button])'),txt=btn.textContent,adj=[],subidos=[];
  enviando=true;btn.disabled=true;if(pend.length)btn.textContent='Subiendo…';
  try{
    for(const f0 of pend){
      const f=await reducirImg(f0),path=`${room.id}/${crypto.randomUUID()}-${nombreSeguro(f0.name)}`;
      const {error}=await sb.storage.from(BUCKET).upload(path,f,{contentType:f.type||'application/octet-stream'});
      if(error)throw new Error(`«${f0.name}»: ${error.message}`+(/row-level|not found|bucket/i.test(error.message)?' (¿has ejecutado sql/chat-adjuntos.sql en Supabase?)':''));
      subidos.push(path);adj.push({p:path,n:f0.name.slice(0,120),t:f.type||'application/octet-stream',s:f.size})}
    const fila={room_id:room.id,content:v};if(adj.length)fila.adjuntos=adj;
    const {data,error}=await sb.from('messages').insert(fila).select().single();
    if(error)throw new Error(error.message+(adj.length?' (¿has ejecutado sql/chat-adjuntos.sql en Supabase?)':''));
    $('#msgIn').value='';limpiaPend();addMsg(data)}
  catch(x){if(subidos.length)sb.storage.from(BUCKET).remove(subidos);alert('No se pudo enviar el mensaje: '+x.message)}
  enviando=false;btn.disabled=false;btn.textContent=txt};