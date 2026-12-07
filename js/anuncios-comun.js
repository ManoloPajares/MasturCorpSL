// ---------- Tablón de anuncios: utilidades compartidas (panel, tablón, creador, gestión) ----------
const ROLES_ANUNCIOS=['Administrador','Developer'];
const canAnuncios=()=>ROLES_ANUNCIOS.includes(me?.role);
const AN_TIPOS=['Actualización','Evento','Novedad','Corrección','Mantenimiento','Aviso'];
const AN_CAMBIOS={nuevo:'Nuevo',mejora:'Mejora',arreglo:'Arreglo',quitado:'Eliminado'};
const anFecha=a=>a.publicado_en?new Date(a.publicado_en).toLocaleDateString('es-ES',{day:'numeric',month:'long',year:'numeric'}):'Sin publicar';
const anVersion=v=>/^\d/.test(v||'')?'v'+v:(v||'');
// Siguiente versión a partir de la anterior: 1.2.3 -> parche 1.2.4 | menor 1.3.0 | mayor 2.0.0
function anSiguiente(prev,bump){
  const m=String(prev||'').match(/(\d+)\.(\d+)(?:\.(\d+))?/);if(!m)return '1.0.0';
  let a=+m[1],b=+m[2],c=+(m[3]||0);
  if(bump=='mayor'){a++;b=0;c=0}else if(bump=='menor'){b++;c=0}else c++;
  return a+'.'+b+'.'+c}
async function anUltimaVersion(excluir){
  const {data}=await sb.from('announcements').select('id,version').order('created_at',{ascending:false}).limit(30);
  return (data||[]).find(a=>a.id!=excluir&&a.version)?.version||''}

// Tarjeta de un anuncio. o.compacto = versión corta (pop-up); o.ultimo = marca «Última novedad»
function anHTML(a,o={}){
  const img=safeUrl(a.imagen),url=safeUrl(a.enlace),cs=(Array.isArray(a.cambios)?a.cambios:[]).filter(c=>c&&c.x);
  const ver=o.compacto?cs.slice(0,6):cs;
  const d=o.compacto&&!a.resumen&&a.descripcion&&a.descripcion.length>400?a.descripcion.slice(0,399)+'…':a.descripcion;
  return `<article class="an${a.importante?' imp':''}"${a.id?` id="a-${esc(a.id)}"`:''}>`
    +(img?`<img class="an-img" src="${esc(img)}" alt="" loading="lazy" onerror="this.remove()">`:'')
    +`<div class="an-b"><div class="an-m">${o.ultimo?'<span class="an-i">Última novedad</span>':''}<span class="an-t">${esc(a.tipo||'Anuncio')}</span>`
    +(a.version?`<span class="an-v">${esc(anVersion(a.version))}</span>`:'')+(a.importante?'<span class="an-i">Importante</span>':'')
    +(a.publicado===false?'<span class="an-d">Borrador</span>':'')+`<small>${anFecha(a)}</small></div>`
    +`<h3>${esc(a.titulo)}</h3>`
    +(a.resumen?`<p class="an-r">${esc(a.resumen)}</p>`:'')
    +(d&&!(o.compacto&&a.resumen)?`<p class="an-x">${esc(d)}</p>`:'')
    +(ver.length?`<ul class="an-c">${ver.map(c=>{const k=AN_CAMBIOS[c.t]?c.t:'mejora';return `<li data-k="${k}"><b>${AN_CAMBIOS[k]}</b><span>${esc(c.x)}</span></li>`}).join('')}${cs.length>ver.length?`<li class="an-mas">…y ${cs.length-ver.length} más</li>`:''}</ul>`:'')
    +(a.nota&&!o.compacto?`<div class="an-n">${esc(a.nota)}</div>`:'')
    +(url?`<a class="an-l" href="${esc(url)}" target="_blank" rel="noopener">${esc(a.enlace_texto||'Más información')} ↗</a>`:'')
    +'</div></article>'}

// Último anuncio visto (tabla announcement_seen; si no existe, se usa este navegador)
async function anVisto(){
  const {data,error}=await sb.from('announcement_seen').select('seen_at').eq('user_id',me.id).maybeSingle();
  if(error){try{return localStorage['anun_'+me.id]||null}catch{return null}}
  return data?.seen_at||null}
async function anMarcar(a){
  if(!a?.publicado_en)return;
  try{localStorage['anun_'+me.id]=a.publicado_en}catch{}
  await sb.from('announcement_seen').upsert({user_id:me.id,seen_at:a.publicado_en})}
