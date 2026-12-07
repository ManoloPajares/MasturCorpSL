// ---------- Acceso ----------
$('#login').onsubmit=async e=>{e.preventDefault();const f=e.target;let em=f.user.value.trim();
  if(!em.includes('@')){const {data}=await sb.rpc('email_for_username',{u:em});em=data||''}
  const {error}=em?await sb.auth.signInWithPassword({email:em,password:f.pass.value}):{error:true};
  if(error)$('#err').textContent='Usuario o contraseña incorrectos';else{$('#err').textContent='';boot()}};
async function boot(){
  const {data:{session}}=await sb.auth.getSession();
  if(!session){$('#app').hidden=true;$('#login').hidden=false;return}
  const {data,error}=await sb.from('profiles').select('*').eq('id',session.user.id).maybeSingle();
  if(!data||!data.active){await sb.auth.signOut();
    $('#err').textContent=error?'No se pudo leer el perfil: '+error.message:!data?'Este usuario no tiene perfil. Avisa a un administrador.':'Cuenta desactivada';
    $('#login').hidden=false;return}
  me=data;layout=fixLayout(me.layout||DEF);
  await loadUsers();
  $('#login').hidden=true;$('#app').hidden=false;$('#navAdmin').hidden=!isAdmin();$('#navAnun').hidden=!canAnuncios();head();renderGrid();loadRooms();
  if(typeof mostrarAnuncio=='function')setTimeout(mostrarAnuncio,600);
}
async function loadUsers(){const {data}=await sb.from('profiles').select('*').order('username');users={};(data||[]).forEach(u=>users[u.id]=u)}
function head(){$('#who').textContent=me.username;$('#av').src=me.avatar_url||ini(me.username)}
