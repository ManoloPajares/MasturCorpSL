// ---------- Reseñas pendientes y listas de juegos ----------
ACT.pend=()=>{
  modal(`<h2>Nueva reseña</h2><form id="rf2">
    <label>Nombre del juego<input name="n" required></label>
    <label>Descripción o comentario<textarea name="d" rows="4"></textarea></label>
    <label>URL del juego<input name="u" type="url" placeholder="https://store.steampowered.com/app/..."></label>
    <button>Guardar reseña</button></form>`);
  $('#rf2').onsubmit=async e=>{e.preventDefault();const f=e.target;
    const {error}=await sb.from('reviews').insert({game:f.n.value.trim(),body:f.d.value.trim()||null,url:safeUrl(f.u.value)||null});
    if(error)return alert('No se pudo guardar: '+error.message);
    $('#dlg').close();emit('pend')}};

const ESTADOS=['No empezado','Empezado','A medias','Casi terminado','Por publicar'];
B.pend=box=>{
  const KEY='pend_abiertos';
  let abiertos;try{abiertos=new Set(JSON.parse(localStorage[KEY]||'null')||[me.id])}catch{abiertos=new Set([me.id])}
  const guarda=()=>{try{localStorage[KEY]=JSON.stringify([...abiertos])}catch{}};
  const fila=r=>`<div class="rv${r.url?' lk':''}" data-u="${esc(r.url||'')}"><b>${esc(r.game)}</b>${r.body?`<p>${esc(r.body)}</p>`:''}
      <select data-st="${r.id}" title="Estado de la reseña">${ESTADOS.map(s=>`<option${(r.status||ESTADOS[0])==s?' selected':''}>${s}</option>`).join('')}</select>
      <span><a data-ok="${r.id}" title="Marcar como publicada">✓</a>${r.author==me.id||isAdmin()?`<a data-del="${r.id}" title="Eliminar">✕</a>`:''}</span></div>`;
  const nombre=k=>k=='none'?'Sin autor':(users[k]?.username||'(desconocido)');
  const load=async()=>{
    const {data}=await sb.from('reviews').select('id,game,body,url,author,status')
      .or('status.is.null,status.neq.publicada').order('created_at',{ascending:false});
    const g={};(data||[]).forEach(r=>(g[r.author||'none']??=[]).push(r));
    const keys=Object.keys(g).sort((a,b)=>a==me.id?-1:b==me.id?1:a=='none'?1:b=='none'?-1:nombre(a).localeCompare(nombre(b),'es'));
    box.innerHTML=keys.map(k=>`<details class="pg" data-k="${k}"${abiertos.has(k)?' open':''}><summary><b>${esc(nombre(k))}</b>${k==me.id?' <small>(tú)</small>':''}<span class="pgn">${g[k].length}</span></summary>${g[k].map(fila).join('')}</details>`).join('')
      ||'<p class="mut">No hay reseñas pendientes.</p>'};
  box.onclick=async e=>{const t=e.target;
    if(t.closest('select,summary'))return;               // el desplegable y la cabecera del grupo no abren la URL
    if(t.dataset.ok){const {data,error}=await sb.from('reviews').update({status:'publicada'}).eq('id',t.dataset.ok).select('id');
      if(error||!data?.length)alert('No se pudo marcar como publicada: '+(error?.message||'Supabase no permite modificar esta reseña.'));
      load();emit('pub')}
    else if(t.dataset.del){await sb.from('reviews').delete().eq('id',t.dataset.del);load()}
    else{const r=t.closest('.rv');if(r)openUrl(safeUrl(r.dataset.u))}};
  box.onchange=async e=>{const t=e.target;if(!t.dataset.st)return;
    const {data,error}=await sb.from('reviews').update({status:t.value}).eq('id',t.dataset.st).select('id');
    if(error||!data?.length){alert('No se pudo cambiar el estado: '+(error?.message||'Supabase no permite modificar esta reseña (falta una política de UPDATE en la tabla reviews).'));load()}};
  // El evento «toggle» no burbujea: se escucha en fase de captura
  box.addEventListener('toggle',e=>{const d=e.target;if(!d.dataset?.k)return;
    d.open?abiertos.add(d.dataset.k):abiertos.delete(d.dataset.k);guarda()},true);
  onData('pend',box,load);load()};

// Reseñas publicadas: todas las que están marcadas como publicadas en la base de datos
B.pub=box=>{
  let rows=[],err='';
  const draw=()=>{
    box.innerHTML=`<div class="gh"><b>Publicadas</b><small>${rows.length} reseñas</small></div>`
      +(err?`<p class="mut">${esc(err)}</p>`:'')
      +(!err&&!rows.length?'<p class="mut">Todavía no hay reseñas publicadas. Aparecerán aquí al marcarlas con ✓.</p>':'')
      +rows.map(r=>`<div class="rv${r.url?' lk':''}" data-u="${esc(r.url||'')}"><b>${esc(r.game)}</b>${users[r.author]?` <small>${esc(users[r.author].username)}</small>`:''}${r.body?`<p>${esc(r.body)}</p>`:''}</div>`).join('')};
  const load=async()=>{
    const {data,error}=await sb.from('reviews').select('id,game,body,url,author').eq('status','publicada').order('created_at',{ascending:false});
    err=error?'No se pueden cargar las reseñas: '+error.message:'';rows=data||[];draw()};
  box.onclick=e=>{const r=e.target.closest('.rv');if(r)openUrl(safeUrl(r.dataset.u))};
  onData('pub',box,load);load();
  const iv=setInterval(()=>box.isConnected?load():clearInterval(iv),60000)}; // también se refresca solo cada minuto

// Pendientes de jugar (play) y de comprar (buy)
function gameForm(k){
  modal(`<h2>${k=='buy'?'Pendiente de comprar':'Pendiente de jugar'}</h2><form id="gf">
    <label>Nombre del juego<input name="n" required></label>
    <label>URL ${k=='buy'?'(si es de Steam, se actualiza el precio solo)':'(opcional)'}<input name="u" type="url" placeholder="https://store.steampowered.com/app/..."></label>
    ${k=='buy'?'<label>Tu precio (€)<input name="p" type="number" step="0.01" min="0"></label>':''}
    <label>Nota (opcional)<input name="t"></label><button>Guardar</button></form>`);
  $('#gf').onsubmit=async e=>{e.preventDefault();const f=e.target,u=safeUrl(f.u.value);
    const {error}=await sb.from('games').insert({kind:k,name:f.n.value.trim(),url:u||null,appid:appIdOf(u),
      price:k=='buy'&&f.p.value!==''?+f.p.value:null,note:f.t.value.trim()||null});
    if(error)return alert('No se pudo guardar: '+error.message);
    $('#dlg').close();emit(k)}}
ACT.play=()=>gameForm('play');ACT.buy=()=>gameForm('buy');

function gameWidget(box,k){
  let rows=[],live={},warn='';
  const draw=()=>{
    const tot=k=='buy'?rows.reduce((s,r)=>s+(+r.price||0),0):0;
    box.innerHTML=rows.map(r=>{
      const l=r.appid&&live[r.appid];
      const lp=l?(l.free?'Gratis':l.price!=null?eur(l.price)+(l.discount?` <em>-${l.discount}%</em>`:''):''):'';
      const low=l&&l.price!=null&&r.price!=null&&l.price<=r.price;
      return `<div class="rv${r.url?' lk':''}" data-u="${esc(r.url||'')}"><b>${esc(r.name)}</b>${r.note?`<p>${esc(r.note)}</p>`:''}
        ${k=='buy'&&(r.price!=null||lp)?`<p>${r.price!=null?'Tu precio: '+eur(r.price):''}${lp?` · Steam ahora: <strong${low?' class="ok"':''}>${lp}</strong>`:''}${low?' ✔ en tu precio':''}</p>`:''}
        <span><a data-del="${r.id}" title="Quitar de la lista">✕</a></span></div>`}).join('')
      +(tot?`<small>Total: ${eur(tot)}</small>`:'')+(warn?`<small>${warn}</small>`:'');
  };
  const load=async()=>{
    const {data}=await sb.from('games').select('*').eq('kind',k).order('created_at');rows=data||[];draw();
    const ids=k=='buy'?[...new Set(rows.map(r=>r.appid).filter(Boolean))]:[];
    if(!ids.length)return;
    const {data:d,error}=await sb.functions.invoke('steam',{body:{appids:ids}});
    if(error||!d||d.error){const st=error?.context?.status;
      warn='Precio en vivo no disponible: '+(st==404?'la función «steam» no existe en Supabase (debe llamarse exactamente así).':st==401?'Supabase rechaza la llamada (desactiva «Verify JWT» en la función).':error?(error.message||'error de conexión'):d?.error||'respuesta vacía')+(st?' [HTTP '+st+']':'')}
    else{live=d;warn=''}
    draw()};
  box.onclick=async e=>{const t=e.target;
    if(t.dataset.del){await sb.from('games').delete().eq('id',t.dataset.del);load()}
    else{const r=t.closest('.rv');if(r)openUrl(safeUrl(r.dataset.u))}};
  onData(k,box,load);load();
  const iv=setInterval(()=>box.isConnected?load():clearInterval(iv),300000); // precios cada 5 min
}
B.play=box=>gameWidget(box,'play');B.buy=box=>gameWidget(box,'buy');
