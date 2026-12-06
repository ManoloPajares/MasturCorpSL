// ---------- Widget de clasificación (usa rangos.js) ----------
B.rank=box=>{
  let rows=[],err='';
  const fila=u=>{const pos=rows.findIndex(x=>x.n==u.n)+1,r=rangoDe(u.n);
    return `<div class="rkw${u.id==me.id?' yo':''}"><span class="rkw-p">${pos}</span>`
      +`<img src="${esc(u.avatar_url||ini(u.username))}" alt="">`
      +`<div class="rkw-t"><b>${esc(u.username)}</b><small>${esc(r.n)}</small></div>`
      +`<b class="rkw-n">${u.n}</b>${iconoRango(r,32)}</div>`};
  const draw=()=>{
    if(err){box.innerHTML=`<p class="mut">${esc(err)}</p>`;return}
    const top=rows.slice(0,8),yo=rows.find(u=>u.id==me.id);
    box.innerHTML=rows.length
      ?top.map(fila).join('')+(yo&&!top.includes(yo)?'<div class="rkw-s">···</div>'+fila(yo):'')
      :'<p class="mut">Todavía no hay empleados.</p>'};
  const load=async()=>{
    const [a,b]=await Promise.all([
      sb.from('profiles').select('id,username,avatar_url,active').order('username'),
      sb.from('reviews').select('author').eq('status','publicada')]);
    if(a.error||b.error){err='No se puede cargar la clasificación: '+(a.error||b.error).message;draw();return}
    err='';const n={};(b.data||[]).forEach(r=>{if(r.author)n[r.author]=(n[r.author]||0)+1});
    rows=(a.data||[]).filter(u=>u.active).map(u=>({...u,n:n[u.id]||0}))
      .sort((x,y)=>y.n-x.n||x.username.localeCompare(y.username,'es'));
    draw()};
  box.onclick=()=>location.href='ranking.html';
  box.style.cursor='pointer';
  onData('pub',box,load);load();
  const iv=setInterval(()=>box.isConnected?load():clearInterval(iv),300000)};   // se refresca solo cada 5 min