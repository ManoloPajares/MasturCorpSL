// ---------- Utilidades de calendario compartidas (widget del panel y página de eventos globales) ----------
const EV_COLORES=['#b4175a','#256a6e','#e67e22','#2980b9','#8e44ad','#27ae60','#c0392b','#f1c40f','#7f8c8d'];
const pad2=x=>String(x).padStart(2,'0');
const ymd=dt=>`${dt.getFullYear()}-${pad2(dt.getMonth()+1)}-${pad2(dt.getDate())}`;
const evColor=e=>/^#[0-9a-f]{6}$/i.test(e?.color||'')?e.color:(e?.owner?'#256a6e':'#b4175a');   // por defecto: global = rosa, propio = verde
const contraste=h=>{const n=parseInt(h.slice(1),16),r=n>>16,g=n>>8&255,b=n&255;return (r*299+g*587+b*114)/1000>150?'#241a33':'#fff'};
const fmtLarga=ds=>new Date(ds+'T00:00').toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long'});
const fmtCorta=ds=>new Date(ds+'T00:00').toLocaleDateString('es-ES',{day:'numeric',month:'short'});

function campoColor(sel){
  const v=sel||EV_COLORES[0];
  return `<div class="cp"><span>Color</span><div class="sw" data-sw>${EV_COLORES.map(c=>`<button type="button" class="swb${c==v?' on':''}" data-c="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join('')}`
    +`<input type="color" class="swc" value="${/^#[0-9a-f]{6}$/i.test(v)?v:'#b4175a'}" title="Otro color"></div><input type="hidden" name="color" value="${v}"></div>`}
function activarColor(form){
  const sw=form.querySelector('[data-sw]'),hid=form.elements.color;
  const set=c=>{hid.value=c;sw.querySelectorAll('.swb').forEach(b=>b.classList.toggle('on',b.dataset.c==c))};
  sw.onclick=e=>{const b=e.target.closest('.swb');if(b)set(b.dataset.c)};
  sw.querySelector('.swc').oninput=e=>set(e.target.value)}

// Datos extra de un evento: hora (inicio/fin), tipo, lugar y enlace
const EV_TIPOS=['Reunión','Publicación','Entrega','Cumpleaños','Recordatorio','Otro'];
const hm=v=>v?String(v).slice(0,5):'';
const horaTxt=e=>e?.hora?hm(e.hora)+(e.hora_fin?'–'+hm(e.hora_fin):''):'';
const porHora=(a,b)=>a.date.localeCompare(b.date)||(a.hora||'').localeCompare(b.hora||'');   // los de todo el día primero
const metaEv=e=>{const p=[horaTxt(e),e.tipo,e.lugar].filter(Boolean).map(esc).join(' · '),u=safeUrl(e.enlace);
  return (p?`<small class="cw-m">${p}</small>`:'')+(u?`<a class="cw-lk" href="${esc(u)}" target="_blank" rel="noopener">Abrir enlace ↗</a>`:'')};

// Formulario único para crear o editar un evento (propio o global). done() se llama al terminar.
function formEvento({ev,date,global,done}={}){
  const def=date||ev?.date||ymd(new Date());
  const tipos=!ev?.tipo||EV_TIPOS.includes(ev.tipo)?EV_TIPOS:[...EV_TIPOS,ev.tipo];
  modal(`<h2>${ev?'Editar evento':'Nuevo evento'}${global?' global':''}</h2><form id="ef">
    <label>Título<input name="t" required maxlength="120" value="${esc(ev?.title||'')}"></label>
    <label>Fecha<input name="d" type="date" required value="${def}"></label>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <label>Hora de inicio<input name="h" type="time" value="${hm(ev?.hora)}"></label>
      <label>Hora de fin<input name="hf" type="time" value="${hm(ev?.hora_fin)}"></label></div>
    <small>Sin hora, el evento es de todo el día.</small>
    <label>Tipo<select name="k"><option value="">Sin tipo</option>${tipos.map(x=>`<option${x==ev?.tipo?' selected':''}>${esc(x)}</option>`).join('')}</select></label>
    <label>Lugar (opcional)<input name="l" maxlength="120" placeholder="Sala, dirección, llamada…" value="${esc(ev?.lugar||'')}"></label>
    <label>Enlace (opcional)<input name="u" maxlength="300" placeholder="Videollamada, documento…" value="${esc(ev?.enlace||'')}"></label>
    <label>Descripción (opcional)<textarea name="x" rows="3" maxlength="500">${esc(ev?.description||'')}</textarea></label>
    ${campoColor(ev?.color||(global?EV_COLORES[0]:EV_COLORES[1]))}
    <small>${global?'Se mostrará en el calendario de todos los empleados.':'Solo lo verás tú.'}</small>
    <div style="display:flex;gap:8px"><button style="flex:1">${ev?'Guardar cambios':'Añadir evento'}</button>${ev?'<button type="button" class="g" id="edel">Eliminar</button>':''}</div>
    <small id="em"></small></form>`);
  const f=$('#ef');activarColor(f);
  f.onsubmit=async e=>{e.preventDefault();
    const h=f.h.value||null,hf=f.hf.value||null,u=f.u.value.trim();
    if(hf&&!h)return $('#em').textContent='Indica la hora de inicio si pones hora de fin.';
    if(h&&hf&&hf<h)return $('#em').textContent='La hora de fin no puede ser anterior a la de inicio.';
    const row={title:f.t.value.trim(),date:f.d.value,description:f.x.value.trim()||null,color:f.color.value,
      hora:h,hora_fin:hf,tipo:f.k.value||null,lugar:f.l.value.trim()||null,enlace:u?(safeUrl(u)||safeUrl('https://'+u)||null):null};
    const r=ev?await sb.from('events').update(row).eq('id',ev.id).select('id'):await sb.from('events').insert({...row,owner:global?null:me.id}).select('id');
    if(r.error||!r.data?.length)return $('#em').textContent='No se pudo guardar: '+(r.error?.message||'no tienes permiso para esto')
      +(/column|schema cache|hora|lugar|enlace|tipo|description|color/i.test(r.error?.message||'')?' (¿has ejecutado eventos-v3.sql en Supabase?)':'');
    $('#dlg').close();emit('cal');done&&done()};
  if(ev)$('#edel').onclick=async()=>{if(!confirm('¿Eliminar «'+ev.title+'»?'))return;
    const {error}=await sb.from('events').delete().eq('id',ev.id);
    if(error)return $('#em').textContent='No se pudo borrar: '+error.message;
    $('#dlg').close();emit('cal');done&&done()}}
