// ---------- Widget de calendario (se usa en el panel y en la página ampliada vista.html) ----------
// Necesita calendario-comun.js (ymd, formEvento, evColor...) cargado antes.
B.cal=box=>{
  let d=new Date();d.setDate(1);let sel=ymd(new Date()),evs=[],prox=[],err='';
  const hoy=()=>ymd(new Date()),vis=`owner.is.null,owner.eq.${me.id}`;
  const mio=e=>e.owner==me.id||(!e.owner&&canGlobal());
  const load=async()=>{
    const y=d.getFullYear(),m=d.getMonth(),n=new Date(y,m+1,0).getDate();
    const [a,b]=await Promise.all([
      sb.from('events').select('*').or(vis).gte('date',`${y}-${pad2(m+1)}-01`).lte('date',`${y}-${pad2(m+1)}-${pad2(n)}`).order('date'),
      sb.from('events').select('*').or(vis).gte('date',hoy()).order('date').limit(5)]);
    err=a.error?'No se pueden cargar los eventos: '+a.error.message:'';evs=(a.data||[]).sort(porHora);prox=(b.data||[]).sort(porHora);draw()};
  const item=(e,conFecha)=>`<div class="cw-e" style="--c:${esc(evColor(e))}"><div><b>${esc(e.title)}</b>${e.owner?'':' <small>(global)</small>'}${conFecha?`<small> · ${fmtCorta(e.date)}</small>`:''}`
    +metaEv(e)+(e.description?`<p>${esc(e.description)}</p>`:'')+`</div>`
    +(mio(e)?`<span><a data-ed="${e.id}" title="Editar">✎</a><a data-x="${e.id}" title="Eliminar">✕</a></span>`:'')+'</div>';
  const draw=()=>{
    const y=d.getFullYear(),m=d.getMonth(),n=new Date(y,m+1,0).getDate(),off=(d.getDay()+6)%7,t=hoy(),mes=`${y}-${pad2(m+1)}`;
    let g=[...'LMXJVSD'].map(x=>`<i>${x}</i>`).join('')+'<span></span>'.repeat(off);
    for(let i=1;i<=n;i++){const ds=`${mes}-${pad2(i)}`,e=evs.filter(x=>x.date==ds);
      g+=`<button class="cw-d${ds==t?' hoy':''}${ds==sel?' sel':''}" data-d="${ds}"${e.length?` title="${esc(e.map(x=>(x.hora?hm(x.hora)+' ':'')+x.title).join(' · '))}"`:''}><span>${i}</span>`
        +(e.length?`<em>${e.slice(0,3).map(x=>`<u style="background:${esc(evColor(x))}"></u>`).join('')}${e.length>3?'<small>+</small>':''}</em>`:'')+'</button>'}
    const dia=sel&&sel.startsWith(mes)?evs.filter(x=>x.date==sel):null;
    const ag=dia?`<div class="cw-t"><b>${esc(fmtLarga(sel))}</b><span><button class="g" data-add="${sel}">＋ Añadir</button> <button class="g" data-prox>Próximos</button></span></div>`+dia.map(e=>item(e,false)).join('')
        +(dia.length?'':'<p class="mut">Sin eventos este día. Doble clic en un día para añadir uno.</p>')
      :`<div class="cw-t"><b>Próximos eventos</b></div>`+(prox.length?prox.map(e=>item(e,true)).join(''):'<p class="mut">No hay eventos próximos.</p>');
    box.innerHTML=`<div class="cw"><div class="cw-h"><button class="g" data-n="-1" title="Mes anterior">‹</button><b>${d.toLocaleDateString('es-ES',{month:'long',year:'numeric'})}</b>`
      +`<button class="g" data-n="1" title="Mes siguiente">›</button><button class="g" data-hoy title="Ir a hoy">Hoy</button></div><div class="cw-g">${g}</div>`
      +(err?`<p class="mut">${esc(err)}</p>`:'')+`<div class="cw-a">${ag}</div>`
      +(canGlobal()?'<a class="cw-l" href="eventos.html">Gestionar eventos globales →</a>':'')+'</div>'};
  box.onclick=async e=>{const b=e.target.closest('[data-n],[data-d],[data-hoy],[data-add],[data-prox],[data-ed],[data-x]');if(!b)return;const k=b.dataset;
    if(k.n!==undefined){d=new Date(d.getFullYear(),d.getMonth()+ +k.n,1);const h=new Date();
      sel=d.getFullYear()==h.getFullYear()&&d.getMonth()==h.getMonth()?hoy():null;load()}
    else if(k.hoy!==undefined){d=new Date();d.setDate(1);sel=hoy();load()}
    else if(k.d){sel=sel==k.d?null:k.d;draw()}
    else if(k.add)formEvento({date:k.add})
    else if(k.prox!==undefined){sel=null;draw()}
    else if(k.ed){const ev=[...evs,...prox].find(x=>x.id==k.ed);if(ev)formEvento({ev,global:!ev.owner})}
    else if(k.x){const ev=[...evs,...prox].find(x=>x.id==k.x);if(!ev||!confirm('¿Eliminar «'+ev.title+'»?'))return;
      const {error}=await sb.from('events').delete().eq('id',k.x);if(error)alert('No se pudo borrar: '+error.message);load()}};
  box.ondblclick=e=>{const b=e.target.closest('[data-d]');if(b)formEvento({date:b.dataset.d})};   // doble clic en un día = nuevo evento
  onData('cal',box,load);load()};

ACT.cal=()=>formEvento({date:ymd(new Date())});            // botón ＋ de la cabecera del widget (evento propio)
