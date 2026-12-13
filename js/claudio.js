// ---------- Claudio: asistente de IA ----------
// Sustituye a ia.js. Tres formas de verlo:
//   · en el panel (index.html): entrada «🤖 Claudio» dentro del chat (la abre chat.js con iaOpen()).
//   · en el panel: widget «Claudio» (se añade desde «Editar panel»).
//   · en cualquier otra página: botón flotante «🤖 Claudio» abajo a la derecha.
// Necesita config.js (URL_, KEY, sb) y core.js (esc, me...). Cargar DESPUÉS de core.js.
//
// Claudio responde con un bloque ```acciones [...] ``` al final. Hay dos tipos de acciones:
//   · Del formulario de la página (campo, escribir, fila, quitar, mover, plantilla): las aplica window.ClaudioPagina
//     (lo define resena.js en el creador de reseñas).
//   · Generales (evento, mensaje, nota...): las ejecuta este archivo con la sesión del empleado.
//     Las que afectan a otras personas (mensajes, eventos globales, borrar) piden confirmación en una tarjeta.
(() => {
let modo = false;                                   // true mientras se ve dentro del chat del panel

// ---------- Markdown mínimo y seguro: todo se escapa primero ----------
function md(s) {
  const code = [];
  s = String(s || '').replace(/```[^\n`]*\n?([\s\S]*?)(?:```|$)/g, (_, c) => { code.push(c.replace(/\n$/, '')); return '\u0000' + (code.length - 1) + '\u0000'; });
  s = esc(s)
    .replace(/`([^`\n]+)`/g, '<code>$1</code>')
    .replace(/^#{1,6}[ \t]+(.+)$/gm, '<b>$1</b>')
    .replace(/^[ \t]*[-*][ \t]+/gm, '• ')
    .replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>')
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:!?]|$)/gm, '$1<i>$2</i>')
    .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<pre><code>${esc(code[i])}</code></pre>`);
}

// ---------- El bloque ```acciones ... ``` que escribe Claudio al final de su respuesta ----------
const RE_ACC = /```acciones\s*([\s\S]*?)```/;
function separar(t) {
  t = String(t || '');
  let acc = []; const m = t.match(RE_ACC);
  if (m) { try { const j = JSON.parse(m[1]); acc = Array.isArray(j) ? j : []; } catch { /* JSON roto: se ignora */ } }
  const i = t.indexOf('```acciones');
  return { texto: (i >= 0 ? t.slice(0, i) : t).trim(), acc, pendiente: i >= 0 && !m };   // pendiente = el bloque aún se está escribiendo
}

const redu = (file, max = 1280) => new Promise((ok, ko) => {
  const im = new Image(), u = URL.createObjectURL(file);
  im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', .8)); };
  im.onerror = () => ko(new Error('Imagen no válida')); im.src = u;
});

// ---- Archivos adjuntos (cualquier tipo). Se guardan en memoria y solo se suben al chat si el empleado confirma un mensaje que los lleva ----
const ADJ_MAX = 10 * 1024 * 1024, ADJ_N = 5, ADJ_BLOQ = /\.(exe|bat|cmd|com|scr|msi|vbs|ps1|jar|dll)$/i;
const ADJ_TXT = /\.(txt|md|csv|tsv|json|xml|html?|log|srt|ya?ml|ini|css|js|ts|sql)$/i;
const ADJ_REG = new Map();      // id -> { file }  (se pierde al recargar la página)
const adjTam = n => n < 1024 ? n + ' B' : n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
const adjSeguro = n => String(n).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.-]+/g, '_').slice(-80) || 'archivo';
const adjLeer = f => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => ko(new Error('No se pudo leer ' + f.name)); r.readAsDataURL(f); });
async function adjSubir(f, sala) {
  const p = `${sala}/${crypto.randomUUID()}-${adjSeguro(f.name)}`;
  const { error } = await sb.storage.from('chat-files').upload(p, f, { contentType: f.type || 'application/octet-stream' });
  if (error) throw new Error(`«${f.name}»: ${error.message}` + (/row-level|not found|bucket/i.test(error.message) ? ' (¿has ejecutado sql/chat-adjuntos.sql en Supabase?)' : ''));
  return { p, n: f.name.slice(0, 120), t: f.type || 'application/octet-stream', s: f.size };
}

// =====================================================================
//  ACCIONES GENERALES (valen en cualquier página)
// =====================================================================
const OPS_GLOBALES = new Set(['evento', 'evento_editar', 'evento_borrar', 'mensaje', 'nota', 'juego_lista', 'resena_pendiente', 'ir', 'tema']);
const tx = (v, n) => String(v ?? '').trim().slice(0, n);
const norm = s => String(s ?? '').trim().toLowerCase();
const fmtF = ds => String(ds).split('-').reverse().join('/');
const fechaOk = s => { if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false; const d = new Date(s + 'T00:00');
  return !isNaN(d) && d.getFullYear() == +s.slice(0, 4) && d.getMonth() + 1 == +s.slice(5, 7) && d.getDate() == +s.slice(8, 10); };
const horaOk = s => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const puedeGlobal = () => typeof canGlobal === 'function' && canGlobal();
const esAdmin = () => typeof isAdmin === 'function' && isAdmin();
const avisar = t => { if (typeof emit === 'function') emit(t); };   // refresca los widgets de la página (si los hay)

const PAGINAS = {
  panel: ['Panel', 'index.html'], ranking: ['Clasificación', 'ranking.html'], plantilla: ['Plantilla', 'directorio.html'],
  crear_resena: ['Creador de reseñas', 'resena.html'], mis_resenas: ['Mis reseñas', 'mis-resenas.html'], publicadas: ['Reseñas publicadas', 'publicadas.html'],
  calendario: ['Calendario', 'vista.html?w=cal'], notas: ['Notas', 'vista.html?w=notes'], steam18: ['Steam +18', 'vista.html?w=nov'], tierlists: ['Tierlists', 'tierlists.html'],
  eventos_globales: ['Eventos globales', 'eventos.html', 'g'], gestionar_resenas: ['Gestionar reseñas', 'admin-resenas.html', 'a'], empleados: ['Empleados', 'empleados.html', 'a']};
const CAMPOS_EV = { title: 'título', date: 'fecha', hora: 'hora', hora_fin: 'hora de fin', tipo: 'tipo', lugar: 'lugar', enlace: 'enlace', description: 'descripción', color: 'color' };

// Valida y convierte los campos de un evento. parcial = edición (solo los campos que vienen)
function filaEvento(a, global, parcial) {
  const f = {}, err = [], has = k => !parcial || a[k] !== undefined;
  if (has('titulo')) { f.title = tx(a.titulo, 120); if (!f.title) err.push('falta el título'); }
  if (has('fecha')) { f.date = tx(a.fecha, 10); if (!fechaOk(f.date)) err.push('la fecha debe ser AAAA-MM-DD'); }
  if (has('hora')) { f.hora = tx(a.hora, 5) || null; if (f.hora && !horaOk(f.hora)) err.push('hora de inicio no válida'); }
  if (has('hora_fin')) { f.hora_fin = tx(a.hora_fin, 5) || null; if (f.hora_fin && !horaOk(f.hora_fin)) err.push('hora de fin no válida'); }
  if (f.hora_fin && f.hora !== undefined && !f.hora) err.push('hay hora de fin pero no de inicio');
  if (f.hora && f.hora_fin && f.hora_fin < f.hora) err.push('la hora de fin es anterior a la de inicio');
  if (has('tipo')) f.tipo = tx(a.tipo, 40) || null;
  if (has('lugar')) f.lugar = tx(a.lugar, 120) || null;
  if (has('enlace')) { const u = tx(a.enlace, 300); f.enlace = u ? (safeUrl(u) || safeUrl('https://' + u) || null) : null; }
  if (has('descripcion')) f.description = tx(a.descripcion, 500) || null;
  if (has('color') || !parcial) { const c = tx(a.color, 7); f.color = /^#[0-9a-f]{6}$/i.test(c) ? c : (parcial ? undefined : (global ? '#b4175a' : '#256a6e')); }
  Object.keys(f).forEach(k => f[k] === undefined && delete f[k]);
  return { f, err };
}
const cuando = f => [fmtF(f.date) + (f.hora ? ' · ' + f.hora + (f.hora_fin ? '–' + f.hora_fin : '') : ' · todo el día'), f.tipo, f.lugar].filter(Boolean).join(' · ');

// Tarjeta de confirmación: nada se ejecuta hasta que el empleado pulsa el botón
function tarjeta(host, { titulo, lineas = [], editable, ok, run }) {
  const d = document.createElement('div'); d.className = 'ia-ap ia-pr';
  d.innerHTML = `<b>${esc(titulo)}</b>` + lineas.filter(Boolean).map(l => `<div>${esc(l)}</div>`).join('')
    + (editable != null ? `<textarea class="ia-pt" rows="4" maxlength="2000">${esc(editable)}</textarea>` : '')
    + `<div class="ia-pb"><button type="button" class="ia-pok">${esc(ok)}</button><button type="button" class="g ia-pno">Descartar</button></div><small class="ia-pm"></small>`;
  host.append(d);
  const m = d.querySelector('.ia-pm'), ta = d.querySelector('.ia-pt');
  d.querySelector('.ia-pno').onclick = () => { d.innerHTML = '<small>Descartado</small>'; };
  d.querySelector('.ia-pok').onclick = async e => {
    const b = e.currentTarget; b.disabled = true; m.textContent = 'Un momento…';
    try { const r = await run(ta ? ta.value : undefined); d.innerHTML = `<small>${esc(r)}</small>`; }
    catch (x) { b.disabled = false; m.textContent = '⚠ ' + x.message; }
  };
}
function botonIr(host, nombre, href) {
  const d = document.createElement('div'); d.className = 'ia-ap';
  d.innerHTML = `<button type="button" class="ia-go">Abrir «${esc(nombre)}» →</button>`;
  d.querySelector('button').onclick = () => { location.href = href; };
  host.append(d);
}
// Busca un elemento por nombre: exacto, y si no, que lo contenga y sea único
function buscar(lista, q, get) {
  const n = norm(q); if (!n) return { no: 'falta el nombre' };
  const ex = lista.filter(x => norm(get(x)) == n);
  if (ex.length == 1) return { v: ex[0] };
  const par = ex.length ? ex : lista.filter(x => norm(get(x)).includes(n));
  if (par.length == 1) return { v: par[0] };
  return { no: par.length ? 'hay varios («' + par.slice(0, 5).map(get).join('», «') + '»), sé más concreto' : 'no existe' };
}

async function opEvento(a) {
  const global = !!a.global;
  if (global && !puedeGlobal()) return { no: 'No tienes permiso para crear eventos globales' };
  const { f, err } = filaEvento(a, global, false);
  if (err.length) return { no: 'Evento «' + tx(a.titulo, 60) + '»: ' + err.join(', ') };
  const crear = async () => {
    const { data, error } = await sb.from('events').insert({ ...f, owner: global ? null : me.id }).select('id');
    if (error || !data?.length) throw new Error(error?.message || 'no tienes permiso para esto');
    avisar('cal'); return data[0].id;
  };
  if (global) return { tarjeta: { titulo: '📅 Evento GLOBAL: lo verán todos los empleados', lineas: [f.title, cuando(f), f.description], ok: 'Crear evento global', run: async () => { await crear(); return 'Evento global «' + f.title + '» creado ✔'; } } };
  const id = await crear();
  return { ok: `Evento «${f.title}» en tu calendario (${cuando(f)})`, undo: async () => { await sb.from('events').delete().eq('id', id); avisar('cal'); } };
}

async function opEventoEditar(a) {
  const id = tx(a.id, 64);
  if (!/^[\w-]+$/.test(id)) return { no: 'Falta el id del evento' };
  const { data: prev, error } = await sb.from('events').select('*').eq('id', id).maybeSingle();
  if (error || !prev) return { no: 'No encuentro ese evento' };
  const global = !prev.owner;
  if (global && !puedeGlobal()) return { no: 'No tienes permiso para editar eventos globales' };
  const { f, err } = filaEvento(a, global, true);
  if (err.length) return { no: 'Evento «' + prev.title + '»: ' + err.join(', ') };
  if (!Object.keys(f).length) return { no: 'No hay cambios para «' + prev.title + '»' };
  const aplicarCambios = async () => {
    const { data, error } = await sb.from('events').update(f).eq('id', id).select('id');
    if (error || !data?.length) throw new Error(error?.message || 'no tienes permiso para esto');
    avisar('cal');
  };
  const cambios = Object.entries(f).map(([k, v]) => `${CAMPOS_EV[k] || k}: ${v ?? '—'}`).join(' · ');
  if (global) return { tarjeta: { titulo: '📅 Editar evento GLOBAL «' + prev.title + '»', lineas: [cambios], ok: 'Aplicar cambios', run: async () => { await aplicarCambios(); return 'Evento global actualizado ✔'; } } };
  await aplicarCambios();
  const ant = Object.fromEntries(Object.keys(f).map(k => [k, prev[k] ?? null]));
  return { ok: `Evento «${prev.title}» actualizado (${cambios})`, undo: async () => { await sb.from('events').update(ant).eq('id', id); avisar('cal'); } };
}

async function opEventoBorrar(a) {
  const id = tx(a.id, 64);
  if (!/^[\w-]+$/.test(id)) return { no: 'Falta el id del evento' };
  const { data: prev, error } = await sb.from('events').select('*').eq('id', id).maybeSingle();
  if (error || !prev) return { no: 'No encuentro ese evento' };
  if (!prev.owner && !puedeGlobal()) return { no: 'No tienes permiso para borrar eventos globales' };
  return { tarjeta: { titulo: '🗑 Eliminar evento' + (prev.owner ? '' : ' GLOBAL'), lineas: [prev.title, fmtF(prev.date) + (prev.hora ? ' · ' + String(prev.hora).slice(0, 5) : '')], ok: 'Eliminar',
    run: async () => { const { data, error } = await sb.from('events').delete().eq('id', id).select('id');
      if (error || !data?.length) throw new Error(error?.message || 'no tienes permiso para esto');
      avisar('cal'); return 'Evento eliminado ✔'; } } };
}

async function opMensaje(a) {
  const texto = tx(a.texto, 2000);
  const ids = (Array.isArray(a.adjuntos) ? a.adjuntos : []).map(String).slice(0, ADJ_N);
  const fich = ids.map(id => ADJ_REG.get(id)).filter(Boolean), perdidos = ids.length - fich.length;
  if (!texto && !fich.length) return { no: perdidos ? 'Esos archivos ya no están disponibles (se pierden al recargar la página): vuelve a adjuntarlos' : 'Mensaje vacío' };
  let dest;
  if (a.sala) {
    const { data, error } = await sb.from('rooms').select('id,name');
    if (error) return { no: 'No se pueden leer los chats: ' + error.message };
    const r = buscar(data || [], a.sala, x => x.name);
    if (r.no) return { no: 'Chat «' + tx(a.sala, 40) + '»: ' + r.no };
    dest = { sala: r.v.id, nombre: r.v.name, grupo: true };
  } else {
    const { data, error } = await sb.from('profiles').select('id,username,active');
    if (error) return { no: 'No se pueden leer los empleados: ' + error.message };
    const r = buscar((data || []).filter(u => u.active), a.para, x => x.username);
    if (r.no) return { no: 'Destinatario «' + tx(a.para, 40) + '»: ' + r.no };
    if (r.v.id == me.id) return { no: 'No puedes enviarte un mensaje a ti mismo' };
    dest = { id: r.v.id, nombre: r.v.username };
  }
  return { tarjeta: { titulo: '✉️ Mensaje para ' + (dest.grupo ? 'el chat «' + dest.nombre + '»' : dest.nombre), lineas: ['Se enviará con tu nombre. Puedes editarlo antes de enviarlo.', fich.length ? '📎 Se enviará' + (fich.length == 1 ? ' 1 archivo: ' : 'n ' + fich.length + ' archivos: ') + fich.map(x => x.file.name).join(', ') : null, perdidos ? '⚠ ' + perdidos + ' archivo(s) ya no están disponibles y no se enviarán (adjúntalos de nuevo).' : null], editable: texto, ok: 'Enviar mensaje',
    run: async txt => {
      txt = tx(txt, 2000); if (!txt && !fich.length) throw new Error('El mensaje está vacío');
      let sala = dest.sala;
      if (!sala) {
        const { data, error } = await sb.rpc('chat_directo', { otro: dest.id });
        if (error || !data) throw new Error((error?.message || 'respuesta vacía') + ' (¿has ejecutado chat-directo.sql en Supabase?)');
        sala = data;
      }
      const adj = [];
      try { for (const f of fich) adj.push(await adjSubir(f.file, sala)); }
      catch (x) { if (adj.length) sb.storage.from('chat-files').remove(adj.map(y => y.p)); throw x; }
      const fila = { room_id: sala, content: txt }; if (adj.length) fila.adjuntos = adj;
      const { error } = await sb.from('messages').insert(fila);
      if (error) { if (adj.length) sb.storage.from('chat-files').remove(adj.map(y => y.p)); throw new Error(error.message + (adj.length ? ' (¿has ejecutado sql/chat-adjuntos.sql en Supabase?)' : '')); }
      return 'Mensaje enviado a ' + (dest.grupo ? 'el chat «' + dest.nombre + '»' : dest.nombre) + ' ✔';
    } } };
}

async function opNota(a) {
  const titulo = tx(a.titulo, 120) || 'Nota de Claudio', texto = tx(a.texto, 8000);
  if (!texto) return { no: 'Nota vacía' };
  const { data, error } = await sb.from('notes').insert({ title: titulo, content: esc(texto).replace(/\n/g, '<br>') }).select('id').single();
  if (error) return { no: 'Nota: ' + error.message };
  avisar('notes');
  return { ok: `Nota «${titulo}» creada`, undo: async () => { await sb.from('notes').delete().eq('id', data.id); avisar('notes'); } };
}

async function opJuego(a) {
  const k = a.lista == 'buy' ? 'buy' : 'play', nombre = tx(a.nombre, 120);
  if (!nombre) return { no: 'Falta el nombre del juego' };
  const url = safeUrl(tx(a.url, 300)) || null;
  let precio = null;
  if (k == 'buy' && a.precio != null && a.precio !== '') { precio = parseFloat(String(a.precio).replace(',', '.')); if (isNaN(precio) || precio < 0) precio = null; }
  const { data, error } = await sb.from('games').insert({ kind: k, name: nombre, url, appid: appIdOf(url), price: precio, note: tx(a.nota, 200) || null }).select('id').single();
  if (error) return { no: 'Juego «' + nombre + '»: ' + error.message };
  avisar(k);
  return { ok: `«${nombre}» añadido a ${k == 'buy' ? 'pendientes de comprar' : 'pendientes de jugar'}`, undo: async () => { await sb.from('games').delete().eq('id', data.id); avisar(k); } };
}

async function opResena(a) {
  const juego = tx(a.juego, 120);
  if (!juego) return { no: 'Falta el nombre del juego' };
  const { data, error } = await sb.from('reviews').insert({ game: juego, body: tx(a.descripcion, 1000) || null, url: safeUrl(tx(a.url, 300)) || null }).select('id').single();
  if (error) return { no: 'Reseña pendiente «' + juego + '»: ' + error.message };
  avisar('pend');
  return { ok: `«${juego}» añadido a reseñas pendientes`, undo: async () => { await sb.from('reviews').delete().eq('id', data.id); avisar('pend'); } };
}

function opIr(a) {
  if (a.pagina == 'tierlist' && /^[\w-]{8,64}$/.test(String(a.id ?? ''))) return { enlace: { nombre: 'Tierlist', href: 'tierlist.html?id=' + a.id } };
  const p = PAGINAS[a.pagina];
  if (!p) return { no: 'Página desconocida: ' + tx(a.pagina, 30) };
  if ((p[2] == 'g' && !puedeGlobal()) || (p[2] == 'a' && !esAdmin())) return { no: 'No tienes acceso a «' + p[0] + '»' };
  return { enlace: { nombre: p[0], href: p[1] } };
}

function opTema(a) {
  const v = a.valor == 'dark' ? 'dark' : a.valor == 'light' ? 'light' : null;
  if (!v || typeof theme !== 'function') return { no: 'Tema no válido' };
  const ant = document.documentElement.dataset.theme || 'light';
  theme(v);
  return { ok: 'Tema ' + (v == 'dark' ? 'oscuro' : 'claro') + ' activado', undo: async () => theme(ant) };
}

async function ejecutarOp(a) {
  if (!a || typeof a !== 'object') return {};
  switch (a.op) {
    case 'evento': return opEvento(a);
    case 'evento_editar': return opEventoEditar(a);
    case 'evento_borrar': return opEventoBorrar(a);
    case 'mensaje': return opMensaje(a);
    case 'nota': return opNota(a);
    case 'juego_lista': return opJuego(a);
    case 'resena_pendiente': return opResena(a);
    case 'ir': return opIr(a);
    case 'tema': return opTema(a);
  }
  return { no: 'Acción no permitida' };
}

// Ejecuta las acciones generales: las reversibles se hacen ya (con «Deshacer»); el resto, tras confirmar
async function globales(el, acc) {
  if (!acc.length) return;
  const okL = [], noL = [], undos = [], tars = [], enl = [];
  for (const a of acc.slice(0, 10)) {
    let r; try { r = await ejecutarOp(a); } catch (x) { r = { no: x.message }; }
    if (r.ok) okL.push(r.ok);
    if (r.undo) undos.push(r.undo);
    if (r.no) noL.push(r.no);
    if (r.tarjeta) tars.push(r.tarjeta);
    if (r.enlace) enl.push(r.enlace);
  }
  const html = (okL.length ? `<b>✔ Hecho</b><ul>${okL.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` + (undos.length ? '<button type="button" class="g ia-und">Deshacer</button>' : '') : '')
    + (noL.length ? `<b>⚠ No se pudo</b><ul>${noL.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
  if (html) {
    const box = document.createElement('div'); box.className = 'ia-ap'; box.innerHTML = html; el.append(box);
    const u = box.querySelector('.ia-und');
    if (u) u.onclick = async () => {
      u.disabled = true; for (const f of [...undos].reverse()) { try { await f(); } catch { /* ya no existe */ } }
      u.replaceWith(Object.assign(document.createElement('small'), { textContent: 'Deshecho ↩' }));
    };
  }
  tars.forEach(t => tarjeta(el, t));
  enl.forEach(e => botonIr(el, e.nombre, e.href));
}

// ---------- Imágenes generadas por Claudio ----------
// Claudio escribe [[img:archivo]] en su respuesta; el archivo está en el bucket privado «claudio-imagenes», carpeta = id del empleado.
const RE_IMG = /\[\[img:([A-Za-z0-9_-]{6,40}\.(?:png|jpe?g|webp|svg))\]\]/g;
const GEN_URL = new Map();                                   // enlaces firmados (válidos 1 h, se reutilizan 50 min)
const urlGenCache = f => { const c = GEN_URL.get(f); return c && c.t > Date.now() ? c.u : null; };
async function urlGen(f, descarga) {
  const k = f + (descarga ? '|d' : ''), c = GEN_URL.get(k);
  if (c && c.t > Date.now()) return c.u;
  if (typeof me === 'undefined' || !me) return null;
  const { data, error } = await sb.storage.from('claudio-imagenes').createSignedUrl(`${me.id}/${f}`, 3600, descarga ? { download: descarga } : undefined);
  if (error || !data) return null;
  GEN_URL.set(k, { u: data.signedUrl, t: Date.now() + 3000e3 }); return data.signedUrl;
}
const galeriaHTML = fs => !fs.length ? '' : '<div class="ia-gal">' + fs.map(f => { const u = urlGenCache(f);
  return `<button type="button" class="ia-gi" data-f="${esc(f)}" title="Ampliar">${u ? `<img src="${esc(u)}" alt="Imagen generada por Claudio">` : '<span class="ia-gph">Cargando imagen…</span>'}</button>`; }).join('') + '</div>';
function resolverGal(d) {
  d.querySelectorAll('.ia-gi').forEach(async b => {
    if (b.querySelector('img')) return;
    const u = await urlGen(b.dataset.f);
    if (!b.isConnected) return;
    if (!u) { b.innerHTML = '<span class="ia-gph">No se pudo cargar la imagen</span>'; return; }
    const im = new Image(); im.alt = 'Imagen generada por Claudio';
    im.onload = () => {
      if (!b.isConnected) return;
      const c = b.closest('.ia-msgs'), abajo = c && c.scrollHeight - c.scrollTop - c.clientHeight < 500;
      b.replaceChildren(im); if (abajo) c.scrollTop = 1e9;
    };
    im.onerror = () => { if (b.isConnected) b.innerHTML = '<span class="ia-gph">No se pudo cargar la imagen</span>'; };
    im.src = u;
  });
}
async function verImagen(f) {
  const u = await urlGen(f);
  if (!u) return alert('No se pudo abrir la imagen.');
  const dlg = document.getElementById('dlg'); if (!dlg || dlg.open) return;
  dlg.classList.add('gen-dlg'); dlg.addEventListener('close', () => dlg.classList.remove('gen-dlg'), { once: true });
  modal(`<img class="gen-big" src="${esc(u)}" alt="Imagen generada por Claudio"><div class="gen-bar"><b>${esc(f)}</b><button type="button" class="g" id="genDl">Descargar</button></div>`);
  document.getElementById('genDl').onclick = async () => {
    const d = await urlGen(f, f);
    if (!d) return alert('No se pudo descargar la imagen.');
    const a = document.createElement('a'); a.href = d; a.rel = 'noopener'; document.body.append(a); a.click(); a.remove();
  };
}

// ---------- Una instancia de Claudio dentro de un contenedor ----------
function montar(root) {
  root.classList.add('ia-root');
  root.innerHTML = `<div class="ia-bar"><select class="ia-sel" title="Conversación"></select>
      <button type="button" class="g ia-new" title="Nueva conversación">＋</button><button type="button" class="g ia-del" title="Borrar conversación">🗑</button></div>
    <div class="ia-msgs"></div><div class="ia-sug"></div><div class="ia-imgs"></div>
    <form class="ia-form"><button type="button" class="g ia-att" title="Adjuntar archivos o imágenes">📎</button>
      <textarea class="ia-in" rows="1" placeholder="Escríbele a Claudio…"></textarea><button class="ia-send">Enviar</button>
      <input type="file" class="ia-file" multiple hidden></form>`;
  const q = s => root.querySelector(s);
  const sel = q('.ia-sel'), msgs = q('.ia-msgs'), sug = q('.ia-sug'), imgsBox = q('.ia-imgs'), inp = q('.ia-in'), sendBtn = q('.ia-send'), file = q('.ia-file');
  const st = { conv: null, busy: false, adj: [], ctrl: null, desde: 0 };   // ctrl: permite detener la respuesta en curso
  const P = () => window.ClaudioPagina;

  const setMsg = (d, role, text, n, estado) => {
    if (role == 'user') { d._raw = text; d.innerHTML = esc(text) + (n ? `<small> 📎 ${n} imagen${n == 1 ? '' : 'es'}</small>` : ''); return; }
    const p = separar(text), gen = [];
    const limpio = p.texto.replace(RE_IMG, (_, f) => { if (!gen.includes(f)) gen.push(f); return ''; })
      .replace(/\[\[img:[^\]]*$/, '').replace(/\n{3,}/g, '\n\n').trim();   // también oculta un marcador a medio escribir
    d._raw = limpio;
    const est = estado || (p.pendiente ? 'Preparando los cambios…' : '');
    d.innerHTML = md(limpio) + galeriaHTML(gen) + (est ? `<small class="ia-w ia-trab" role="status">${esc(est)}</small>` : '')
      + (limpio && limpio != '…' ? '<button type="button" class="g ia-cp">Copiar</button>' : '');
    if (gen.length) resolverGal(d);
  };
  const add = (role, text, n) => {
    const d = document.createElement('div'); d.className = 'ia-m ' + (role == 'user' ? 'u' : 'a');
    setMsg(d, role, text, n); msgs.append(d); msgs.scrollTop = 1e9; return d;
  };
  const bienvenida = () => P()?.aplicar
    ? 'Holaaa, soy Claudio 💖 Estoy viendo tu reseña. Puedo corregirla, escribir apartados, añadir o quitar secciones, subirte las puntuaciones… ¡y darte consejos para que sea la mejor! También puedo apuntarte eventos, mandar mensajes por ti o contarte cómo va el ranking. Pídeme lo que quieras.'
    : 'Holaaa, soy Claudio 💖 Estoy aquí para ayudarte a ser el mejor reseñador. Puedo ayudarte con tus reseñas, buscar juegos en Steam, analizar capturas (📎 o pegando una imagen), apuntar eventos en tu calendario o en el global, mandar mensajes a tus compis por ti, contarte cómo va el ranking, guardar notas o juegos pendientes, generar imágenes… ¡pídeme lo que quieras!';
  const dibujar = list => {
    msgs.innerHTML = '';
    if (!list.length) msgs.innerHTML = '<p class="mut">' + esc(bienvenida()) + '</p>';
    list.forEach(m => add(m.role, m.content, m.imagenes));
    msgs.scrollTop = 1e9;
  };
  const sugerencias = () => {
    const l = P()?.sugerencias || [];
    sug.innerHTML = l.map((t, i) => `<button type="button" class="g" data-s="${i}">${esc(t)}</button>`).join('');
  };
  const verImgs = () => { imgsBox.innerHTML = st.adj.map((a, i) => a.img
    ? `<img src="${a.img}" data-i="${i}" title="Quitar ${esc(a.file.name)}" alt="${esc(a.file.name)}">`
    : `<span class="ia-fchip" data-i="${i}" title="Quitar">📄 ${esc(a.file.name)} <small>${adjTam(a.file.size)}</small> ✕</span>`).join(''); };
  const addImgs = async files => {
    for (const f of files) {
      if (st.adj.length >= ADJ_N) { alert('Máximo ' + ADJ_N + ' archivos por mensaje.'); break; }
      if (!f.size) { alert('«' + f.name + '» está vacío.'); continue; }
      if (f.size > ADJ_MAX) { alert('«' + f.name + '» pesa más de 10 MB.'); continue; }
      if (ADJ_BLOQ.test(f.name)) { alert('«' + f.name + '»: este tipo de archivo no se puede enviar.'); continue; }
      const esImg = /^image\/(jpeg|png|webp|gif)$/.test(f.type);
      try { st.adj.push({ id: Math.random().toString(36).slice(2, 6), file: f, img: esImg ? await redu(f) : null }); } catch (x) { alert(x.message); }
    }
    verImgs();
  };

  // Refresca el desplegable de conversaciones (sin tocar los mensajes en pantalla)
  const lista = async () => {
    const { data, error } = await sb.from('ai_conversations').select('id,title').order('updated_at', { ascending: false }).limit(50);
    if (error) { msgs.innerHTML = `<p class="mut">No se pueden cargar las conversaciones: ${esc(error.message)} ¿Has ejecutado ia.sql en Supabase?</p>`; return false; }
    const l = data || [];
    if (!st.conv) { try { st.conv = localStorage.claudio_conv || null; } catch { /* sin almacenamiento */ } }
    if (st.conv && !l.some(c => c.id == st.conv)) st.conv = null;
    if (!st.conv && l.length) st.conv = l[0].id;
    sel.innerHTML = '<option value="">Nueva conversación</option>' + l.map(c => `<option value="${c.id}">${esc(c.title)}</option>`).join('');
    sel.value = st.conv || '';
    return true;
  };
  const elegir = async id => {
    st.conv = id || null;
    try { st.conv ? localStorage.claudio_conv = st.conv : localStorage.removeItem('claudio_conv'); } catch { /* sin almacenamiento */ }
    if (!st.conv) return dibujar([]);
    const { data, error } = await sb.from('ai_messages').select('role,content,imagenes').eq('conversation_id', st.conv).order('created_at').limit(200);
    if (error) { msgs.innerHTML = `<p class="mut">No se pueden cargar los mensajes: ${esc(error.message)}</p>`; return; }
    dibujar(data || []);
  };

  // Lo que Claudio sabe de la página donde estás
  const contexto = () => {
    let datos = null; try { datos = P()?.contexto?.() ?? null; } catch { /* la página no pudo describirse */ }
    return { pagina: document.title.replace(/^MasturCorp · /, ''), url: location.pathname.split('/').pop() || 'index.html', acciones: !!(P()?.aplicar && datos), datos };
  };

  // Aplica en la página los cambios del formulario que Claudio ha pedido y deja un botón para deshacerlos
  const aplicar = (el, acc) => {
    if (!acc.length) return;
    const pg = P();
    if (!pg?.aplicar) {
      const w = document.createElement('div'); w.className = 'ia-ap';
      w.innerHTML = '<b>⚠ No se pudo</b><ul><li>Desde esta página no puedo editar formularios. Abre el creador de reseñas.</li></ul>'; el.append(w); return;
    }
    const snap = pg.snapshot();
    let r; try { r = pg.aplicar(acc); } catch (e) { r = { ok: [], no: ['Error al aplicar: ' + e.message] }; }
    if (!r.ok.length && !r.no.length) return;
    const box = document.createElement('div'); box.className = 'ia-ap';
    box.innerHTML = (r.ok.length ? `<b>✔ Cambios aplicados en la página</b><ul>${r.ok.map(x => `<li>${esc(x)}</li>`).join('')}</ul><button type="button" class="g ia-und">Deshacer</button>` : '')
      + (r.no.length ? `<b>⚠ No se pudo</b><ul>${r.no.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
    el.append(box);
    const u = box.querySelector('.ia-und');
    if (u) u.onclick = () => { pg.restaurar(snap); u.replaceWith(Object.assign(document.createElement('small'), { textContent: 'Cambios deshechos ↩' })); };
  };

  // Botón principal: Enviar → Detener (mientras piensa) → Aplicando… (mientras hace los cambios)
  const boton = fase => {
    sendBtn.textContent = fase == 'pensando' ? '⏹ Detener' : fase == 'aplicando' ? 'Aplicando…' : 'Enviar';
    sendBtn.disabled = fase == 'aplicando';
    sendBtn.classList.toggle('ia-stop', fase == 'pensando');
  };

  const enviar = async (forzado) => {
    const txt = (forzado ?? inp.value).trim();
    if ((!txt && !st.adj.length) || st.busy) return;
    st.busy = true; st.desde = Date.now();
    st.ctrl = new AbortController(); const { signal } = st.ctrl; boton('pensando');
    const adj = st.adj.splice(0); verImgs(); inp.value = ''; inp.style.height = 'auto';
    adj.forEach(a => ADJ_REG.set(a.id, { file: a.file }));
    const notas = adj.map(a => `[Archivo adjunto id=${a.id}: ${a.file.name} (${adjTam(a.file.size)})]`).join('\n');
    const msgTxt = [txt, notas].filter(Boolean).join('\n');
    let el = null, elU = null, full = '', cambios = false;   // cambios: el servidor ya ha modificado algo
    try {
      if (!st.conv) {
        const { data, error } = await sb.from('ai_conversations').insert({ title: (txt || 'Archivo').slice(0, 50) }).select('id').single();
        if (error) throw new Error('No se pudo crear la conversación: ' + error.message);
        st.conv = data.id; try { localStorage.claudio_conv = st.conv; } catch { /* sin almacenamiento */ }
        await lista();
      }
      if (msgs.querySelector(':scope>p')) msgs.innerHTML = '';
      elU = add('user', msgTxt, 0);
      el = add('assistant', '…');
      // Lo que Claudio puede leer: imágenes (visión), PDF y archivos de texto. Del resto solo conoce el nombre.
      const textos = [], pdfs = [];
      for (const a of adj) {
        if (a.img) continue;
        if (textos.length < 3 && (ADJ_TXT.test(a.file.name) || /^text\//.test(a.file.type))) textos.push({ id: a.id, nombre: a.file.name, texto: (await a.file.text()).slice(0, 30000) });
        else if (pdfs.length < 2 && a.file.type == 'application/pdf' && a.file.size <= 5 * 1024 * 1024) pdfs.push({ id: a.id, nombre: a.file.name, data: await adjLeer(a.file) });
      }
      const { data: { session } } = await sb.auth.getSession();
      signal.throwIfAborted();
      const r = await fetch(URL_ + '/functions/v1/claude', {
        method: 'POST', signal, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token, apikey: KEY },
        body: JSON.stringify({ conversation_id: st.conv, message: msgTxt, images: adj.filter(a => a.img).map(a => ({ media_type: 'image/jpeg', data: a.img.split(',')[1] })), textos, pdfs, contexto: contexto() }),
      });
      if (!r.ok || !r.body) { const j = await r.json().catch(() => null); throw new Error(j?.error || 'Error HTTP ' + r.status + (r.status == 404 ? ' (la función «claude» no existe en Supabase)' : '')); }
      const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
      for (;;) {
        const { done, value } = await rd.read(); if (done) break;
        buf += dec.decode(value, { stream: true }); let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!l) continue;
          let ev; try { ev = JSON.parse(l); } catch { continue; }
          if (ev.t == 'd') {
            full += ev.v; const abajo = msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 80;
            setMsg(el, 'assistant', full, 0, RE_ACC.test(full) ? 'Aplicando cambios…' : ''); if (abajo) msgs.scrollTop = 1e9;   // solo sigue el texto si estás al final
          } else if (ev.t == 's') { if (ev.cambia) cambios = true; setMsg(el, 'assistant', full || '…', 0, ev.v); }   // estado de las herramientas
          else if (ev.t == 'error') throw new Error(ev.v);
          else if (ev.t == 'tierlist') dispatchEvent(new CustomEvent('claudio:tierlist', { detail: ev.v }));
        }
      }
      signal.throwIfAborted();                 // si se detuvo, no se aplica nada
      st.ctrl = null; boton('aplicando');      // a partir de aquí ya no se puede detener (queda «Deshacer»)
      if (!full) setMsg(el, 'assistant', '(sin respuesta)');
      else {
        setMsg(el, 'assistant', full);
        const acc = separar(full).acc;
        const trab = Object.assign(document.createElement('small'), { className: 'ia-w ia-trab', textContent: 'Aplicando cambios…' });
        trab.setAttribute('role', 'status');
        if (acc.length) { el.append(trab); msgs.scrollTop = 1e9; await new Promise(ok => setTimeout(ok, 50)); }   // deja que se pinte
        try {
          aplicar(el, acc.filter(a => !OPS_GLOBALES.has(a?.op)));     // formulario de la página
          await globales(el, acc.filter(a => OPS_GLOBALES.has(a?.op)));   // eventos, mensajes, notas...
        } finally { trab.remove(); }
        msgs.scrollTop = 1e9;
      }
    } catch (x) {
      if (signal.aborted) {
        if (cambios && el) {
          const prev = separar(full).texto;
          setMsg(el, 'assistant', (prev ? prev + '\n\n' : '') + '⏹ Detenido. Ojo: ya había empezado a cambiar cosas, revísalas.');
        } else {
          // Se retira el intento y se devuelve el mensaje a la caja para corregirlo
          elU?.remove(); el?.remove();
          if (!inp.value) inp.value = txt;
          st.adj.unshift(...adj); verImgs(); inp.oninput();
        }
      } else {
        const msg = '⚠️ ' + x.message;
        if (el) { const prev = el._raw && el._raw != '…' ? el._raw + '\n\n' : ''; setMsg(el, 'assistant', prev + msg); } else alert(x.message);
      }
    }
    st.ctrl = null; st.busy = false; boton(); inp.focus();
  };

  // ----- Eventos -----
  sel.onchange = () => elegir(sel.value);
  q('.ia-new').onclick = () => { st.conv = null; sel.value = ''; try { localStorage.removeItem('claudio_conv'); } catch { /* */ } dibujar([]); inp.focus(); };
  q('.ia-del').onclick = async () => {
    if (!st.conv || !confirm('¿Borrar esta conversación con Claudio?')) return;
    const { error } = await sb.from('ai_conversations').delete().eq('id', st.conv);
    if (error) return alert('No se pudo borrar: ' + error.message);
    st.conv = null; await lista(); elegir(st.conv);
  };
  q('.ia-att').onclick = () => file.click();
  file.onchange = async e => { await addImgs([...e.target.files]); e.target.value = ''; };
  inp.onpaste = e => { const f = [...e.clipboardData.files]; if (f.length) { e.preventDefault(); addImgs(f); } };
  inp.onkeydown = e => { if (e.key == 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); } };
  inp.oninput = () => { inp.style.height = 'auto'; inp.style.height = Math.min(inp.scrollHeight, 130) + 'px'; };
  q('.ia-form').onsubmit = e => {
    e.preventDefault();
    if (!st.ctrl) enviar();
    else if (Date.now() - st.desde > 500) st.ctrl.abort();   // evita que un doble clic en «Enviar» lo detenga
  };
  root.addEventListener('keydown', e => { if (e.key == 'Escape' && st.ctrl) { e.preventDefault(); st.ctrl.abort(); } });
  imgsBox.onclick = e => { const i = e.target.closest('[data-i]'); if (i) { st.adj.splice(+i.dataset.i, 1); verImgs(); } };
  sug.onclick = e => { const b = e.target.closest('[data-s]'); if (b) enviar(P().sugerencias[+b.dataset.s]); };
  msgs.onclick = async e => {
    const g = e.target.closest('.ia-gi'); if (g) return verImagen(g.dataset.f);
    const b = e.target.closest('.ia-cp'); if (!b) return;
    try { await navigator.clipboard.writeText(b.closest('.ia-m')._raw || ''); b.textContent = 'Copiado ✔'; } catch { b.textContent = 'No se pudo copiar'; }
    setTimeout(() => b.textContent = 'Copiar', 1500);
  };

  return { abrir: async () => { sugerencias(); if (await lista()) await elegir(st.conv); } };
}

// ---------- Widget «Claudio» para el panel de widgets (widgets.js lo pinta con B.claudio) ----------
if (typeof B !== 'undefined') B.claudio = box => { montar(box).abrir(); };

// ---------- Dentro del chat del panel (index.html); lo usa chat.js ----------
let instChat = null;
window.iaOpen = async () => {
  const cb = document.getElementById('chatBox'); if (!cb) return;
  let m = document.getElementById('iaMain');
  if (!m) { m = document.createElement('main'); m.id = 'iaMain'; cb.append(m); instChat = montar(m); }
  modo = true; cb.classList.add('ia');
  cb.querySelectorAll(':scope>main:not(#iaMain)').forEach(x => x.hidden = true); m.hidden = false;
  document.querySelectorAll('#rooms a').forEach(a => a.classList.toggle('on', a.id == 'iaLink'));
  await instChat.abrir();
};
window.iaClose = () => {
  if (!modo) return; modo = false;
  const cb = document.getElementById('chatBox'), m = document.getElementById('iaMain');
  cb.classList.remove('ia'); if (m) m.hidden = true;
  cb.querySelectorAll(':scope>main:not(#iaMain)').forEach(x => x.hidden = false);
};
Object.defineProperty(window, 'modoIA', { get: () => modo, configurable: true });

// ---------- Ventana flotante en todas las páginas (menos en el panel, que ya tiene el chat) ----------
function flotante() {
  if (document.getElementById('chatBox') || document.getElementById('claudioFab')) return;
  const fab = document.createElement('button'); fab.id = 'claudioFab'; fab.type = 'button'; fab.textContent = '🤖 Claudio';
  const pn = document.createElement('div'); pn.id = 'claudioPanel'; pn.hidden = true;
  pn.innerHTML = '<div class="ia-top"><b>🤖 Claudio</b><button type="button" class="g" title="Cerrar">✕</button></div><div class="ia-body"></div>';
  document.body.append(pn, fab);
  let inst = null;
  const poner = abierto => {
    pn.hidden = !abierto; fab.classList.toggle('on', abierto);
    try { abierto ? localStorage.claudio_abierto = '1' : localStorage.removeItem('claudio_abierto'); } catch { /* sin almacenamiento */ }
    if (abierto) { if (!inst) inst = montar(pn.querySelector('.ia-body')); inst.abrir(); }
  };
  fab.onclick = () => poner(pn.hidden);
  pn.querySelector('.ia-top button').onclick = () => poner(false);
  try { if (localStorage.claudio_abierto) poner(true); } catch { /* sin almacenamiento */ }
}
let intentos = 0;
const espera = setInterval(() => {   // espera a que la página haya identificado al empleado (la variable global «me»)
  if (++intentos > 100) return clearInterval(espera);
  if (typeof me !== 'undefined' && me) { clearInterval(espera); flotante(); }
}, 300);
})();