// ---------- Reseñas publicadas de todos los empleados (solo lectura) ----------
let rows=[],emp={};
const quien=id=>emp[id]?.username||'(sin autor)';
const notaDe=r=>{if(r.nota!=null)return Number(r.nota);const m=String(r.body||'').match(/—\s*([\d.]+)\/10/);return m?Number(m[1]):null};
const tituloDe=r=>r.titulo||(String(r.body||'').match(/«(.+?)»/)||[])[1]||r.game;
const fechaDe=r=>r.fecha?r.fecha.split('-').reverse().join('/'):new Date(r.created_at).toLocaleDateString('es-ES');

function card(r){
  const n=notaDe(r),url=safeUrl(r.url),num=r.numero||r.num;
  return `<div class="pb-c" data-id="${r.id}">
    <div class="pb-h"><b>${esc(tituloDe(r))}</b>${n!=null?`<span class="pb-n">${n}/10</span>`:''}</div>
    <small>Juego: ${esc(r.game)} · Autor: ${esc(quien(r.author))}${num?' · Nº '+esc(num):''} · ${fechaDe(r)}</small>
    <div class="pb-a"><button type="button" class="g" data-a="leer">Leer reseña</button>${url?`<a href="${esc(url)}" target="_blank" rel="noopener">Steam ↗</a>`:''}</div></div>`}

function draw(){
  const q=$('#q').value.trim().toLowerCase(),a=$('#fa').value,o=$('#ord').value;
  const v=rows.filter(r=>(!q||[r.game,tituloDe(r),quien(r.author)].join(' ').toLowerCase().includes(q))&&(!a||r.author==a));
  v.sort((x,y)=>o=='ant'?new Date(x.created_at)-new Date(y.created_at):o=='nota'?(notaDe(y)??-1)-(notaDe(x)??-1)
    :o=='juego'?x.game.localeCompare(y.game,'es'):new Date(y.created_at)-new Date(x.created_at));
  $('#res').textContent=`${v.length} de ${rows.length} reseña${rows.length==1?'':'s'}`;
  $('#lista').innerHTML=v.map(card).join('')||`<p class="mut">${rows.length?'Ninguna reseña coincide.':'Todavía no hay reseñas publicadas.'}</p>`}

async function load(){
  // Solo las columnas de la tarjeta: el texto completo se pide al pulsar «Leer reseña»
  const [a,b]=await Promise.all([
    sb.from('reviews').select('id,game,titulo,body,url,author,nota,numero,created_at,fecha:data->>fecha,num:data->>num').eq('status','publicada').order('created_at',{ascending:false}),
    sb.from('profiles').select('id,username').order('username')]);
  if(a.error){$('#lista').innerHTML=`<p class="mut">No se pueden cargar las reseñas: ${esc(a.error.message)}</p>`;return}
  rows=a.data||[];emp={};(b.data||[]).forEach(u=>emp[u.id]=u);
  const sel=$('#fa');
  sel.innerHTML='<option value="">Todos los autores</option>'+Object.values(emp).map(u=>`<option value="${u.id}">${esc(u.username)}</option>`).join('');
  draw()}

async function leer(r){
  modal('<p class="mut">Cargando…</p>');$('#dlg').style.width='min(820px,96vw)';
  const {data,error}=await sb.from('reviews').select('texto').eq('id',r.id).maybeSingle();
  const t=data?.texto;
  modal(`<h2>${esc(tituloDe(r))}</h2><small>Autor: ${esc(quien(r.author))}</small>`
    +(error?`<p class="mut">No se pudo cargar: ${esc(error.message)}</p>`
      :t?'<textarea id="rt" rows="16" readonly style="font:13px/1.4 ui-monospace,Consolas,monospace"></textarea>'
        :'<p class="mut">Esta reseña se registró sin el texto completo.</p>'));
  if(t)$('#rt').value=t}

$('#lista').onclick=e=>{const b=e.target.closest('button[data-a]');if(!b)return;
  const r=rows.find(x=>x.id==b.closest('[data-id]').dataset.id);if(r)leer(r)};
$('#q').oninput=draw;['#fa','#ord'].forEach(s=>$(s).onchange=draw);

(async()=>{
  const {data:{session}}=await sb.auth.getSession();
  if(!session)return location.replace('index.html');
  const {data}=await sb.from('profiles').select('*').eq('id',session.user.id).maybeSingle();
  if(!data||!data.active)return location.replace('index.html');
  me=data;await load()})();