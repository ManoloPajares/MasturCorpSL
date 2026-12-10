// ---------- Creador de reseñas (página para todos los empleados) ----------
const REGISTRAR_AL_PUBLICAR=true;   // al publicar, la reseña se marca/crea en «Reseñas publicadas» (pon false para que solo genere el texto)
const vacio=()=>({num:'',juego:'',titulo:'',fecha:'',intro:'',secs:[],cierre:CIERRE0,regId:''});
let S=vacio(),autoNum='';
const EDIT_ID=new URLSearchParams(location.search).get('editar');   // resena.html?editar=ID abre una reseña ya publicada
const ADMIN_VUELTA=new URLSearchParams(location.search).get('volver')==='admin',VOLVER=ADMIN_VUELTA?'admin-resenas.html':'mis-resenas.html';   // el administrador que edita desde «Gestionar reseñas» vuelve allí
const CLAVE=()=>(EDIT_ID?'resena_edicion_'+EDIT_ID+'_':'resena_borrador_')+me.id;      // el borrador se guarda solo en este navegador
const $$=s=>document.querySelector(s);
const autoAlto=el=>{el.style.height='auto';el.style.height=el.scrollHeight+2+'px'};   // la descripción crece al escribir
const lleno=s=>s.rows?s.rows.some(r=>s.k=='punt'?r.v!=='':(r.n||r.d)):[s.v,s.q,s.a,s.t].some(x=>x&&x.trim());

// ----- Guardado automático y contador de caracteres -----
let tg=null;
const guardar=()=>{clearTimeout(tg);tg=setTimeout(()=>{try{localStorage[CLAVE()]=JSON.stringify(S)}catch{}},400);contador()};
function contador(){const n=textoResena(S,autoNum).length,c=$$('#cnt');
  c.textContent=n.toLocaleString('es-ES')+' / '+LIMITE.toLocaleString('es-ES')+' caracteres';c.classList.toggle('mal',n>LIMITE)}

// ----- Apartados -----
function nueva(k){const d=defSec(k);
  if(d.tipo=='pers')return {k,rows:[{n:'',d:''}]};
  if(d.tipo=='punt')return {k,rows:PUNT_DEF.map(n=>({n,v:''}))};
  if(d.tipo=='fra')return {k,q:'',a:''};
  if(d.tipo=='lib')return {k,t:'',v:''};
  return {k,v:''}}
// Un apartado nuevo se coloca en su sitio habitual (según el orden de la lista), no al final
function anadir(k,foco=true){
  const d=defSec(k);if(!d.multi&&S.secs.some(s=>s.k==k))return;
  const idx=SEC.findIndex(s=>s.k==k);let pos=0;
  S.secs.forEach((s,i)=>{if(SEC.findIndex(x=>x.k==s.k)<idx)pos=i+1});
  S.secs.splice(pos,0,nueva(k));
  if(foco)renderSecs({i:pos});else renderSecs()}

function secHtml(s,i){
  const d=defSec(s.k),n=S.secs.length;
  const cab=`<div class="rs-h"><b>${esc(d.t)}</b><span>
    <button type="button" class="g" data-m="${i}:-1" title="Subir"${i==0?' disabled':''}>↑</button>
    <button type="button" class="g" data-m="${i}:1" title="Bajar"${i==n-1?' disabled':''}>↓</button>
    <button type="button" class="g" data-q="${i}" title="Quitar apartado">✕</button></span></div>`;
  let cuerpo='';
  if(d.tipo=='txt')cuerpo=`<textarea data-i="${i}" data-f="v" rows="4" required placeholder="${esc(d.ph||'')}">${esc(s.v)}</textarea>`;
  else if(d.tipo=='lib')cuerpo=`<input data-i="${i}" data-f="t" required placeholder="Título del apartado" value="${esc(s.t)}"><textarea data-i="${i}" data-f="v" rows="4" required>${esc(s.v)}</textarea>`;
  else if(d.tipo=='mer')cuerpo=`<input data-i="${i}" data-f="v" required placeholder="Mucho, Poco, Solo en oferta…" value="${esc(s.v)}"><div class="chips">${MERECE_RAPIDO.map(x=>`<button type="button" class="chip" data-mr="${i}:${esc(x)}">${esc(x)}</button>`).join('')}</div>`;
  else if(d.tipo=='fra')cuerpo=`<input data-i="${i}" data-f="q" required placeholder="La frase" value="${esc(s.q)}"><input data-i="${i}" data-f="a" required placeholder="Autor (p. ej. Tales de Mileto)" value="${esc(s.a)}">`;
  else if(d.tipo=='pers')cuerpo=s.rows.map((r,j)=>`<div class="rs-row"><input data-i="${i}" data-j="${j}" data-f="n" required placeholder="Nombre" value="${esc(r.n)}"><textarea data-i="${i}" data-j="${j}" data-f="d" rows="2" required placeholder="Descripción">${esc(r.d)}</textarea>`
      +(s.rows.length>1?`<button type="button" class="g" data-qr="${i}:${j}" title="Quitar">✕</button>`:'<span></span>')+'</div>').join('')
    +`<div><button type="button" class="g" data-ar="${i}">＋ Añadir personaje</button></div>`;
  else if(d.tipo=='punt'){
    const libres=PUNT_LISTA.filter(x=>!s.rows.some(r=>r.n.trim().toLowerCase()==x.toLowerCase()));
    cuerpo=`<table class="rs-t"><tbody>${s.rows.map((r,j)=>`<tr><td><input data-i="${i}" data-j="${j}" data-f="n" list="pl" required placeholder="Puntuación" value="${esc(r.n)}"></td>`
      +`<td><input type="number" step="0.1" min="0" data-i="${i}" data-j="${j}" data-f="v" required value="${esc(r.v)}"> /10</td>`
      +`<td>${s.rows.length>1?`<button type="button" class="g" data-qr="${i}:${j}" title="Quitar">✕</button>`:''}</td></tr>`).join('')}`
      +`<tr class="fin"><td class="nota-fin">NOTA FINAL (media)</td><td class="nota-fin"><span class="nf">–</span></td><td></td></tr></tbody></table>`
      +`<div class="chips">${libres.map(x=>`<button type="button" class="chip" data-ap="${i}:${esc(x)}">＋ ${esc(x)}</button>`).join('')}<button type="button" class="chip" data-ap="${i}:">＋ Otra…</button></div>`}
  return `<section class="rs-s" data-s="${i}">${cab}${cuerpo}</section>`}

function renderSecs(foco){
  $$('#secs').innerHTML=S.secs.map(secHtml).join('');
  calcNota();
  document.querySelectorAll('#secs .rs-row textarea').forEach(autoAlto);
  const usados=new Set(S.secs.map(s=>s.k));
  $$('#addP').innerHTML=SEC.filter(d=>d.multi||!usados.has(d.k)).map(d=>`<button type="button" class="chip" data-ak="${d.k}">＋ ${esc(d.t)}</button>`).join('')||'<small>Ya has añadido todos los apartados.</small>';
  if(foco){
    const el=foco.j!=null?$$(`#secs [data-i="${foco.i}"][data-j="${foco.j}"][data-f="${foco.f||'n'}"]`):$$(`#secs [data-s="${foco.i}"] input,#secs [data-s="${foco.i}"] textarea`);
    if(el){el.focus({preventScroll:true});el.scrollIntoView({block:'center',behavior:'smooth'})}}
  guardar()}

function calcNota(){const n=notaFinal(S);document.querySelectorAll('#secs .nf').forEach(e=>e.textContent=n==null?'–':n+'/10')}

// ----- Eventos de los apartados (delegados) -----
$$('#secs').addEventListener('input',e=>{const t=e.target,i=t.dataset.i;if(i===undefined)return;
  const s=S.secs[+i],f=t.dataset.f,j=t.dataset.j;
  if(j!==undefined)s.rows[+j][f]=t.value;else s[f]=t.value;
  if(s.k=='punt')calcNota();
  if(t.tagName=='TEXTAREA'&&t.closest('.rs-row'))autoAlto(t);
  guardar()});
$$('#secs').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const k=b.dataset;
  if(k.m){const [i,dx]=k.m.split(':').map(Number),j=i+dx;if(j<0||j>=S.secs.length)return;
    [S.secs[i],S.secs[j]]=[S.secs[j],S.secs[i]];renderSecs({i:j})}
  else if(k.q!==undefined){const s=S.secs[+k.q];
    if(lleno(s)&&!confirm('¿Quitar el apartado «'+(s.k=='lib'?s.t||'personalizado':defSec(s.k).t)+'»? Se perderá lo escrito en él.'))return;
    S.secs.splice(+k.q,1);renderSecs()}
  else if(k.qr){const [i,j]=k.qr.split(':').map(Number);S.secs[i].rows.splice(j,1);renderSecs()}
  else if(k.ar!==undefined){const s=S.secs[+k.ar];s.rows.push({n:'',d:''});renderSecs({i:+k.ar,j:s.rows.length-1,f:'n'})}
  else if(k.ap!==undefined){const [i,...r]=k.ap.split(':'),nombre=r.join(':'),s=S.secs[+i];
    s.rows.push({n:nombre,v:''});renderSecs({i:+i,j:s.rows.length-1,f:nombre?'v':'n'})}
  else if(k.mr){const [i,...r]=k.mr.split(':');S.secs[+i].v=r.join(':');renderSecs({i:+i})}});

// ----- Botón «Añadir apartado» y plantilla -----
$$('#addB').onclick=()=>{$$('#addP').hidden=!$$('#addP').hidden};
$$('#addP').onclick=e=>{const b=e.target.closest('[data-ak]');if(!b)return;$$('#addP').hidden=true;anadir(b.dataset.ak)};
$$('#plant').onclick=()=>{PLANTILLA.forEach(k=>anadir(k,false));renderSecs({i:0});$$('#addP').hidden=true};

// ----- Campos fijos -----
$$('#rf').addEventListener('input',e=>{const n=e.target.name;if(n&&n in S&&e.target.dataset.i===undefined){S[n]=e.target.value;guardar()}});
$$('#rf').onsubmit=e=>e.preventDefault();
function pintarTodo(){
  const f=$$('#rf');['num','juego','titulo','fecha','intro','cierre'].forEach(k=>f.elements[k].value=S[k]);
  renderSecs();contador()}

// ----- Validación -----
function validar(){
  const f=$$('#rf');
  if(!f.checkValidity()){f.reportValidity();return false}
  if(!S.num.trim()&&!autoNum){alert('No se ha podido calcular el número de reseña automáticamente. Escríbelo a mano en «Nº de reseña».');$$('#f-num').focus();return false}
  return true}

// ----- Resultado (cuadro de texto para copiar) -----
function verTexto(txt,info,tras){
  const n=txt.length,dlg=$$('#dlg');dlg.style.width='min(820px,96vw)';
  modal(`<h2>${tras?'Reseña lista para Steam':'Vista previa'}</h2>${info?`<small>${esc(info)}</small>`:''}
    <textarea id="rt" rows="16" readonly style="font:13px/1.4 ui-monospace,Consolas,monospace"></textarea>
    <small${n>LIMITE?' style="color:var(--ac)"':''}>${n.toLocaleString('es-ES')} / ${LIMITE.toLocaleString('es-ES')} caracteres${n>LIMITE?' — Steam no admite más de '+LIMITE.toLocaleString('es-ES')+': recorta algo antes de pegarla':''}</small>
    <div style="display:flex;gap:8px"><button id="cp" style="flex:1">Copiar al portapapeles</button>${tras?`<button type="button" class="g" id="nw">${EDIT_ID?(ADMIN_VUELTA?'Volver a gestionar reseñas':'Volver a mis reseñas'):'Empezar otra reseña'}</button>`:''}</div><small id="cm2"></small>`);
  const ta=$$('#rt');ta.value=txt;ta.onfocus=()=>ta.select();
  $$('#cp').onclick=async()=>{let ok=false;
    try{await navigator.clipboard.writeText(txt);ok=true}catch{ta.focus();ta.select();try{ok=document.execCommand('copy')}catch{}}
    $$('#cm2').textContent=ok?'Copiado ✔ Ya puedes pegarla en Steam':'No se pudo copiar automáticamente: selecciona el texto y pulsa Ctrl+C'};
  if(tras)$$('#nw').onclick=()=>{localStorage.removeItem(CLAVE());
    if(EDIT_ID)return location.href=VOLVER;
    S=vacio();dlg.close();pintarTodo();scrollTo(0,0)}}

// ----- Registro en la base de datos («Mis reseñas» / «Reseñas publicadas») -----
const datosGuardar=()=>({...S,num:S.num.trim()||autoNum,regId:undefined});   // lo que permite reabrirla para editarla
// ----- ¿Tienes ya esta reseña en «Reseñas pendientes»? (solo cuentan las que añadió el propio empleado) -----
const normaliza=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();   // sin mayúsculas, tildes ni espacios sobrantes
async function appidDeSteam(nombre){   // AppID del juego según Steam (busca por nombre en la función «steam»); null si no se puede
  try{
    const {data,error}=await sb.functions.invoke('steam',{body:{search:nombre}});
    if(error||!data||data.error)return null;
    const id=data.results?.[0]?.id;
    return /^\d+$/.test(String(id??''))?String(id):null}
  catch{return null}}
async function pendientePropia(juego){   // {id,via:'nombre'|'enlace'} o null
  const {data,error}=await sb.from('reviews').select('id,game,url').eq('author',me.id)
    .or('status.is.null,status.neq.publicada').order('created_at',{ascending:true});
  if(error||!data?.length)return null;
  const n=normaliza(juego),porNombre=data.find(r=>normaliza(r.game)==n);
  if(porNombre)return {id:porNombre.id,via:'nombre'};
  const conEnlace=data.filter(r=>appIdOf(r.url));      // sin nombre coincidente: se compara el enlace de Steam
  if(!conEnlace.length)return null;
  const appid=await appidDeSteam(juego);
  const porEnlace=appid&&conEnlace.find(r=>appIdOf(r.url)==appid);
  return porEnlace?{id:porEnlace.id,via:'enlace'}:null}
async function registrar(txt){
  const nf=notaFinal(S),juego=S.juego.trim(),resumen=`«${S.titulo.trim()}»${nf!=null?' — '+nf+'/10':''}`;
  const basica={game:juego,body:resumen,status:'publicada'};
  const completa={...basica,titulo:S.titulo.trim(),numero:S.num.trim()||autoNum,nota:nf,texto:txt,data:datosGuardar(),updated_at:new Date().toISOString()};
  let pend=null,tomada=false,via='';
  if(!S.regId){   // ¿tienes una reseña pendiente de este juego? Se aprovecha en vez de crear otra: así desaparece de «Reseñas pendientes»
    const m=await pendientePropia(juego);
    pend=m?.id||null;via=m?.via||''}
  const escribir=fila=>S.regId?sb.from('reviews').update(fila).eq('id',S.regId).select('id')
    :pend?sb.from('reviews').update({...fila,author:me.id}).eq('id',pend).select('id')
    :sb.from('reviews').insert({...fila,author:me.id}).select('id');
  const intentar=async()=>{   // con todas las columnas; si faltan (no se ha ejecutado resenas-v2.sql) solo con las básicas
    let r=await escribir(completa),basico=false;
    if(r.error&&/column|schema cache/i.test(r.error.message)){r=await escribir(basica);basico=true}
    return {r,basico}};
  let {r,basico}=await intentar();
  if(pend&&(r.error||!r.data?.length)){pend=null;({r,basico}=await intentar())}                 // no se pudo tomar la pendiente: se crea una nueva
  else if(pend)tomada=true;
  if(S.regId&&!r.error&&!r.data?.length){S.regId='';({r,basico}=await intentar())}              // la reseña ya no existía: se crea de nuevo
  if(r.error||!r.data?.length)return 'No se pudo registrar ('+(r.error?.message||'Supabase no permite modificarla')+'). El texto es válido igualmente.';
  const edit=!!S.regId;S.regId=r.data[0].id;guardar();
  return (edit?'Reseña actualizada en «Mis reseñas».':tomada?'Se ha quitado de «Reseñas pendientes» tu reseña de este juego (coincidencia por '+via+') y se ha marcado como publicada (ya está en «Mis reseñas»).':'Registrada en «Mis reseñas» y en «Reseñas publicadas».')
    +(basico?' Aviso: se guardó sin el contenido completo porque falta ejecutar resenas-v2.sql; no podrás editarla desde «Mis reseñas».':'')}

$$('#prev').onclick=()=>{if(validar())verTexto(textoResena(S,autoNum),'',false)};
$$('#pub').onclick=async()=>{if(!validar())return;
  if(!confirm((S.regId?'¿Guardar los cambios de la reseña «':'¿Publicar la reseña «')+S.titulo.trim()+'»?'))return;
  if(!confirm('Segunda confirmación: se generará el texto final'+(REGISTRAR_AL_PUBLICAR?(S.regId?' y se actualizará la reseña publicada':' y se registrará en «Reseñas publicadas»'):'')+'. ¿Continuar?'))return;
  const txt=textoResena(S,autoNum);
  verTexto(txt,REGISTRAR_AL_PUBLICAR?'Registrando…':'',true);
  if(REGISTRAR_AL_PUBLICAR){const info=await registrar(txt);const s=$$('#dlg small');if(s&&$$('#rt'))s.textContent=info}};
$$('#del').onclick=async()=>{
  if(EDIT_ID){   // en modo edición, eliminar borra la reseña publicada
    if(!confirm('¿Eliminar esta reseña publicada? Desaparecerá de «Mis reseñas» y de «Reseñas publicadas».'))return;
    if(!confirm('Última confirmación: no se puede deshacer. ¿Eliminar definitivamente?'))return;
    const {data,error}=await sb.from('reviews').delete().eq('id',EDIT_ID).select('id');
    if(error||!data?.length)return alert('No se pudo eliminar: '+(error?.message||'no tienes permiso'));
    localStorage.removeItem(CLAVE());return location.href=VOLVER}
  if(!confirm('¿Eliminar esta reseña? Se borrará todo lo escrito.'))return;
  if(!confirm('Última confirmación: no se puede deshacer. ¿Eliminar definitivamente?'))return;
  S=vacio();localStorage.removeItem(CLAVE());pintarTodo();scrollTo(0,0)};
$$('#edX').onclick=()=>{if(confirm('¿Descartar los cambios y volver a la versión publicada?')){localStorage.removeItem(CLAVE());location.reload()}};

// ----- Arranque -----
(async()=>{
  const {data:{session}}=await sb.auth.getSession();
  if(!session)return location.replace('index.html');
  const {data}=await sb.from('profiles').select('*').eq('id',session.user.id).maybeSingle();
  if(!data||!data.active)return location.replace('index.html');
  me=data;
  if(ADMIN_VUELTA){const a=document.querySelector('a.back');a.href=VOLVER;a.textContent='← Volver a gestionar reseñas'}
  $$('#firma').textContent=['FIRMADO POR:',TOP,' '.repeat(21)+'MasturCorp SL',BOT].join('\n');
  $$('#pl').innerHTML=PUNT_LISTA.map(x=>`<option value="${esc(x)}">`).join('');
  let base=null;
  if(EDIT_ID){   // reseña ya publicada: se carga lo guardado al publicarla
    const {data:row}=await sb.from('reviews').select('id,game,data,author,status').eq('id',EDIT_ID).maybeSingle();
    if(!row||!row.data||(row.author!=me.id&&!isAdmin())){alert('No se puede editar esta reseña desde el creador: no existe, no es tuya o se registró sin el contenido completo.');return location.replace(VOLVER)}
    base={...vacio(),...row.data,regId:row.id};
    $$('#ttl').textContent='Editar reseña publicada';$$('#edB').hidden=false;$$('#edT').textContent='«'+(row.data.titulo||row.game)+'»';
    $$('#del').textContent='Eliminar reseña publicada';$$('#pub').textContent='Guardar cambios y publicar'}
  S=base||vacio();
  try{const b=JSON.parse(localStorage[CLAVE()]||'null');   // borrador guardado en este navegador
    if(b&&Array.isArray(b.secs))S={...vacio(),...b,...(EDIT_ID?{regId:EDIT_ID}:{})}}catch{}
  S.secs=(S.secs||[]).filter(s=>defSec(s.k));
  pintarTodo();
  const {count,error}=await sb.from('reviews').select('id',{count:'exact',head:true}).eq('status','publicada');
  if(!error&&count!=null){autoNum=String(count+1);$$('#f-num').placeholder='Auto (Nº '+autoNum+')';contador()}})();


// ----- Claudio (asistente de IA): puede leer y escribir en este formulario -----
// claudio.js usa window.ClaudioPagina. Claudio NO puede publicar, guardar ni eliminar: eso lo hace el usuario con sus botones.
const _t=(v,max=8000)=>String(v??'').slice(0,max);
const _nota=x=>{const n=parseFloat(String(x).replace(',','.'));return isNaN(n)?'':String(Math.round(Math.max(0,Math.min(10,n))*10)/10)};
function _sec(k,n,crear){          // n-ésimo apartado de ese tipo (solo el «lib» admite varios); lo crea en su sitio si no existe
  const d=defSec(k);if(!d)return null;
  n=d.multi?Math.max(1,Math.min(10,parseInt(n)||1)):1;
  let l=S.secs.filter(s=>s.k==k);
  while(crear&&l.length<n){anadir(k,false);l=S.secs.filter(s=>s.k==k)}
  return l[n-1]||null}
const _nom=(s,d)=>d.tipo=='lib'?(s.t||d.t):d.t;

function _contexto(){
  let car=null;try{car=textoResena(S,autoNum).length}catch{}
  return {formulario:'Creador de reseñas'+(EDIT_ID?' (editando una reseña ya publicada)':''),
    resena:{num:S.num||'(automático: '+autoNum+')',juego:S.juego,titulo:S.titulo,fecha:S.fecha||'(hoy)',intro:S.intro,cierre:S.cierre,
      apartados:S.secs.map((s,i)=>{const d=defSec(s.k),o={clave:s.k,nombre:d.t,tipo:d.tipo};
        if(d.tipo=='lib'){o.n=S.secs.slice(0,i+1).filter(x=>x.k=='lib').length;o.titulo=s.t;o.texto=s.v}
        else if(d.tipo=='fra'){o.frase=s.q;o.autor=s.a}
        else if(d.tipo=='pers')o.filas=s.rows.map(r=>({nombre:r.n,descripcion:r.d}));
        else if(d.tipo=='punt')o.filas=s.rows.map(r=>({categoria:r.n,nota:r.v}));
        else o.texto=s.v;
        return o}),
      nota_final:notaFinal(S),caracteres:car,limite:LIMITE},
    apartados_disponibles:SEC.map(d=>({clave:d.k,nombre:d.t,tipo:d.tipo,multiple:!!d.multi})),
    categorias_puntuacion_sugeridas:PUNT_LISTA,opciones_merece_la_pena:MERECE_RAPIDO,plantilla_habitual:PLANTILLA}}

function _aplicar(acciones){
  const ok=[],no=[],CAMPOS=['juego','titulo','intro','cierre','num','fecha'];
  for(const a of (Array.isArray(acciones)?acciones:[]).slice(0,40)){
    try{
      if(!a||typeof a!='object'){continue}
      if(a.op=='campo'){
        if(!CAMPOS.includes(a.campo)){no.push('Campo desconocido: '+a.campo);continue}
        const v=_t(a.valor,a.campo=='intro'?6000:300);
        if(a.campo=='fecha'&&v&&!/^\d{4}-\d{2}-\d{2}$/.test(v)){no.push('Fecha no válida: '+v);continue}
        S[a.campo]=v;ok.push('«'+a.campo+'» actualizado')}
      else if(a.op=='escribir'){
        const d=defSec(a.apartado);if(!d){no.push('Apartado desconocido: '+a.apartado);continue}
        const s=_sec(a.apartado,a.n,true);let hecho=false;
        if(['txt','mer','lib'].includes(d.tipo)){
          if(a.texto!=null){s.v=_t(a.texto);hecho=true}
          if(d.tipo=='lib'&&a.titulo!=null){s.t=_t(a.titulo,120);hecho=true}}
        else if(d.tipo=='fra'){
          if(a.frase!=null){s.q=_t(a.frase,400);hecho=true}
          if(a.autor!=null){s.a=_t(a.autor,100);hecho=true}}
        else if(d.tipo=='pers'&&Array.isArray(a.filas)){
          s.rows=a.filas.slice(0,30).map(f=>({n:_t(f?.nombre,80),d:_t(f?.descripcion,1500)}));
          if(!s.rows.length)s.rows=[{n:'',d:''}];hecho=true}
        else if(d.tipo=='punt'&&Array.isArray(a.filas)){
          s.rows=a.filas.slice(0,20).map(f=>({n:_t(f?.categoria,60),v:_nota(f?.nota)}));
          if(!s.rows.length)s.rows=PUNT_DEF.map(n=>({n,v:''}));hecho=true}
        if(hecho)ok.push('«'+_nom(s,d)+'» escrito');else no.push('Sin contenido válido para «'+d.t+'»')}
      else if(a.op=='fila'){
        const d=defSec(a.apartado);
        if(!d||!['pers','punt'].includes(d.tipo)){no.push('«fila» solo vale en personajes o puntuaciones');continue}
        const nom=_t(d.tipo=='punt'?a.categoria:a.nombre,80).trim();if(!nom){no.push('Fila sin nombre');continue}
        const s=_sec(a.apartado,1,true);
        let r=s.rows.find(x=>x.n.trim().toLowerCase()==nom.toLowerCase());
        if(!r){r=s.rows.find(x=>!x.n.trim()&&!x.v&&!x.d);               // reutiliza una fila vacía
          if(!r){r=d.tipo=='punt'?{n:nom,v:''}:{n:nom,d:''};s.rows.push(r)}
          r.n=nom}
        if(d.tipo=='punt'){if(a.nota!=null)r.v=_nota(a.nota)}else if(a.descripcion!=null)r.d=_t(a.descripcion,1500);
        ok.push('«'+d.t+'»: '+nom)}
      else if(a.op=='quitar'){
        const s=_sec(a.apartado,a.n,false);if(!s){no.push('No existe el apartado '+a.apartado);continue}
        const d=defSec(s.k);S.secs.splice(S.secs.indexOf(s),1);ok.push('«'+_nom(s,d)+'» quitado')}
      else if(a.op=='mover'){
        const s=_sec(a.apartado,a.n,false);if(!s){no.push('No existe el apartado '+a.apartado);continue}
        const i=S.secs.indexOf(s),j=i+(+a.delta<0?-1:1);
        if(j<0||j>=S.secs.length){no.push('No se puede mover más «'+defSec(s.k).t+'»');continue}
        [S.secs[i],S.secs[j]]=[S.secs[j],S.secs[i]];ok.push('«'+_nom(s,defSec(s.k))+'» movido')}
      else if(a.op=='plantilla'){PLANTILLA.forEach(k=>anadir(k,false));ok.push('Plantilla habitual cargada')}
      else no.push('Acción no permitida: '+_t(a.op,30))
    }catch(e){no.push('Error: '+e.message)}}
  pintarTodo();return {ok,no}}

window.ClaudioPagina={
  contexto:_contexto,aplicar:_aplicar,
  snapshot:()=>JSON.parse(JSON.stringify(S)),
  restaurar:snap=>{S=snap;pintarTodo()},
  sugerencias:['Corrige la ortografía y el estilo de toda la reseña','Revisa mi reseña y dime qué le falta','Mejora la introducción','Cuenta los caracteres: ¿me paso del límite de Steam?']};