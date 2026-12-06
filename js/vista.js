// ---------- Widgets a pantalla completa: vista.html?w=cal | notes | nov ----------
const W=new URLSearchParams(location.search).get('w');
const BOTON={cal:'＋ Nuevo evento',notes:'＋ Nueva página'};   // el botón «＋» que el widget tiene en su cabecera del panel

(async()=>{
  if(!B[W])return location.replace('index.html');            // widget desconocido
  const {data:{session}}=await sb.auth.getSession();
  if(!session)return location.replace('index.html');
  const {data}=await sb.from('profiles').select('*').eq('id',session.user.id).maybeSingle();
  if(!data||!data.active)return location.replace('index.html');
  me=data;
  document.title='MasturCorp · '+WN[W];$('#ttl').textContent=WN[W];
  if(ACT[W]&&BOTON[W]){const b=$('#mas');b.textContent=BOTON[W];b.hidden=false;b.onclick=()=>ACT[W]()}
  B[W]($('#vbox'))})();
