// ---------- Configuración ----------
// Reduce la foto a 256 px y la convierte a JPG antes de subirla (ligera y siempre en el mismo formato)
const avatarBlob=(file,max=256)=>new Promise((ok,ko)=>{const im=new Image(),u=URL.createObjectURL(file);
  im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas'),x=c.getContext('2d');
    c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
    x.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(b=>b?ok(b):ko(new Error('No se pudo procesar la imagen')),'image/jpeg',.85)};
  im.onerror=()=>ko(new Error('Imagen no válida'));im.src=u});

const ico=n=>`<svg class="ic"><use href="#${n}"/></svg>`;

$('#gear').onclick=()=>{
  const dlg=$('#dlg');
  modal(`<div class="cfg-h"><h2>Configuración</h2><small>Gestiona tu perfil, la apariencia y la seguridad de tu cuenta.</small></div>
  <form id="cf" class="cfg">
   <div class="cfg-body">
    <section class="cfg-s">
      <h3>${ico('i-user')}Perfil</h3>
      <div class="cfg-av">
        <img id="cfav" src="${esc(me.avatar_url||ini(me.username))}" alt="Tu foto de perfil">
        <div><b>${esc(me.username)}</b><small>Rango: ${esc(me.role)}</small>
          <label class="cfg-fl">Cambiar foto<input name="f" type="file" accept="image/*" hidden></label></div>
      </div>
      <label>Nombre de usuario<input name="u" value="${esc(me.username)}" required></label>
      <label>Correo electrónico<input name="e" type="email" value="${esc(me.email)}" required></label>
      <label>Perfil de Steam (ID o enlace de tu perfil)<input name="s" value="${esc(me.steam||'')}" placeholder="https://steamcommunity.com/id/tunombre"></label>
    </section>
    <div class="cfg-col">
      <section class="cfg-s">
        <h3>${ico('i-palette')}Apariencia</h3>
        <div class="cfg-tema">
          <label class="cfg-op"><input type="radio" name="t" value="light"><span class="pv pv-l"><i></i><i></i></span><b>Claro</b></label>
          <label class="cfg-op"><input type="radio" name="t" value="dark"><span class="pv pv-d"><i></i><i></i></span><b>Oscuro</b></label>
        </div>
      </section>
      <section class="cfg-s">
        <h3>${ico('i-lock')}Seguridad</h3>
        <label>Contraseña actual<input name="pa" type="password" autocomplete="current-password" placeholder="Solo si vas a cambiarla"></label>
        <label>Nueva contraseña<input name="p" type="password" autocomplete="new-password" placeholder="Mínimo 6 caracteres"></label>
        <label>Repite la nueva contraseña<input name="p2" type="password" autocomplete="new-password" placeholder="Escríbela otra vez"></label>
        <label class="cfg-ck"><input type="checkbox" id="vp"> Mostrar contraseñas</label>
        <small>Déjalas vacías si no quieres cambiar la contraseña.</small>
      </section>
    </div>
   </div>
   <div class="cfg-f"><small id="cm"></small><span class="sp"></span>
     <button type="button" class="g" id="out">Cerrar sesión</button><button>Guardar cambios</button></div>
  </form>`);
  dlg.classList.add('cfg');dlg.addEventListener('close',()=>dlg.classList.remove('cfg'),{once:true});   // la ventana grande solo vale para este menú
  const f=$('#cf'),cm=$('#cm');
  f.t.value=localStorage.theme||'light';
  const msg=(t,tipo)=>{cm.textContent=t;cm.className=tipo?'cfg-'+tipo:''};
  $('#vp').onchange=e=>[f.pa,f.p,f.p2].forEach(i=>i.type=e.target.checked?'text':'password');
  f.f.onchange=()=>{const x=f.f.files[0];if(x)$('#cfav').src=URL.createObjectURL(x)};   // vista previa de la foto nueva
  $('#out').onclick=async()=>{await sb.auth.signOut();location.reload()};

  f.onsubmit=async e=>{e.preventDefault();const avisos=[];let url=me.avatar_url;msg('');
    // Cambiar la contraseña exige: la actual, la nueva y repetir la nueva. Si algo falla no se guarda nada.
    const cambia=!!(f.pa.value||f.p.value||f.p2.value);
    if(cambia){
      if(!f.pa.value)return msg('Escribe tu contraseña actual para poder cambiarla','bad');
      if(!f.p.value)return msg('Escribe la nueva contraseña','bad');
      if(f.p.value.length<6)return msg('La nueva contraseña debe tener al menos 6 caracteres','bad');
      if(!f.p2.value)return msg('Repite la nueva contraseña','bad');
      if(f.p.value!==f.p2.value)return msg('Las dos contraseñas nuevas no coinciden','bad');
      if(f.p.value===f.pa.value)return msg('La contraseña nueva debe ser distinta de la actual','bad');
      msg('Comprobando tu contraseña actual…');
      const {data:{user}}=await sb.auth.getUser();
      const {error:ea}=await sb.auth.signInWithPassword({email:user?.email||me.email,password:f.pa.value});
      if(ea)return msg('La contraseña actual no es correcta','bad')}
    msg('Guardando…');
    if(f.f.files[0]){const path=`${me.id}/avatar`;
      try{const blob=await avatarBlob(f.f.files[0]);
        const {error}=await sb.storage.from('avatars').upload(path,blob,{upsert:true,contentType:'image/jpeg'});
        if(error)avisos.push('Foto: '+error.message+(/row-level security/i.test(error.message)?' (faltan las políticas del bucket «avatars»: ejecuta admin-resenas-y-avatares.sql en Supabase)':''));
        else url=sb.storage.from('avatars').getPublicUrl(path).data.publicUrl+'?t='+Date.now()}
      catch(x){avisos.push('Foto: '+x.message)}}
    const r=await sb.from('profiles').update({username:f.u.value.trim(),email:f.e.value,avatar_url:url,steam:steamRef(f.s.value)||null}).eq('id',me.id);
    if(r.error)avisos.push('Perfil: '+r.error.message);
    const up={};if(f.e.value!==me.email)up.email=f.e.value;if(cambia)up.password=f.p.value;
    if(Object.keys(up).length){const {error}=await sb.auth.updateUser(up);if(error)avisos.push(error.message)}
    theme(f.t.value);
    if(!avisos.length){Object.assign(me,{username:f.u.value.trim(),email:f.e.value,avatar_url:url,steam:steamRef(f.s.value)||null});users[me.id]=me;head();renderGrid()}
    if(!avisos.some(m=>/contrase|password/i.test(m)))f.pa.value=f.p.value=f.p2.value='';   // si falló lo de la contraseña, se conservan los campos para corregirlo
    avisos.length?msg(avisos.join(' · '),'bad'):msg('Cambios guardados ✔','ok')};
};
