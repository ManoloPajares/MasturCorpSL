// ---------- Ruleta compartida en tiempo real ----------
// Quien gira decide el resultado una sola vez y lo guarda (ángulo final + opción ganadora).
// El resto de pantallas reciben ese estado por Realtime y reproducen la misma animación.
const COLORES=['#e74c3c','#3498db','#f1c40f','#2ecc71','#9b59b6','#e67e22','#1abc9c','#ec407a','#34495e','#8bc34a','#00acc1','#ff7043'];
const MAX_OPC=50,MAX_LEN=60,DUR=5500;
let st=null,rot=0,anim=0,girando=false,ultSpin=null,pendiente=null,guardaT=0,dibT=0,dibKey='',canalR=null;
const T=$('#ops');

const parseOpts=t=>t.split('\n').map(x=>x.trim().slice(0,MAX_LEN)).filter(Boolean).slice(0,MAX_OPC);
const rnd=()=>crypto.getRandomValues(new Uint32Array(1))[0]/2**32;
const pon=()=>{$('#rueda').style.transform='rotate('+rot+'deg)'};

function cuenta(){
  const n=T.value.split('\n').filter(x=>x.trim()).length;
  $('#cnt').textContent='Entradas: '+n+(n>MAX_OPC?` (solo se usarán ${MAX_OPC})`:'')}

// ----- Dibujo -----
function dibuja(o){
  const key=JSON.stringify(o);if(key===dibKey&&$('#rueda').width)return;dibKey=key;
  const cv=$('#rueda'),S=cv.clientWidth||500,d=window.devicePixelRatio||1;
  cv.width=cv.height=Math.round(S*d);
  const g=cv.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,S,S);
  const n=o.length,c=S/2,R=S/2-3,css=getComputedStyle(document.documentElement);
  if(!n){g.fillStyle=css.getPropertyValue('--ln')||'#ddd';g.beginPath();g.arc(c,c,R,0,7);g.fill();
    g.fillStyle=css.getPropertyValue('--mut')||'#888';g.font='600 18px system-ui,sans-serif';g.textAlign='center';g.fillText('Añade opciones',c,c+6);return}
  const a=2*Math.PI/n,fs=Math.max(11,Math.min(24,Math.floor(R*Math.PI/n*.6)));
  g.font=`600 ${fs}px system-ui,sans-serif`;g.textBaseline='middle';
  const maxW=R-R*.2-26;
  for(let i=0;i<n;i++){
    const ini=-Math.PI/2+i*a;                        // la opción 1 empieza arriba y se avanza en sentido horario
    g.beginPath();g.moveTo(c,c);g.arc(c,c,R,ini,ini+a);g.closePath();
    g.fillStyle=COLORES[i%COLORES.length];g.fill();g.lineWidth=1.5;g.strokeStyle='rgba(255,255,255,.7)';g.stroke();
    let t=o[i];while(g.measureText(t).width>maxW&&t.length>1)t=t.slice(0,-1);if(t!==o[i])t=t.trimEnd()+'…';
    g.save();g.translate(c,c);g.rotate(ini+a/2);g.textAlign='right';
    g.fillStyle='#fff';g.shadowColor='rgba(0,0,0,.55)';g.shadowBlur=4;g.fillText(t,R-16,0);g.restore()}
  g.beginPath();g.arc(c,c,R*.1,0,7);g.fillStyle=css.getPropertyValue('--sf')||'#fff';g.fill();   // centro
  g.lineWidth=2;g.strokeStyle='rgba(0,0,0,.15)';g.stroke()}

// ----- Resultado -----
function muestra(s,pre){
  const r=$('#res');
  if(!s.ganador){r.innerHTML='<small>Pulsa «Girar» o toca la ruleta</small>';return}
  const q=users[s.girada_por]?.username;
  r.innerHTML=`${pre} ${esc(s.ganador)}${q?`<small>Girada por ${esc(q)}</small>`:''}`}

// ----- Animación (idéntica en todas las pantallas) -----
function anima(s){
  cancelAnimationFrame(anim);
  const from=rot;let to=from+(s.rot-(s.rot_ini||0));
  to+=(((s.rot-to)%360)+360)%360;                    // asegura que acabe exactamente en el ángulo guardado
  girando=true;T.readOnly=true;$('#girar').disabled=true;$('#res').innerHTML='<small>Girando…</small>';
  const t0=performance.now(),dur=s.dur||DUR,ease=x=>1-Math.pow(1-x,4);
  const paso=t=>{const k=Math.min(1,(t-t0)/dur);rot=from+(to-from)*ease(k);pon();
    if(k<1)anim=requestAnimationFrame(paso);else fin(s)};
  anim=requestAnimationFrame(paso)}
function fin(s){
  girando=false;T.readOnly=false;$('#girar').disabled=false;muestra(s,'🎉');
  if(pendiente){const p=pendiente;pendiente=null;aplica(p,false)}}

// ----- Aplicar el estado recibido -----
function aplica(s,animar){
  if(!s)return;
  const nuevo=!!s.spin_id&&s.spin_id!==ultSpin;
  if(girando&&!nuevo){pendiente=s;return}            // cambios de opciones durante un giro: se aplican al terminar
  st=s;
  const lista=Array.isArray(s.opciones)?s.opciones:[];
  if(document.activeElement!==T||nuevo){if(T.value.trim()!==lista.join('\n').trim()||nuevo)T.value=lista.join('\n');cuenta();dibuja(lista)}
  if(nuevo){ultSpin=s.spin_id;
    if(animar)anima(s);
    else{cancelAnimationFrame(anim);girando=false;T.readOnly=false;rot=s.rot||0;pon();muestra(s,'Último resultado:');$('#girar').disabled=false}}
  else if(!girando){$('#girar').disabled=false;if(ultSpin===null){rot=s.rot||0;pon();muestra(s,'')}}}

// ----- Girar -----
async function gira(){
  if(girando||!st)return;
  clearTimeout(guardaT);
  const o=parseOpts(T.value);
  if(o.length<2)return alert('Añade al menos 2 opciones para girar la ruleta.');
  const n=o.length,i=Math.floor(rnd()*n),a=360/n;
  const w=i*a+(.12+.76*rnd())*a;                     // punto de la ruleta que quedará bajo la flecha
  const objetivo=(360-w)%360,actual=((rot%360)+360)%360;
  const nueva=rot+360*(5+Math.floor(rnd()*3))+((objetivo-actual+360)%360);
  const fila={opciones:o,spin_id:crypto.randomUUID(),rot_ini:rot,rot:nueva,dur:DUR,ganador:o[i],
    girada_por:me.id,editada_por:me.id,updated_at:new Date().toISOString()};
  $('#girar').disabled=true;
  const {data,error}=await sb.from('ruleta').update(fila).eq('id',1).select('id');
  if(error||!data?.length){$('#girar').disabled=false;
    return alert('No se pudo girar la ruleta: '+(error?.message||'Supabase no permite modificarla (¿has ejecutado sql/ruleta.sql?).'))}
  aplica({...st,...fila},true)}

// ----- Editar opciones (se guardan solas y se ven en directo) -----
async function guardaOps(){
  const o=parseOpts(T.value);
  const {data,error}=await sb.from('ruleta').update({opciones:o,editada_por:me.id,updated_at:new Date().toISOString()}).eq('id',1).select('id');
  if(error||!data?.length)alert('No se pudieron guardar las opciones: '+(error?.message||'Supabase no permite modificar la ruleta.'));
  else if(st)st.opciones=o}
function editado(){
  cuenta();clearTimeout(dibT);dibT=setTimeout(()=>{if(!girando)dibuja(parseOpts(T.value))},150);
  clearTimeout(guardaT);guardaT=setTimeout(guardaOps,700)}
T.oninput=editado;
T.onblur=()=>{if(guardaT){clearTimeout(guardaT);guardaT=0;guardaOps()}};
$('#mez').onclick=()=>{if(girando)return;const o=T.value.split('\n').filter(x=>x.trim());
  for(let i=o.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[o[i],o[j]]=[o[j],o[i]]}
  T.value=o.join('\n');editado()};
$('#ord').onclick=()=>{if(girando)return;
  T.value=T.value.split('\n').filter(x=>x.trim()).sort((a,b)=>a.localeCompare(b,'es')).join('\n');editado()};
$('#girar').onclick=gira;$('#rueda').onclick=gira;
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{dibKey='';dibuja(parseOpts(T.value))},200)});

// ----- Carga y tiempo real -----
async function carga(){
  const {data,error}=await sb.from('ruleta').select('*').eq('id',1).maybeSingle();
  if(error||!data){$('#res').innerHTML=`<small>No se puede cargar la ruleta${error?': '+esc(error.message):''}. ¿Has ejecutado sql/ruleta.sql en Supabase?</small>`;return}
  aplica(data,false)}

(async()=>{
  const {data:{session}}=await sb.auth.getSession();
  if(!session)return location.replace('index.html');
  const {data}=await sb.from('profiles').select('*').eq('id',session.user.id).maybeSingle();
  if(!data||!data.active)return location.replace('index.html');
  me=data;
  const {data:ps}=await sb.from('profiles').select('id,username');(ps||[]).forEach(u=>users[u.id]=u);
  await carga();
  canalR=sb.channel('ruleta').on('postgres_changes',{event:'UPDATE',schema:'public',table:'ruleta',filter:'id=eq.1'},
      p=>aplica(p.new,true))
    .subscribe(s=>{$('#estado').textContent=s==='SUBSCRIBED'?'● En directo':'○ Reconectando…';if(s==='SUBSCRIBED')carga()})})();
