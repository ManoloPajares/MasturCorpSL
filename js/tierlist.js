// ---------- Tierlist: visor para todos y editor (estilo tierlistmaker) para los roles con permiso ----------
const P=new URLSearchParams(location.search),MAX_IMG=200,root=$('#tlroot');
let ID=P.get('id'),T=null,meta={titulo:'',descripcion:'',autor:'',fecha:''},orig=[],editando=false,dirty=false,saving=false,sel=null,drag=null,urls={};
const marca=()=>{dirty=true;$('#st').textContent='Cambios sin guardar'};
const imgUrl=id=>{const i=T.imgs[id];return i?(i.u||urls[i.p]||''):''};
const lista=z=>z=='pool'?T.pool:T.tiers.find(t=>t.id==z)?.imgs;
const tlReducir=(file,max=360)=>new Promise((ok,ko)=>{const im=new Image(),u=URL.createObjectURL(file);
  im.onload=()=>{URL.revokeObjectURL(u);const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(im.width*k));c.height=Math.max(1,Math.round(im.height*k));const x=c.getContext('2d');
    x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);
    c.toBlob(b=>b?ok(b):ko(new Error('No se pudo procesar «'+file.name+'»')),'image/jpeg',.85)};
  im.onerror=()=>{URL.revokeObjectURL(u);ko(new Error('«'+file.name+'» no es una imagen válida'))};im.src=u});

// ----- Dibujo -----
const imgHTML=id=>{const i=T.imgs[id];if(!i)return '';
  return `<div class="tl-i${sel==id?' sel':''}" data-i="${id}"${editando?' draggable="true"':''} title="${esc(i.n||'')}"><img src="${esc(imgUrl(id))}" alt="${esc(i.n||'')}" draggable="false">${T.estilo.nombres&&i.n?`<span>${esc(i.n)}</span>`:''}</div>`};
function render(){
  const e=T.estilo;
  root.innerHTML=`<div class="tl" data-th="${esc(e.tema)}" data-b="${e.bordes?1:0}" data-aj="${esc(e.ajuste)}" style="--tl-img:${+e.img||80}px;--tl-lab:${+e.etiqueta||110}px;--tl-fs:${+e.letra||14}px;`
    +(e.tema=='custom'?`--tl-bg:${esc(e.fondo)};--tl-fg:${tlContraste(e.fondo)};`:'')+`">
    <div class="tl-board">${T.tiers.map((t,i)=>`<div class="tl-row"><div class="tl-lab" style="background:${esc(t.c)};color:${tlContraste(t.c)}"><span>${esc(t.n)}</span></div>`
      +`<div class="tl-zone" data-z="${t.id}">${t.imgs.map(imgHTML).join('')}</div>`
      +(editando?`<div class="tl-ctl"><button type="button" data-g="${i}" title="Ajustes de la fila" aria-label="Ajustes de la fila">⚙</button><div><button type="button" data-u="${i}" title="Subir fila" aria-label="Subir fila">▲</button><button type="button" data-d="${i}" title="Bajar fila" aria-label="Bajar fila">▼</button></div></div>`:'')
      +'</div>').join('')||'<p class="mut tl-vacio">No hay filas.</p>'}</div>`
    +(editando?`<div class="tl-pw"><h4>📌 Imágenes sin clasificar</h4><div class="tl-pool tl-zone" data-z="pool">${T.pool.map(imgHTML).join('')||'<p class="mut tl-vacio">Arrastra imágenes aquí, pégalas con Ctrl+V o usa «Añadir imágenes».</p>'}</div></div>`:'')
    +'</div>'}
function vista(){
  $('#ttl').textContent=meta.titulo||'Nueva tierlist';document.title='MasturCorp · '+(meta.titulo||'Nueva tierlist');
  $('#edBtn').hidden=!canTier()||editando;$('#sv').hidden=!editando;
  $('#meta').innerHTML=editando?`<div class="rs-s"><label>Título *<input id="mt" maxlength="120" value="${esc(meta.titulo)}" placeholder="Mi tierlist"></label>
      <label>Descripción (opcional)<input id="md" maxlength="300" value="${esc(meta.descripcion)}"></label></div>`
    :`<h1 class="tl-t">${esc(meta.titulo)}</h1>${meta.descripcion?`<p>${esc(meta.descripcion)}</p>`:''}<small>${esc(meta.autor)}${meta.fecha?' · '+esc(meta.fecha):''}</small>`;
  $('#bar').innerHTML=editando?`<button type="button" class="g" data-a="fila">＋ Fila</button><button type="button" class="g" data-a="estilo">🎨 Estilo</button>
      <button type="button" class="g" data-a="imgs">🖼 Añadir imágenes</button><button type="button" class="g" data-a="plant">📋 Plantilla de filas</button>`:'';
  if(editando){$('#mt').oninput=e=>{meta.titulo=e.target.value;$('#ttl').textContent=meta.titulo||'Nueva tierlist';marca()};$('#md').oninput=e=>{meta.descripcion=e.target.value;marca()}}
  render()}

// ----- Mover imágenes -----
function mover(id,z,idx){
  const dst=lista(z);if(!dst)return;let ant=-1;
  for(const l of [T.pool,...T.tiers.map(t=>t.imgs)]){const k=l.indexOf(id);if(k>=0){if(l===dst)ant=k;l.splice(k,1)}}
  let i=idx==null?dst.length:idx;if(ant>=0&&ant<i)i--;
  dst.splice(Math.max(0,Math.min(i,dst.length)),0,id);sel=null;marca();render()}
function indice(e,z){const k=[...z.querySelectorAll('.tl-i')];
  for(let n=0;n<k.length;n++){const r=k[n].getBoundingClientRect();if(e.clientY<r.top||(e.clientY<=r.bottom&&e.clientX<r.left+r.width/2))return n}
  return k.length}
async function addFiles(files,z){
  const f=[...files].filter(x=>x.type.startsWith('image/'));if(!f.length)return;
  let n=Object.keys(T.imgs).length;
  for(const x of f){
    if(n>=MAX_IMG){alert('Máximo '+MAX_IMG+' imágenes por tierlist.');break}
    try{const b=await tlReducir(x),id=rid();
      T.imgs[id]={n:x.name.replace(/\.[^.]+$/,'').slice(0,60),p:null,blob:b,u:URL.createObjectURL(b)};
      (lista(z||'pool')||T.pool).push(id);n++}catch(err){alert(err.message)}}
  marca();render()}

root.ondragstart=e=>{const i=e.target.closest('.tl-i');if(!i||!editando)return;drag=i.dataset.i;e.dataTransfer.setData('text/plain',drag);e.dataTransfer.effectAllowed='move';i.classList.add('arr')};
root.ondragend=()=>{drag=null;root.querySelectorAll('.arr,.over').forEach(x=>x.classList.remove('arr','over'))};
root.ondragover=e=>{const z=e.target.closest('.tl-zone');root.querySelectorAll('.over').forEach(x=>x!==z&&x.classList.remove('over'));
  if(!z||!editando)return;if(drag||e.dataTransfer?.types?.includes('Files')){e.preventDefault();z.classList.add('over')}};
root.ondrop=e=>{const z=e.target.closest('.tl-zone');if(!z||!editando)return;e.preventDefault();z.classList.remove('over');
  if(drag){const id=drag;drag=null;mover(id,z.dataset.z,indice(e,z))}
  else if(e.dataTransfer?.files?.length)addFiles(e.dataTransfer.files,z.dataset.z)};
addEventListener('dragover',e=>{if(e.dataTransfer?.types?.includes('Files'))e.preventDefault()});
addEventListener('drop',e=>{if(e.defaultPrevented||!editando)return;if(e.dataTransfer?.files?.length){e.preventDefault();addFiles(e.dataTransfer.files)}});
addEventListener('paste',e=>{if(!editando)return;const f=[...(e.clipboardData?.files||[])];if(f.length){e.preventDefault();addFiles(f)}});

// Toque / clic: selecciona una imagen y pulsa una fila (o las sin clasificar) para colocarla
root.onclick=e=>{if(!editando)return;
  const g=e.target.closest('[data-g]'),u=e.target.closest('[data-u]'),d=e.target.closest('[data-d]');
  if(g)return filaModal(+g.dataset.g);
  if(u||d){const i=+(u||d).dataset[u?'u':'d'],j=i+(u?-1:1);if(j<0||j>=T.tiers.length)return;
    [T.tiers[i],T.tiers[j]]=[T.tiers[j],T.tiers[i]];marca();return render()}
  const im=e.target.closest('.tl-i');
  if(im){sel=sel==im.dataset.i?null:im.dataset.i;root.querySelectorAll('.tl-i').forEach(x=>x.classList.toggle('sel',x.dataset.i==sel));return}
  const z=e.target.closest('.tl-zone');if(z&&sel)mover(sel,z.dataset.z)};
root.ondblclick=e=>{if(!editando)return;const im=e.target.closest('.tl-i');if(im)imgModal(im.dataset.i)};

// ----- Ventanas -----
function filaModal(i){
  const t=T.tiers[i];if(!t)return;
  modal(`<h2>Ajustes de la fila</h2><form id="ff"><label>Nombre de la fila<input name="n" maxlength="40" value="${esc(t.n)}"></label>
    <div class="tl-sw">${TL_COLORES.map(c=>`<button type="button" class="swb${c==t.c?' on':''}" data-c="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join('')}<input type="color" class="swc" value="${t.c}" title="Otro color"></div>
    <div class="tl-fb"><button type="button" class="g" data-k="arr">＋ Fila arriba</button><button type="button" class="g" data-k="aba">＋ Fila abajo</button>
    <button type="button" class="g" data-k="vac">Vaciar fila</button><button type="button" class="g peligro" data-k="del">Eliminar fila</button></div></form>`);
  const f=$('#ff'),setC=c=>{t.c=c;f.querySelectorAll('.swb').forEach(b=>b.classList.toggle('on',b.dataset.c==c));marca();render()};
  f.onsubmit=e=>e.preventDefault();
  f.n.oninput=()=>{t.n=f.n.value;marca();render()};
  f.querySelector('.tl-sw').onclick=e=>{const b=e.target.closest('.swb');if(b)setC(b.dataset.c)};
  f.querySelector('.swc').oninput=e=>setC(e.target.value);
  f.querySelector('.tl-fb').onclick=e=>{const k=e.target.closest('[data-k]')?.dataset.k;if(!k)return;
    const nueva=()=>({id:rid(),n:'Nueva fila',c:'#cccccc',imgs:[]});
    if(k=='arr'||k=='aba'){T.tiers.splice(i+(k=='aba'?1:0),0,nueva())}
    else if(k=='vac'){T.pool.push(...t.imgs);t.imgs=[]}
    else if(k=='del'){if(!confirm('¿Eliminar la fila «'+t.n+'»? Sus imágenes volverán a las sin clasificar.'))return;T.pool.push(...t.imgs);T.tiers.splice(i,1)}
    marca();render();$('#dlg').close()}}
function imgModal(id){
  const i=T.imgs[id];if(!i)return;
  modal(`<h2>Imagen</h2><form id="mf"><img class="tl-pv" src="${esc(imgUrl(id))}" alt=""><label>Nombre<input name="n" maxlength="60" value="${esc(i.n||'')}"></label>
    <button type="button" class="g peligro" id="mq">Quitar imagen de la tierlist</button></form>`);
  $('#mf').onsubmit=e=>e.preventDefault();
  $('#mf').n.oninput=e=>{i.n=e.target.value;marca();render()};
  $('#mq').onclick=()=>{if(!confirm('¿Quitar esta imagen de la tierlist?'))return;
    if(i.u&&i.blob)URL.revokeObjectURL(i.u);delete T.imgs[id];
    [T.pool,...T.tiers.map(t=>t.imgs)].forEach(l=>{const k=l.indexOf(id);if(k>=0)l.splice(k,1)});marca();render();$('#dlg').close()}}
function estiloModal(){
  const e=T.estilo;
  modal(`<h2>Estilo de la tierlist</h2><form id="ef">
    <label>Tema<select name="tema"><option value="dark">Oscuro</option><option value="light">Claro</option><option value="custom">Color personalizado</option></select></label>
    <label>Color de fondo (tema personalizado)<input type="color" name="fondo"></label>
    <label>Tamaño de las imágenes<select name="img"><option value="60">Pequeño</option><option value="80">Mediano</option><option value="100">Grande</option><option value="130">Muy grande</option></select></label>
    <label>Ajuste de la imagen<select name="ajuste"><option value="cover">Recortar para llenar el cuadro</option><option value="contain">Mostrar entera</option></select></label>
    <label>Ancho de la etiqueta<input type="range" name="etiqueta" min="70" max="220"></label>
    <label>Tamaño de letra de la etiqueta<input type="range" name="letra" min="10" max="28"></label>
    <label class="tl-ck"><input type="checkbox" name="bordes"> Líneas entre filas e imágenes</label>
    <label class="tl-ck"><input type="checkbox" name="nombres"> Mostrar el nombre bajo cada imagen</label></form>`);
  const f=$('#ef');f.tema.value=e.tema;f.fondo.value=/^#[0-9a-f]{6}$/i.test(e.fondo)?e.fondo:'#1a1a17';f.img.value=String(e.img);f.ajuste.value=e.ajuste;
  f.etiqueta.value=e.etiqueta;f.letra.value=e.letra;f.bordes.checked=!!e.bordes;f.nombres.checked=!!e.nombres;
  f.onsubmit=ev=>ev.preventDefault();
  f.oninput=f.onchange=()=>{Object.assign(T.estilo,{tema:f.tema.value,fondo:f.fondo.value,img:+f.img.value,ajuste:f.ajuste.value,etiqueta:+f.etiqueta.value,letra:+f.letra.value,bordes:f.bordes.checked,nombres:f.nombres.checked});marca();render()}}
function plantillaModal(){
  modal(`<h2>Plantilla de filas</h2><form id="pf"><label>Plantilla<select name="k">${Object.entries(TL_PLANTILLAS).map(([k,v])=>`<option value="${k}">${esc(v.n)}</option>`).join('')}</select></label>
    <small>Sustituye las filas actuales. Las imágenes colocadas vuelven a «sin clasificar».</small><button>Aplicar plantilla</button></form>`);
  $('#pf').onsubmit=e=>{e.preventDefault();T.tiers.forEach(t=>T.pool.push(...t.imgs));
    T.tiers=TL_PLANTILLAS[e.target.k.value].t.map(([n,c])=>({id:rid(),n,c,imgs:[]}));marca();render();$('#dlg').close()}}

$('#bar').onclick=e=>{const a=e.target.closest('[data-a]')?.dataset.a;
  if(a=='fila'){T.tiers.push({id:rid(),n:'Nueva fila',c:'#cccccc',imgs:[]});marca();render()}
  else if(a=='estilo')estiloModal();else if(a=='imgs')$('#fi').click();else if(a=='plant')plantillaModal()};
$('#fi').onchange=e=>{addFiles(e.target.files);e.target.value=''};
$('#edBtn').onclick=()=>{editando=true;vista()};

// ----- Guardar -----
async function guardar(){
  if(saving)return;
  const titulo=meta.titulo.trim(),btn=$('#sv');
  if(!titulo)return alert('Escribe un título para la tierlist.');
  saving=true;btn.disabled=true;btn.textContent='Guardando…';
  try{
    for(const [id,i] of Object.entries(T.imgs)){
      if(!i.blob)continue;
      const p=`${me.id}/${crypto.randomUUID()}.jpg`;
      const {error}=await sb.storage.from(TL_BUCKET).upload(p,i.blob,{contentType:'image/jpeg'});
      if(error)throw new Error('Imagen «'+(i.n||id)+'»: '+error.message+(/row-level|bucket|not found/i.test(error.message)?' (¿has ejecutado tierlists.sql en Supabase?)':''));
      i.p=p;delete i.blob}
    const usadas=new Set([...T.pool,...T.tiers.flatMap(t=>t.imgs)]),imgs={};
    usadas.forEach(id=>{if(T.imgs[id])imgs[id]={p:T.imgs[id].p,n:T.imgs[id].n||'',...(T.imgs[id].a?{a:T.imgs[id].a}:{})}});   // «a» = AppID de Steam (lo pone Claudio)
    const datos={estilo:T.estilo,tiers:T.tiers.map(t=>({id:t.id,n:t.n,c:t.c,imgs:t.imgs.filter(i=>imgs[i])})),pool:T.pool.filter(i=>imgs[i]),imgs};
    const fila={titulo,descripcion:meta.descripcion.trim()||null,datos};
    const r=ID?await sb.from('tierlists').update(fila).eq('id',ID).select('id'):await sb.from('tierlists').insert(fila).select('id');
    if(r.error||!r.data?.length)throw new Error((r.error?.message||'sin permiso')+(/relation|schema cache|does not exist/i.test(r.error?.message||'')?' (¿has ejecutado tierlists.sql en Supabase?)':''));
    const nuevas=tlRutas(datos),viejas=orig.filter(p=>!nuevas.includes(p));
    if(viejas.length)sb.storage.from(TL_BUCKET).remove(viejas);       // imágenes quitadas de la tierlist
    orig=nuevas;
    if(!ID){ID=r.data[0].id;history.replaceState(null,'','tierlist.html?id='+ID+'&editar=1')}
    dirty=false;$('#st').textContent='Guardada ✔'}
  catch(x){alert('No se pudo guardar: '+x.message)}
  saving=false;btn.disabled=false;btn.textContent='Guardar'}
$('#sv').onclick=guardar;
addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
document.querySelector('a.back').onclick=e=>{if(dirty&&!confirm('Hay cambios sin guardar. ¿Salir sin guardar?'))e.preventDefault()};

// ----- Descargar como imagen -----
async function descargar(){
  const e=T.estilo,W=1000,lab=+e.etiqueta||110,s=+e.img||80,fs=+e.letra||14,cap=e.nombres?16:0,cell=s+cap;
  const bg=e.tema=='light'?'#f4f2ec':e.tema=='custom'?e.fondo:'#1a1a17',fg=e.tema=='light'?'#222':e.tema=='custom'?tlContraste(e.fondo):'#e8e6df',ln=e.tema=='light'?'#bdb8a8':'#555';
  const cols=Math.max(1,Math.floor((W-lab-8)/s)),ids=[...new Set(T.tiers.flatMap(t=>t.imgs))],im={};
  await Promise.all(ids.map(id=>new Promise(ok=>{const x=new Image();x.crossOrigin='anonymous';x.onload=()=>{im[id]=x;ok()};x.onerror=ok;x.src=imgUrl(id)})));
  const hs=T.tiers.map(t=>Math.max(s,Math.ceil(t.imgs.length/cols)*cell)),top=44,H=top+hs.reduce((a,b)=>a+b,0);
  const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
  x.fillStyle=bg;x.fillRect(0,0,W,H);x.fillStyle=fg;x.font='bold 20px sans-serif';x.textBaseline='middle';x.fillText(meta.titulo||'Tierlist',12,top/2);
  let y=top;
  T.tiers.forEach((t,i)=>{const h=hs[i];
    x.fillStyle=t.c;x.fillRect(0,y,lab,h);x.fillStyle=tlContraste(t.c);x.font=`600 ${fs}px sans-serif`;x.textAlign='center';x.fillText(t.n,lab/2,y+h/2,lab-12);x.textAlign='left';
    t.imgs.forEach((id,k)=>{const px=lab+4+(k%cols)*s,py=y+Math.floor(k/cols)*cell,g=im[id];if(!g)return;
      if(e.ajuste=='contain'){const r=Math.min(s/g.width,s/g.height),w=g.width*r,hh=g.height*r;x.drawImage(g,px+(s-w)/2,py+(s-hh)/2,w,hh)}
      else{const r=Math.min(g.width,g.height);x.drawImage(g,(g.width-r)/2,(g.height-r)/2,r,r,px,py,s,s)}
      if(cap){x.fillStyle=fg;x.font='11px sans-serif';x.textAlign='center';x.fillText(T.imgs[id].n||'',px+s/2,py+s+8,s-4);x.textAlign='left'}});
    if(e.bordes){x.strokeStyle=ln;x.strokeRect(.5,y+.5,W-1,h-1)}
    y+=h});
  c.toBlob(b=>{if(!b)return alert('No se pudo generar la imagen.');const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=(meta.titulo||'tierlist').replace(/[^\w-]+/g,'_')+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)},'image/png')}
$('#dl').onclick=()=>descargar().catch(()=>alert('No se pudo generar la imagen (el navegador bloqueó alguna imagen).'));

// ----- Claudio -----
// Le dice a Claudio qué tierlist tienes abierta y recarga la página cuando él la modifica
window.ClaudioPagina={
  sugerencias:['Opina sobre esta tierlist','¿Qué juegos cambiarías de fila?','Busca info de los juegos y dime si están bien colocados'],
  contexto:()=>({tierlist:{id:ID,titulo:meta.titulo,editando,sin_guardar:dirty}})};
addEventListener('claudio:tierlist',e=>{
  if(!ID||!(e.detail||[]).includes(ID))return;
  if(dirty&&!confirm('Claudio ha modificado esta tierlist. Si recargas, perderás los cambios sin guardar de esta pantalla. ¿Recargar?'))return;
  dirty=false;cargar().then(()=>{$('#st').textContent='Actualizada por Claudio ✔'})});

// ----- Arranque -----
async function cargar(){
  const {data,error}=await sb.from('tierlists').select('*').eq('id',ID).maybeSingle();
  if(error||!data){root.innerHTML=`<p class="mut">${error?esc(error.message):'No se encuentra la tierlist.'}</p>`;return}
  T=tlNorm(data.datos);orig=tlRutas(T);
  const {data:au}=data.author?await sb.from('profiles').select('username').eq('id',data.author).maybeSingle():{data:null};
  meta={titulo:data.titulo,descripcion:data.descripcion||'',autor:'Autor: '+(au?.username||'(sin autor)'),fecha:'actualizada el '+new Date(data.updated_at).toLocaleDateString('es-ES')};
  urls=await tlUrls(orig);sel=null;vista()}
(async()=>{
  const {data:{session}}=await sb.auth.getSession();
  if(!session)return location.replace('index.html');
  const {data:pf}=await sb.from('profiles').select('*').eq('id',session.user.id).maybeSingle();
  if(!pf||!pf.active)return location.replace('index.html');
  me=pf;
  if(!ID){if(!canTier())return location.replace('tierlists.html');T=tlNuevo();editando=true;vista();return}
  editando=canTier()&&P.get('editar')=='1';
  await cargar()})();
