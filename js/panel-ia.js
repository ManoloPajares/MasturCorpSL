// ---------- Claudio edita el panel: estado que se le envía y ejecución de sus órdenes ----------
(function(){
  if(!document.getElementById('grid'))return;                // solo en el panel (index.html)
  const MAXW=30;
  const num=(v,min,max,d)=>{v=+v;return Number.isFinite(v)?Math.min(max,Math.max(min,Math.round(v))):d};
  const ancho=()=>Math.max(320,($('#main')?.clientWidth||innerWidth-210)-16);
  const alto=()=>$('#main')?.clientHeight||innerHeight-60;
  const tamDef=t=>({w:(TAM[t]&&TAM[t].w)||300,h:(TAM[t]&&TAM[t].h)||250});
  const tipos=()=>Object.keys(WN).filter(t=>B[t]).map(t=>({t,nombre:WN[t],...tamDef(t)}));
  const buscar=ref=>{ref=String(ref??'');return layout.find(w=>w.id==ref)||layout.find(w=>w.t==ref)||layout.find(w=>(WN[w.t]||'').toLowerCase()==ref.toLowerCase())};

  function contexto(){
    return {ancho:ancho(),alto:alto(),tipos:tipos(),chat:{modo:window.chatPos?chatPos.modo():'flotante'},
      layout:layout.map(w=>({id:w.id,t:w.t,x:Math.round(w.x),y:Math.round(w.y),w:Math.round(w.w),h:Math.round(w.h),z:w.z}))}}

  // Primer hueco libre donde cabe un widget de w×h
  function libre(w,h){
    const W=ancho();
    for(let y=20;y<4000;y+=20)for(let x=20;x+w<=Math.max(W,w+40);x+=20){
      if(!layout.some(o=>x<o.x+o.w+8&&x+w+8>o.x&&y<o.y+o.h+8&&y+h+8>o.y))return [x,y]}
    return [20,Math.max(20,...layout.map(o=>o.y+o.h+16))]}

  function organizar(o){
    if(!layout.length)return false;
    const modo=['cuadricula','columnas','fila','cascada'].includes(o.modo)?o.modo:'cuadricula';
    const gap=num(o.hueco,0,100,16),W=ancho(),fijoH=o.alto!=null?num(o.alto,100,1200,300):null;
    let lista=[...layout].sort((a,b)=>a.y-b.y||a.x-b.x);
    if(Array.isArray(o.orden)&&o.orden.length){
      const pri=[];o.orden.forEach(r=>{const w=buscar(r);if(w&&!pri.includes(w))pri.push(w)});
      lista=[...pri,...lista.filter(w=>!pri.includes(w))]}
    const auto=Math.max(1,Math.min(6,Math.floor((W-gap)/(300+gap))));
    let cols=num(o.columnas,1,8,auto);
    while(cols>1&&Math.floor((W-gap*(cols+1))/cols)<160)cols--;
    const cw=Math.floor((W-gap*(cols+1))/cols),alt=w=>fijoH??Math.min(560,Math.max(200,w.h));
    if(modo=='cuadricula'){
      let y=gap;
      for(let i=0;i<lista.length;i+=cols){
        const fila=lista.slice(i,i+cols),h=Math.max(...fila.map(alt));
        fila.forEach((w,j)=>{w.x=gap+j*(cw+gap);w.y=y;w.w=cw;w.h=h});
        y+=h+gap}
    }else if(modo=='columnas'){
      const col=Array(cols).fill(gap);
      lista.forEach(w=>{const c=col.indexOf(Math.min(...col));w.x=gap+c*(cw+gap);w.y=col[c];w.w=cw;w.h=fijoH??Math.max(100,w.h);col[c]+=w.h+gap})
    }else if(modo=='fila'){
      let x=gap;lista.forEach(w=>{w.x=x;w.y=gap;if(fijoH)w.h=fijoH;x+=w.w+gap})
    }else lista.forEach((w,i)=>{w.x=gap+i*32;w.y=gap+i*32;if(fijoH)w.h=fijoH});
    lista.forEach((w,i)=>{w.z=i+1});
    return true}

  function disponer(o){
    const specs=Array.isArray(o.widgets)?o.widgets.slice(0,MAXW):[];
    const resto=[...layout],nuevo=[];
    specs.forEach((s,i)=>{
      if(!s||!WN[s.t]||!B[s.t])return;
      const w=resto.find(x=>x.id==s.id)||resto.find(x=>x.t==s.t);
      if(w)resto.splice(resto.indexOf(w),1);
      const d=tamDef(s.t);
      nuevo.push({id:w?.id||crypto.randomUUID(),t:s.t,x:num(s.x,0,5000,w?.x??20),y:num(s.y,0,5000,w?.y??20),
        w:num(s.w,160,3000,w?.w??d.w),h:num(s.h,100,3000,w?.h??d.h),z:i+1})});
    if(!nuevo.length)return false;
    layout=nuevo;return true}

  function op(o){
    if(!o||typeof o!=='object')return false;
    switch(o.op){
      case 'anadir':{
        if(!WN[o.t]||!B[o.t]||layout.length>=MAXW)return false;
        const d=tamDef(o.t),w=num(o.w,160,3000,d.w),h=num(o.h,100,3000,d.h);
        const [x,y]=(o.x==null||o.y==null)?libre(w,h):[num(o.x,0,5000,20),num(o.y,0,5000,20)];
        layout.push({id:crypto.randomUUID(),t:o.t,x,y,w,h,z:Math.max(0,...layout.map(l=>l.z))+1});return true}
      case 'quitar':{const w=buscar(o.ref);if(!w)return false;layout.splice(layout.indexOf(w),1);return true}
      case 'vaciar':layout.splice(0);return true;
      case 'mover':{const w=buscar(o.ref);if(!w)return false;
        if(o.x!=null)w.x=num(o.x,0,5000,w.x);if(o.y!=null)w.y=num(o.y,0,5000,w.y);return true}
      case 'tam':{const w=buscar(o.ref);if(!w)return false;
        if(o.w!=null)w.w=num(o.w,160,3000,w.w);if(o.h!=null)w.h=num(o.h,100,3000,w.h);return true}
      case 'frente':{const w=buscar(o.ref);if(!w)return false;w.z=1e6;return true}
      case 'fondo':{const w=buscar(o.ref);if(!w)return false;w.z=-1;return true}
      case 'organizar':return organizar(o);
      case 'disponer':return disponer(o);
      case 'restablecer':layout=fixLayout(DEF.map(d=>({...d})));return true;
      case 'chat_anclar':if(window.chatPos)chatPos.anclar();return true;
      case 'chat_flotar':if(window.chatPos)chatPos.flotar(o.x,o.y);return true}
    return false}

  function aplicar(ops){
    if(!Array.isArray(ops)||!ops.length||!Array.isArray(layout))return;
    const antes=JSON.stringify(layout),chatAntes=localStorage.chat_pos||null;
    let n=0;
    for(const o of ops.slice(0,60)){try{if(op(o))n++}catch(e){console.error('panel',e)}}
    if(!n)return;
    norm();saveLayout();renderGrid();
    if(typeof toast=='function')toast('Pulsa aquí para deshacerlo.',{titulo:'Claudio ha cambiado tu panel',ms:15000,
      onClick:()=>{layout=JSON.parse(antes);norm();saveLayout();renderGrid();
        try{if(chatAntes)localStorage.chat_pos=chatAntes;else localStorage.removeItem('chat_pos')}catch{}
        if(window.chatPos)chatPos.aplica()}})}

  window.panelIA={contexto,aplicar};

  // Envuelve la llamada a la función «claude»: añade el estado del panel a lo que se envía
  // y recoge del streaming las órdenes de panel (sin pasárselas a claudio.js)
  const f0=window.fetch.bind(window);
  window.fetch=async function(input,init){
    const url=typeof input=='string'?input:(input&&input.url)||'';
    const esClaude=/\/functions\/v1\/claude(\?|$)/.test(url);
    if(esClaude&&init&&typeof init.body=='string'&&Array.isArray(layout)){
      try{const b=JSON.parse(init.body);b.panel=contexto();init={...init,body:JSON.stringify(b)}}catch{}}
    const r=await f0(input,init);
    if(!esClaude||!r.ok||!r.body)return r;
    const dec=new TextDecoder(),enc=new TextEncoder();let buf='';
    const ts=new TransformStream({
      transform(chunk,ctrl){
        buf+=dec.decode(chunk,{stream:true});
        let i;
        while((i=buf.indexOf('\n'))>=0){
          const linea=buf.slice(0,i+1);buf=buf.slice(i+1);
          let ev=null;try{ev=JSON.parse(linea)}catch{}
          if(ev&&ev.t==='panel'){try{aplicar(ev.v)}catch(e){console.error(e)}continue}
          ctrl.enqueue(enc.encode(linea))}},
      flush(ctrl){if(buf)ctrl.enqueue(enc.encode(buf))}});
    return new Response(r.body.pipeThrough(ts),{status:r.status,statusText:r.statusText,headers:r.headers})};
})();