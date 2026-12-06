// ---------- Notas: varias páginas, imágenes y dibujos ----------
let noteSel=null;
const cleanHtml=h=>{const d=new DOMParser().parseFromString(h||'','text/html');
  d.querySelectorAll('script,iframe,object,embed,style,link,meta').forEach(n=>n.remove());
  d.body.querySelectorAll('*').forEach(n=>[...n.attributes].forEach(a=>{
    if(/^on/i.test(a.name)||/^\s*javascript:/i.test(a.value))n.removeAttribute(a.name)}));
  return d.body.innerHTML};
const shrink=(file,max=1000)=>new Promise((ok,ko)=>{const im=new Image(),u=URL.createObjectURL(file);
  im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas'),x=c.getContext('2d');
    c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
    x.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);ok(c.toDataURL('image/jpeg',.8))};
  im.onerror=()=>ko(new Error('Imagen no válida'));im.src=u});

ACT.notes=async()=>{
  const {data,error}=await sb.from('notes').insert({title:'Página nueva',content:''}).select('id').single();
  if(error)return alert('No se pudo crear la página: '+error.message);
  noteSel=data.id;emit('notes')};

function drawModal(done){
  modal(`<h2>Dibujo</h2><form id="df"><canvas id="cv" width="800" height="500"></canvas>
    <div class="dr"><input type="color" id="dc" value="#000000" title="Color"><input type="range" id="dw" min="1" max="30" value="4" title="Grosor">
    <button type="button" class="g" id="de">Borrador</button><button type="button" class="g" id="dx">Limpiar</button></div>
    <button>Insertar en la nota</button></form>`);
  const cv=$('#cv'),x=cv.getContext('2d');let pen=true,down=false;
  const blank=()=>{x.fillStyle='#fff';x.fillRect(0,0,cv.width,cv.height)};blank();x.lineCap=x.lineJoin='round';
  const pt=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left)*cv.width/r.width,(e.clientY-r.top)*cv.height/r.height]};
  cv.onpointerdown=e=>{down=true;cv.setPointerCapture(e.pointerId);
    x.strokeStyle=pen?$('#dc').value:'#fff';x.lineWidth=$('#dw').value*(pen?1:3);
    const[a,b]=pt(e);x.beginPath();x.moveTo(a,b);x.lineTo(a+.01,b);x.stroke()};
  cv.onpointermove=e=>{if(!down)return;const[a,b]=pt(e);x.lineTo(a,b);x.stroke()};
  cv.onpointerup=cv.onpointercancel=()=>down=false;
  $('#dc').oninput=()=>pen=true;$('#de').onclick=()=>pen=false;$('#dx').onclick=blank;
  $('#df').onsubmit=e=>{e.preventDefault();done(cv.toDataURL('image/png'));$('#dlg').close()}}

B.notes=box=>{
  box.innerHTML=`<div class="nt"><div class="nt-bar"><select title="Página"></select>
    <button class="g" data-a="img" title="Insertar imagen">🖼</button><button class="g" data-a="draw" title="Hacer un dibujo">✏️</button>
    <button class="g" data-a="del" title="Borrar página">🗑</button></div>
    <input class="nt-t" placeholder="Título"><div class="nt-ed" contenteditable="true"></div>
    <small class="nt-s"></small><input type="file" accept="image/*" multiple hidden></div>`;
  const sel=box.querySelector('select'),ti=box.querySelector('.nt-t'),ed=box.querySelector('.nt-ed'),
        st=box.querySelector('.nt-s'),fi=box.querySelector('input[type=file]');
  let pages=[],cur=null,timer=null,saved=null;

  const flush=async()=>{clearTimeout(timer);timer=null;if(!cur)return;
    const title=ti.value.trim()||'Sin título',content=ed.innerHTML;
    const {error}=await sb.from('notes').update({title,content,updated_at:new Date().toISOString()}).eq('id',cur.id);
    st.textContent=error?'Error al guardar: '+error.message:'Guardado';
    if(!error){cur.title=title;cur.content=content;const o=[...sel.options].find(o=>o.value==cur.id);if(o)o.textContent=title}};
  const later=()=>{st.textContent='Guardando…';clearTimeout(timer);timer=setTimeout(flush,800)};
  const show=p=>{cur=p;sel.value=p?p.id:'';ti.value=p?p.title:'';ti.disabled=!p;
    ed.innerHTML=p?cleanHtml(p.content):'';ed.contentEditable=!!p;st.textContent=p?'':'Crea una página con el botón ＋'};
  const load=async()=>{
    const {data,error}=await sb.from('notes').select('id,title,content').order('created_at');
    if(error){st.textContent='No se pueden cargar las notas: '+error.message;return}
    pages=data||[];
    sel.innerHTML=pages.map(p=>`<option value="${p.id}">${esc(p.title)}</option>`).join('');
    const want=noteSel||cur?.id;noteSel=null;
    show(pages.find(p=>p.id==want)||pages[0]||null)};
  const addImg=src=>{if(!cur)return;const im=document.createElement('img');im.src=src;
    const fr=document.createDocumentFragment();fr.append(im,document.createElement('br'));
    if(saved&&ed.contains(saved.commonAncestorContainer)){saved.collapse(false);saved.insertNode(fr)}else ed.append(fr);
    later()};

  sel.onchange=async()=>{await flush();show(pages.find(p=>p.id==sel.value)||null)};
  ti.oninput=later;ed.oninput=later;
  ed.onblur=()=>{const s=getSelection();if(s.rangeCount)saved=s.getRangeAt(0).cloneRange()};
  ed.onpaste=async e=>{const f=[...e.clipboardData.files].find(x=>x.type.startsWith('image/'));
    if(!f)return;e.preventDefault();try{addImg(await shrink(f))}catch(x){alert(x.message)}};
  fi.onchange=async()=>{for(const f of fi.files){try{addImg(await shrink(f))}catch(x){alert(x.message)}}fi.value=''};
  box.onclick=async e=>{const a=e.target.dataset.a;
    if(a=='img')fi.click();
    else if(a=='draw'){if(cur)drawModal(addImg)}
    else if(a=='del'&&cur&&confirm('¿Borrar la página «'+cur.title+'»?')){
      clearTimeout(timer);timer=null;
      await sb.from('notes').delete().eq('id',cur.id);cur=null;load()}};
  onData('notes',box,async()=>{await flush();load()});load()};
