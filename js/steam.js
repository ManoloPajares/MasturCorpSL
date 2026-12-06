// ---------- Widget de Steam ----------
// Steam no permite mostrar su tienda, perfiles ni biblioteca dentro de otra página (bloquea los iframes).
// Lo único incrustable es la ficha oficial del juego (store.steampowered.com/widget/ID/), que se muestra aquí mismo.
function steamRef(v){v=String(v||'').trim();const m=v.match(/steamcommunity\.com\/(?:profiles|id)\/([^\/?#]+)/);return m?m[1]:v}
function steamUrls(ref){
  const num=/^\d{17}$/.test(ref),k=num?'profiles/':'id/',c='https://steamcommunity.com/'+k+encodeURIComponent(ref);
  return {perfil:c,biblioteca:c+'/games/?tab=all',inventario:c+'/inventory',lista:'https://store.steampowered.com/wishlist/'+k+encodeURIComponent(ref)}}
const popup=u=>{const w=open(u,'steam','width=1200,height=800');if(w)w.opener=null;else open(u,'_blank')};

B.steam=box=>{
  const ref=steamRef(me.steam),U=ref?steamUrls(ref):{};
  const links=[['Tienda','https://store.steampowered.com/'],['Comunidad','https://steamcommunity.com/']]
    .concat(ref?[['Mi perfil',U.perfil],['Biblioteca',U.biblioteca],['Lista de deseos',U.lista],['Inventario',U.inventario]]:[]);
  box.innerHTML=`<div class="prf"></div>
    <div class="stl">${links.map(([n,u])=>`<button class="g" data-u="${esc(u)}">${n}</button>`).join('')}</div>
    ${ref?'':'<p class="mut">Añade tu perfil de Steam en ⚙ Configuración para ver tus enlaces.</p>'}
    <form class="in"><input placeholder="Nombre, AppID o enlace de Steam" required><button>Buscar</button></form>
    <div class="sr"></div><div class="sf"></div>
    <small>Perfil, biblioteca e inventario se abren en ventana aparte: Steam no permite incrustarlos.</small>`;
  const sr=box.querySelector('.sr'),sf=box.querySelector('.sf');
  const show=id=>sf.innerHTML=`<iframe src="https://store.steampowered.com/widget/${id}/" title="Ficha de Steam"></iframe>`;
  box.onclick=e=>{const d=e.target.dataset;if(d.u)popup(d.u);else if(d.id)show(d.id)};
  box.querySelector('form').onsubmit=async e=>{e.preventDefault();const v=e.target[0].value.trim();
    const id=/^\d+$/.test(v)?v:appIdOf(v);
    if(id){sr.innerHTML='';return show(id)}
    sr.innerHTML='<small>Buscando…</small>';
    const {data:d,error}=await sb.functions.invoke('steam',{body:{search:v}});
    const r=d?.results||[];
    sr.innerHTML=error||d?.error?`<small>No se pudo buscar: ${esc(error?.message||d.error)}</small>`
      :r.length?r.map(x=>`<button class="g" data-id="${x.id}">${esc(x.name)}${x.price!=null?' · '+eur(x.price):''}</button>`).join('')
      :'<small>Sin resultados. Prueba con el AppID o pega el enlace del juego.</small>';
    if(r.length==1)show(r[0].id)};
  if(ref)sb.functions.invoke('steam',{body:{steam:ref}}).then(({data:d})=>{const p=d?.profile;if(!p||!box.isConnected)return;
    const st=p.gameextrainfo?'Jugando a '+p.gameextrainfo:['Desconectado','En línea','Ocupado','Ausente','Durmiendo','Con ganas de intercambiar','Con ganas de jugar'][p.personastate]||'';
    box.querySelector('.prf').innerHTML=`<img src="${esc(p.avatarfull)}" alt=""><div><b>${esc(p.personaname)}</b><br><small>${esc(st)}</small></div>`}).catch(()=>{});
};

// ---------- Steam +18: novedades, más vendidos, ofertas... (contenido para adultos) ----------
// Etiquetas fijas (ID de Steam, nombre). Para añadir más a mano, basta con una línea nueva aquí.
// Además, al abrir «＋ Etiquetas» se cargan todas las etiquetas populares de Steam y se pueden buscar por nombre.
const NOV_TAGS=[
  ['12095','Contenido sexual'],['6650','Desnudez'],['9130','Hentai'],['24904','NSFW'],['5611','Contenido para adultos'],
  ['4085','Anime'],['3799','Novela visual'],['9551','Simulador de citas'],['4947','Romance'],['7208','Protagonista femenina'],
  ['4726','Bonito'],['6426','Las decisiones importan'],['6971','Varios finales'],['1742','Rico en historia'],['44868','LGBTQ+'],
  ['31275','Basado en texto'],['3871','2D'],['4191','3D'],['599','Simulación'],['122','RPG'],['1684','Fantasía'],
  ['1664','Puzles'],['1666','Juego de cartas'],['12472','Gestión'],['4182','Un jugador']];
const NOV_LISTAS={recientes:'Más recientes',vendidos:'Más vendidos',populares:'Nuevos y populares',ofertas:'Ofertas',proximamente:'Próximamente'};
const NOV_ORDEN={'':'Orden de la lista',Released_DESC:'Fecha de salida',Reviews_DESC:'Reseñas',Price_ASC:'Precio: menor a mayor',Price_DESC:'Precio: mayor a menor',Name_ASC:'Nombre (A-Z)'};
const NOV_DET={};          // detalles por AppID (compartido entre repintados): undefined = sin pedir, {} = sin datos
let NOV_EXTRA=null;        // etiquetas populares cargadas desde Steam
B.nov=box=>{
  const PAGE=20,KEY='nov_tags',S={lista:'recientes',orden:''};
  let sel;try{sel=JSON.parse(localStorage[KEY]||'null')}catch{sel=null}
  if(!Array.isArray(sel)||!sel.length)sel=['12095'];
  const names=Object.fromEntries(NOV_TAGS);
  (NOV_EXTRA||[]).forEach(t=>names[t.id]=names[t.id]||t.name);
  let items=[],total=0,url='https://store.steampowered.com/',loading=false,err='',pick=false,filtro='',rid=0,tm=null;
  const abiertas=new Set();                              // tarjetas desplegadas (por AppID)
  const order=()=>NOV_TAGS.map(t=>t[0]).concat(Object.keys(names).filter(k=>!NOV_TAGS.some(t=>t[0]==k)).sort((a,b)=>names[a].localeCompare(names[b],'es')));
  const opts=(o,k)=>Object.entries(o).map(([v,t])=>`<option value="${v}"${v==S[k]?' selected':''}>${t}</option>`).join('');
  const precio=r=>r.price==null?'':r.price===0?'Gratis':eur(r.price)+(r.discount?' (-'+r.discount+'%)':'');
  const resumen=(s,n=220)=>s.length>n?s.slice(0,n-1).trimEnd()+'…':s;
  const valoracion=d=>d.review?`${esc(d.review.desc)} · ${d.review.pct}% de ${d.review.total.toLocaleString('es-ES')} reseñas`:'Sin reseñas';

  const card=r=>{
    const d=NOV_DET[r.appid],has=d!==undefined,rel=d?.released||r.released,op=abiertas.has(r.appid);
    const dev=d?.developers?.length?d.developers.join(', '):'',pub=d?.publishers?.filter(p=>!(d.developers||[]).includes(p)).join(', ');
    // Cerrada: portada, nombre, precio y desarrollador. Al pulsar se despliega el resto.
    return `<div class="rv lk" data-id="${r.appid}"><div class="nv"><img loading="lazy" src="${esc(r.image)}" alt=""><div><b>${esc(r.name)}</b>`
      +(precio(r)?`<p>${esc(precio(r))}</p>`:'')
      +(dev?`<p>Desarrollador: ${esc(dev)}</p>`:'')
      +`</div></div>`
      +(op?`<div class="mas">`
        +(pub?`<p>Editor: ${esc(pub)}</p>`:'')
        +(rel?`<p>Lanzamiento: ${esc(rel)}</p>`:'')
        +(d?.review||d?.metacritic?`<p>Valoración: ${valoracion(d)}${d.metacritic?' · Metacritic '+d.metacritic:''}</p>`:'')
        +(d?.description?`<p class="ds">${esc(d.description)}</p>`:'')
        +(d?.genres?.length?`<p>Géneros: ${esc(d.genres.join(', '))}</p>`:'')
        +(d?.tags?.length?`<div class="tg">${d.tags.map(t=>`<i>${esc(t)}</i>`).join('')}</div>`:'')
        +((!has||(!d.completo&&!d.fallo))?'<small>Cargando detalles…</small>':'')+(d?.fallo?'<small>No se pudieron cargar las etiquetas y la valoración.</small>':'')
        +`<button class="g" data-go="${esc(r.url)}">Abrir en Steam</button></div>`:'')
      +`</div>`};

  const draw=()=>{
    const sc=box.scrollTop,had=box.contains(document.activeElement)&&document.activeElement.dataset.f!==undefined,q=filtro.toLowerCase();
    box.innerHTML=`<div class="gh"><select data-k="lista" title="Lista">${opts(NOV_LISTAS,'lista')}</select><select data-k="orden" title="Ordenar por">${opts(NOV_ORDEN,'orden')}</select>`
      +`<button class="g" data-u="${esc(url)}" title="Abrir esta búsqueda en Steam">Steam</button><button class="g" data-op="r" title="Actualizar">↻</button></div>`
      +`<div class="tg">${sel.map(id=>`<button class="chip on" data-t="${id}" title="Quitar etiqueta">${esc(names[id]||'#'+id)} ✕</button>`).join('')}`
      +`<button class="chip" data-op="p">${pick?'Cerrar etiquetas':'＋ Etiquetas'}</button></div>`
      +(pick?`<input data-f="" placeholder="Filtrar etiquetas…" value="${esc(filtro)}"><div class="pk">${order().map(id=>`<button class="chip${sel.includes(id)?' on':''}" data-t="${id}"${q&&!names[id].toLowerCase().includes(q)?' hidden':''}>${esc(names[id])}</button>`).join('')}</div>`
        :'')
      +(sel.length>1?'<small>Se muestran los juegos que tienen todas las etiquetas elegidas.</small>':'')
      +(err?`<p class="mut">${esc(err)}</p>`:'')
      +(total&&!loading?`<small>${total.toLocaleString('es-ES')} juegos</small>`:'')
      +items.map(card).join('')
      +(!loading&&items.length<total?'<button class="g" data-op="m">Cargar más</button>':'')
      +(loading?'<small>Cargando…</small>':'');
    box.scrollTop=sc;
    if(had){const i=box.querySelector('[data-f]');if(i){i.focus();i.setSelectionRange(1e3,1e3)}}};

  const loadDet=async list=>{
    const ids=list.map(x=>x.appid).filter(i=>!(i in NOV_DET));
    if(!ids.length)return;
    const {data:d,error}=await sb.functions.invoke('steam',{body:{detalles:ids}});
    if(error||!d||d.error)err='No se pudieron cargar los detalles: '+(error?.message||d?.error||'respuesta vacía');
    else ids.forEach(i=>NOV_DET[i]=d[i]||{});
    if(box.isConnected)draw()};
  // Etiquetas y valoración solo se piden al desplegar una tarjeta (así se hacen muchas menos peticiones a Steam)
  const pidiendo=new Set();
  const pedirCompleto=async id=>{
    if(pidiendo.has(id)||NOV_DET[id]?.completo)return;
    pidiendo.add(id);
    const {data:d,error}=await sb.functions.invoke('steam',{body:{detalles:[id],completo:true}});
    pidiendo.delete(id);
    if(!error&&d&&!d.error&&d[id]?.completo)NOV_DET[id]=d[id];else NOV_DET[id]={...(NOV_DET[id]||{}),fallo:true};
    const it=items.find(x=>x.appid==id),el=box.querySelector(`.rv[data-id="${id}"]`);
    if(it&&el&&box.isConnected)el.outerHTML=card(it)};

  const load=async more=>{
    if(more&&loading)return;
    const my=++rid;loading=true;err='';if(!more)items=[];draw();
    const {data:d,error}=await sb.functions.invoke('steam',{body:{novedades:true,tags:sel,lista:S.lista,orden:S.orden,start:more?items.length:0,count:PAGE}});
    if(my!==rid)return;                                  // llegó tarde: ya se pidió otra cosa
    loading=false;
    if(error||!d||d.error){const st=error?.context?.status;
      err=st==404?'La función «steam» no existe en Supabase o no está actualizada.':st==401?'Supabase rechaza la llamada (desactiva «Verify JWT» en la función).':error?(error.message||'error de conexión'):d?.error||'respuesta vacía'}
    else{url=d.url;total=d.total;const nuevos=d.items;items=more?items.concat(nuevos):nuevos;
      if(!items.length)err='Steam no ha devuelto juegos con esta combinación de etiquetas. Quita alguna etiqueta, prueba otra lista u orden, o usa el botón «Steam» (con contenido para adultos puede exigir sesión iniciada).';
      else loadDet(nuevos)}
    draw()};

  const toggle=id=>{
    if(sel.includes(id)){if(sel.length==1)return;sel=sel.filter(x=>x!=id)}else sel=[...sel,id];
    try{localStorage[KEY]=JSON.stringify(sel)}catch{}
    draw();clearTimeout(tm);tm=setTimeout(()=>load(false),600)};   // espera un poco por si se eligen varias seguidas

  const openPick=async()=>{
    pick=!pick;draw();
    if(pick&&!NOV_EXTRA){
      const {data:d}=await sb.functions.invoke('steam',{body:{etiquetas:true}});
      NOV_EXTRA=d?.tags||[];NOV_EXTRA.forEach(t=>names[t.id]=names[t.id]||t.name);
      if(box.isConnected)draw()}};

  box.onchange=e=>{const k=e.target.dataset.k;if(k){S[k]=e.target.value;load(false)}};
  box.oninput=e=>{if(e.target.dataset.f===undefined)return;filtro=e.target.value;const q=filtro.toLowerCase();
    box.querySelectorAll('.pk [data-t]').forEach(b=>b.hidden=!!q&&!b.textContent.toLowerCase().includes(q))};
  box.onclick=e=>{const t=e.target;
    if(t.closest('select,input'))return;
    const c=t.closest('[data-t]');if(c)return toggle(c.dataset.t);
    const go=t.closest('[data-go]');if(go)return openUrl(safeUrl(go.dataset.go));
    const bu=t.closest('button[data-u]');if(bu)return popup(bu.dataset.u);
    const a=t.closest('button[data-op]')?.dataset.op;
    if(a=='m')load(true);else if(a=='r')load(false);else if(a=='p')openPick();
    else{const r=t.closest('.rv[data-id]');if(!r)return;const id=r.dataset.id,it=items.find(x=>x.appid==id);
      abiertas.has(id)?abiertas.delete(id):abiertas.add(id);if(it)r.outerHTML=card(it);if(abiertas.has(id))pedirCompleto(id)}};
  load(false);
  const iv=setInterval(()=>box.isConnected?load(false):clearInterval(iv),1800000)}; // se refresca solo cada 30 min
