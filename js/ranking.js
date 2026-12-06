// ---------- Clasificación de empleados por reseñas publicadas ----------
let rows=[];

function draw(){
  $('#rk').innerHTML=`<small>${rows.length} empleado${rows.length==1?'':'s'}</small><div class="rk-l">`
    +rows.map(u=>{
      const pos=rows.findIndex(x=>x.n==u.n)+1,r=rangoDe(u.n),s=rangoSig(u.n);
      const pct=s?Math.round((u.n-r.min)/(s.min-r.min)*100):100;
      return `<div class="rk-r${u.id==me.id?' yo':''}"><span class="rk-p">${pos}</span>
        <img class="av" src="${esc(u.avatar_url||ini(u.username))}" alt="">
        <div><b>${esc(u.username)}</b>${u.id==me.id?' <small>(tú)</small>':''}<span class="rk-n">${esc(r.n)}${s?` · faltan ${s.min-u.n} para ${esc(s.n)}`:' · rango máximo'}</span>
          <div class="rk-t"><i style="width:${pct}%"></i></div></div>
        <div class="rk-c"><b>${u.n}</b><br><small>reseña${u.n==1?'':'s'}</small></div>${iconoRango(r)}</div>`}).join('')+'</div>'
    +'<h3>Rangos</h3><div class="leyenda" style="margin-top:8px">'
    +[...RANGOS].reverse().map(r=>`<div>${iconoRango(r,44)}<div><b>${esc(r.n)}</b><br><small>${r.min?r.min+'+ reseñas':'Rango inicial'}</small></div></div>`).join('')+'</div>'}

async function load(){
  const [a,b]=await Promise.all([
    sb.from('profiles').select('id,username,avatar_url,active').order('username'),
    sb.from('reviews').select('author').eq('status','publicada')]);
  if(a.error||b.error){$('#rk').innerHTML=`<p class="mut">No se puede cargar la clasificación: ${esc((a.error||b.error).message)}</p>`;return}
  const n={};(b.data||[]).forEach(r=>{if(r.author)n[r.author]=(n[r.author]||0)+1});
  rows=(a.data||[]).filter(u=>u.active).map(u=>({...u,n:n[u.id]||0}))
    .sort((x,y)=>y.n-x.n||x.username.localeCompare(y.username,'es'));
  draw()}

(async()=>{
  const {data:{session}}=await sb.auth.getSession();
  if(!session)return location.replace('index.html');
  const {data}=await sb.from('profiles').select('*').eq('id',session.user.id).maybeSingle();
  if(!data||!data.active)return location.replace('index.html');
  me=data;await load()})();