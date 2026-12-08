// ---------- Tierlists: utilidades compartidas ----------
const ROLES_TIER=['Administrador','Developer','Reseñador experto','Pajero pro'];     // pueden crear y editar
const canTier=()=>ROLES_TIER.includes(me?.role);
const TL_BUCKET='tierlists';
const rid=()=>Math.random().toString(36).slice(2,8);
const TL_COLORES=['#ff7f7f','#ffbf7f','#ffdf7f','#ffff7f','#bfff7f','#7fff7f','#7fffbf','#7fffff','#7fbfff','#7f7fff','#bf7fff','#ff7fff','#c8c8c8','#ffffff','#3a3a3a'];
const TL_PLANTILLAS={
  god:{n:'GOD TIER → Crap Tier',t:[['GOD TIER','#ff7f7f'],['Top Tier','#ffbf7f'],['High Tier','#ffdf7f'],['Mid Tier','#ffff7f'],['Low Tier','#bfff7f'],['Crap Tier','#7fff7f']]},
  sf:{n:'S → F',t:[['S','#ff7f7f'],['A','#ffbf7f'],['B','#ffdf7f'],['C','#ffff7f'],['D','#bfff7f'],['F','#7fff7f']]},
  top:{n:'Top 5',t:[['1º','#ffdf7f'],['2º','#c8c8c8'],['3º','#d9a066'],['4º','#bfff7f'],['5º','#7fffff']]},
  vacia:{n:'Una sola fila',t:[['Fila 1','#ffbf7f']]}};
const TL_ESTILO={tema:'dark',fondo:'#1a1a17',img:80,etiqueta:110,letra:14,ajuste:'cover',bordes:true,nombres:false};
const tlNuevo=k=>({estilo:{...TL_ESTILO},tiers:TL_PLANTILLAS[k||'god'].t.map(([n,c])=>({id:rid(),n,c,imgs:[]})),pool:[],imgs:{}});
function tlNorm(d){d=d&&typeof d=='object'?d:{};
  const imgs=d.imgs&&typeof d.imgs=='object'?d.imgs:{},ok=id=>id in imgs;
  return {estilo:{...TL_ESTILO,...(d.estilo||{})},imgs,
    tiers:(Array.isArray(d.tiers)?d.tiers:[]).map(t=>({id:t.id||rid(),n:String(t.n??''),c:/^#[0-9a-f]{6}$/i.test(t.c)?t.c:'#cccccc',imgs:(Array.isArray(t.imgs)?t.imgs:[]).filter(ok)})),
    pool:(Array.isArray(d.pool)?d.pool:[]).filter(ok)}}
const tlContraste=h=>{const n=parseInt(String(h||'#000000').slice(1),16),r=n>>16,g=n>>8&255,b=n&255;return (r*299+g*587+b*114)/1000>150?'#241a33':'#fff'};
async function tlUrls(paths){
  if(!paths.length)return {};
  const {data}=await sb.storage.from(TL_BUCKET).createSignedUrls(paths,3600),o={};
  (data||[]).forEach(x=>{if(x.signedUrl)o[x.path]=x.signedUrl});return o}
const tlRutas=d=>Object.values(d?.imgs||{}).map(i=>i.p).filter(Boolean);
