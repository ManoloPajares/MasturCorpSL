// ---------- Página de empleados (solo administradores) ----------
const steamId=v=>{v=String(v||'').trim();const m=v.match(/steamcommunity\.com\/(?:profiles|id)\/([^\/?#]+)/);return m?m[1]:v};
const reducir=(file,max=256)=>new Promise((ok,ko)=>{const im=new Image(),u=URL.createObjectURL(file);
  im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas'),x=c.getContext('2d');
    c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
    x.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);ok(c.toDataURL('image/jpeg',.85))};
  im.onerror=()=>ko(new Error('Imagen no válida'));im.src=u});

let list=[];
// Llama a la función «empleados» y devuelve {error} con el mensaje real si algo falla
const llamar=async(accion,datos)=>{
  const {data,error}=await sb.functions.invoke('empleados',{body:{accion,...datos}});
  if(error){let m=error.message;try{const j=await error.context.json();if(j?.error)m=j.error}catch{}
    const st=error.context?.status;
    return {error:st==404?'La función «empleados» no existe en Supabase (debe llamarse exactamente así).':m}}
  return data?.error?{error:data.error}:{data}};

function draw(){
  const q=$('#q').value.trim().toLowerCase();
  const rows=list.filter(u=>!q||[u.username,u.email,u.role].join(' ').toLowerCase().includes(q));
  $('#emp').innerHTML=`<small>${rows.length} empleado${rows.length==1?'':'s'}</small><div class="elist">`
    +rows.map(u=>`<div class="erow${u.active?'':' off'}" data-id="${u.id}"><img src="${esc(u.avatar_url||ini(u.username))}" alt="">
      <div><b>${esc(u.username)}</b>${u.id==me.id?' <small>(tú)</small>':''}<br><small>${esc(u.email)}</small></div>
      <span class="rol">${esc(u.role)}</span><span class="est">${u.active?'Activo':'Desactivado'}</span><button class="g" type="button">Editar</button></div>`).join('')
    +'</div>'+(rows.length?'':'<p class="mut">Ningún empleado coincide.</p>')}

async function load(){
  const {data,error}=await sb.from('profiles').select('*').order('username');
  if(error){$('#emp').innerHTML=`<p class="mut">No se pueden cargar los empleados: ${esc(error.message)}</p>`;return}
  list=data||[];draw()}

// Ficha para editar (u) o crear (sin u) un empleado
function ficha(u){
  const nuevo=!u,puedeBorrar=!nuevo&&u.id!=me.id;   // nadie puede eliminarse a sí mismo
  modal(`<h2>${nuevo?'Nuevo empleado':'Editar empleado'}</h2><form id="ef">
    <label>Nombre de usuario<input name="u" required maxlength="40" value="${esc(u?.username||'')}"></label>
    <label>Correo electrónico<input name="e" type="email" required value="${esc(u?.email||'')}"></label>
    <label>${nuevo?'Contraseña (mín. 6)':'Nueva contraseña (vacío = no cambiar)'}<input name="p" type="password" minlength="6" ${nuevo?'required':''} autocomplete="new-password"></label>
    <label>Rango<select name="r">${ROLES.map(r=>`<option${r==(u?.role||'Pajerillo')?' selected':''}>${r}</option>`).join('')}</select></label>
    <label>Perfil de Steam (ID o enlace)<input name="s" value="${esc(u?.steam||'')}"></label>
    <label>Foto de perfil${u?.avatar_url?' (vacío = mantener la actual)':''}<input name="f" type="file" accept="image/*"></label>
    <label style="display:flex;gap:8px;align-items:center"><input name="a" type="checkbox" ${(u?.active??true)?'checked':''} style="width:auto"> Activo (puede entrar a la intranet)</label>
    <button>${nuevo?'Crear empleado':'Guardar cambios'}</button>
    ${puedeBorrar?'<button type="button" class="g" id="edel" style="color:#c0392b;border-color:#c0392b">Eliminar empleado</button>':''}
    <small id="em"></small></form>`);
  $('#ef').onsubmit=async e=>{e.preventDefault();const f=e.target,btn=f.querySelector('button'),m=$('#em');
    btn.disabled=true;m.textContent='Guardando…';
    let avatar=null;
    if(f.f.files[0]){try{avatar=await reducir(f.f.files[0])}catch(x){btn.disabled=false;return m.textContent=x.message}}
    const {error}=await llamar(nuevo?'crear':'editar',{id:u?.id,username:f.u.value.trim(),email:f.e.value.trim(),password:f.p.value||undefined,
      role:f.r.value,active:f.a.checked,steam:steamId(f.s.value)||null,avatar});
    btn.disabled=false;
    if(error)return m.textContent=error;
    $('#dlg').close();await load()};
  if(puedeBorrar)$('#edel').onclick=async()=>{
    if(!confirm('¿Eliminar a «'+u.username+'»? Se borrará su cuenta y no podrá volver a entrar.\n\nSi solo quieres que no pueda entrar, cancela y desmarca «Activo».'))return;
    if(!confirm('Última confirmación: no se puede deshacer. ¿Eliminar definitivamente a «'+u.username+'»?'))return;
    const b=$('#edel'),m=$('#em');b.disabled=true;m.textContent='Eliminando…';
    const {error}=await llamar('borrar',{id:u.id});
    b.disabled=false;
    if(error)return m.textContent='No se pudo eliminar: '+error;
    $('#dlg').close();await load()}}

$('#q').oninput=draw;
$('#add').onclick=()=>ficha();
$('#emp').onclick=e=>{const r=e.target.closest('[data-id]');if(r)ficha(list.find(u=>u.id==r.dataset.id))};

// Arranque: solo administradores activos; el resto vuelve al panel
(async()=>{
  const {data:{session}}=await sb.auth.getSession();
  if(!session)return location.replace('index.html');
  const {data}=await sb.from('profiles').select('*').eq('id',session.user.id).maybeSingle();
  if(!data||!data.active||data.role!=='Administrador')return location.replace('index.html');
  me=data;await load()})();