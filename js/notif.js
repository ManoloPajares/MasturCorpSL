// ---------- Notificaciones: avisos en pantalla y aviso de que Claudio ha terminado ----------
(function(){
  let caja=null;
  window.toast=function(texto,o={}){
    if(!caja){caja=document.createElement('div');caja.id='toasts';caja.setAttribute('aria-live','polite');document.body.append(caja)}
    const t=document.createElement('div');t.className='toast';t.setAttribute('role','status');
    if(o.titulo){const b=document.createElement('b');b.textContent=o.titulo;t.append(b)}
    const s=document.createElement('span');s.textContent=String(texto||'');t.append(s);
    let tm;const quitar=()=>{clearTimeout(tm);t.remove()};
    tm=setTimeout(quitar,o.ms||6000);
    t.onclick=()=>{quitar();if(o.onClick)o.onClick()};
    caja.append(t);
    while(caja.children.length>4)caja.firstChild.remove()};

  // ¿Está el usuario viendo ahora mismo a Claudio?
  window.claudioVisible=()=>{
    if(document.hidden)return false;
    const cb=document.getElementById('chatBox');
    if(cb&&!cb.hidden&&typeof modoIA!='undefined'&&modoIA)return true;
    const fp=document.getElementById('claudioPanel');
    if(fp&&!fp.hidden)return true;
    return !!document.querySelector('.card>.ia-root')};          // widget de Claudio en el panel

  window.abrirClaudio=()=>{
    const cb=document.getElementById('chatBox');
    if(cb){cb.hidden=false;if(typeof iaOpen=='function')iaOpen();dispatchEvent(new Event('claudio:abierto'));return}
    const fab=document.getElementById('claudioFab'),p=document.getElementById('claudioPanel');
    if(fab&&p&&p.hidden)fab.click()};

  // Detecta cuándo termina de llegar la respuesta de Claudio (la función «claude» responde en streaming)
  const f0=window.fetch.bind(window);
  window.fetch=async function(input,init){
    const r=await f0(input,init);
    try{
      const url=typeof input=='string'?input:(input&&input.url)||'';
      if(/\/functions\/v1\/claude(\?|$)/.test(url)&&r.ok&&r.body){
        const [a,b]=r.body.tee();
        (async()=>{try{const rd=b.getReader();for(;;){const {done}=await rd.read();if(done)break}}catch{}
          dispatchEvent(new Event('claudio:listo'))})();
        return new Response(a,{status:r.status,statusText:r.statusText,headers:r.headers})}
    }catch{}
    return r};

  addEventListener('claudio:listo',()=>{
    if(window.claudioVisible())return;
    toast('Claudio ha terminado de responder',{titulo:'Claudio',onClick:window.abrirClaudio})});
})();