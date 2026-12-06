// ---------- Creador de reseñas: definición de apartados y generador del texto para Steam ----------
const LIMITE=8000;                                   // máximo de caracteres de una reseña de Steam
const SEP='━'.repeat(38),TOP='╔'+'═'.repeat(55)+'╗',BOT='╚'+'═'.repeat(55)+'╝';
// Sangría para centrar «MasturCorp SL» dentro del recuadro en Steam (fuente proporcional: ~4 px por espacio).
// Medido en tu captura: el recuadro mide 532 px y el texto 91 px, así que hacen falta ~220 px = 56 espacios.
const FIRMA_ESP=56;
const CIERRE0='GRACIAS POR LEER — AHORA VUELVE A TRABAJAR, PAJILLERO.';
const PUNT_LISTA=['Jugabilidad','Diseño','Escenografía','Historia','Pajabilidad','Banda sonora','Gráficos','Duración','Rejugabilidad','Optimización','Originalidad','Humor','Relación calidad-precio'];
const PUNT_DEF=PUNT_LISTA.slice(0,5);                // filas que trae por defecto el apartado PUNTUACIONES
const MERECE_RAPIDO=['Mucho','Bastante','Solo en oferta','Poco','Nada'];
// Orden de la lista = orden en que se colocan los apartados nuevos. tipo: txt | pers | punt | mer | fra | lib
const SEC=[
  {k:'que',t:'¿DE QUÉ VA ESTO?',tipo:'txt',ph:'De qué trata el juego, sus modos y mecánicas…'},
  {k:'pers',t:'PERSONAJES',tipo:'pers'},
  {k:'jug',t:'JUGABILIDAD',tipo:'txt',ph:'Cómo se juega, controles, dificultad…'},
  {k:'esc',t:'ESCENOGRAFÍA',tipo:'txt',ph:'Escenarios, escenas, ambientación…'},
  {k:'gra',t:'GRÁFICOS Y ANIMACIONES',tipo:'txt'},
  {k:'son',t:'BANDA SONORA Y SONIDO',tipo:'txt'},
  {k:'his',t:'HISTORIA',tipo:'txt',ph:'Argumento, giros, profundidad…'},
  {k:'fet',t:'FETICHES',tipo:'txt',ph:'Qué fetiches o temáticas aparecen'},
  {k:'acc',t:'ACCESIBILIDAD Y PERSONALIZACIÓN',tipo:'txt'},
  {k:'dur',t:'DURACIÓN Y REJUGABILIDAD',tipo:'txt'},
  {k:'ren',t:'RENDIMIENTO Y OPTIMIZACIÓN',tipo:'txt'},
  {k:'pre',t:'RELACIÓN CALIDAD-PRECIO',tipo:'txt'},
  {k:'pos',t:'LO MEJOR',tipo:'txt'},
  {k:'neg',t:'LO PEOR',tipo:'txt'},
  {k:'con',t:'CONCLUSIÓN',tipo:'txt'},
  {k:'rec',t:'RECOMENDACIONES DEL EXPERTO',tipo:'txt',ph:'Para quién es, a quién no se lo recomendarías…'},
  {k:'punt',t:'PUNTUACIONES',tipo:'punt'},
  {k:'mer',t:'¿MERECE LA PENA?',tipo:'mer'},
  {k:'fra',t:'FRASE DEL FILÓSOFO',tipo:'fra'},
  {k:'lib',t:'APARTADO PERSONALIZADO',tipo:'lib',multi:true}];
const defSec=k=>SEC.find(s=>s.k==k);
const PLANTILLA=['que','pers','esc','his','punt','mer','fra'];   // «plantilla habitual»

const numStr=x=>String(Number(x));                  // 6.50 -> «6.5»
// Media de todas las puntuaciones con valor (null si no hay apartado o no hay valores)
function notaFinal(S){
  const p=S.secs.find(s=>s.k=='punt');if(!p)return null;
  const v=p.rows.map(r=>parseFloat(r.v)).filter(x=>!isNaN(x));
  return v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length*10)/10:null}
const hoyES=()=>new Date().toLocaleDateString('es-ES',{day:'2-digit',month:'2-digit',year:'numeric'});
const fechaES=v=>v?v.split('-').reverse().join('/'):hoyES();
const sinComillas=s=>String(s).replace(/^["“”«»'\s]+|["“”«»'\s]+$/g,'');

// Texto final con la estructura de las reseñas de MasturCorp SL
function textoResena(S,autoNum){
  const t=S.titulo.trim(),n=S.num.trim()||autoNum||'?',nf=notaFinal(S),L=[];
  L.push(TOP,`    RESEÑA Nº ${n} — ${t}`,`    ${fechaES(S.fecha)}`,`   «${t}»`,BOT,'');
  if(nf!=null)L.push(`VALORACIÓN FINAL: ${nf}/10`,'');
  L.push(S.intro.trim());
  for(const s of S.secs){const d=defSec(s.k);L.push(SEP);
    if(d.tipo=='fra'){L.push(`“${sinComillas(s.q)}”`,`– ${s.a.trim()}`);continue}
    if(d.tipo=='mer'){L.push(d.t,s.v.trim());continue}
    L.push(d.tipo=='lib'?s.t.trim().toUpperCase():d.t,'');
    if(d.tipo=='pers')s.rows.forEach(r=>L.push(`${r.n.trim()}: ${r.d.trim()}`));
    else if(d.tipo=='punt'){
      const w=Math.max('Categoría'.length,...s.rows.map(r=>r.n.trim().length))+3;
      L.push('Categoría'.padEnd(w)+'Nota');
      s.rows.forEach(r=>L.push(r.n.trim().padEnd(w)+numStr(r.v||0)+'/10'));
      L.push('NOTA FINAL'.padEnd(w)+(nf??0)+'/10','')}
    else L.push(s.v.trim())}
  L.push('','FIRMADO POR:',TOP,' '.repeat(FIRMA_ESP)+'MasturCorp SL',BOT,SEP,S.cierre.trim());
  return L.join('\n')}
