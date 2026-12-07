// ---------- Pop-up del último anuncio: sale una sola vez por anuncio nuevo (lo llama auth.js tras entrar) ----------
async function mostrarAnuncio(){
  try{
    const {data:a,error}=await sb.from('announcements').select('*').eq('publicado',true).order('publicado_en',{ascending:false}).limit(1).maybeSingle();
    if(error||!a||!a.popup)return;
    const v=await anVisto();
    if(v&&new Date(v)>=new Date(a.publicado_en))return;      // ya lo ha visto
    const dlg=$('#dlg');if(dlg.open)return;                    // hay otra ventana abierta: no se marca, saldrá en la próxima entrada
    await anMarcar(a);
    dlg.classList.add('anun');dlg.addEventListener('close',()=>dlg.classList.remove('anun'),{once:true});
    modal(`<div class="an-pop">${anHTML(a,{compacto:true,ultimo:true})}<div class="an-pa"><button id="anVer">Ver el tablón de anuncios</button><button type="button" class="g" id="anOk">Entendido</button></div></div>`);
    $('#anVer').onclick=()=>location.href='anuncios.html';
    $('#anOk').onclick=()=>dlg.close();
  }catch(e){console.error('anuncio',e)}}
