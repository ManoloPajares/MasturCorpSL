// ---------- Rangos por reseñas publicadas + iconos SVG ----------
// De mayor a menor. c = [color principal, oscuro, claro]
const RANGOS=[
  {k:'dios',   n:'Dios de la paja',   min:40,c:['#f2b705','#8a5a00','#fff1a8']},
  {k:'acero',  n:'Pito de acero',     min:25,c:['#5b7fa6','#22344a','#c3d9ef']},
  {k:'caballo',n:'Dieta del caballo', min:15,c:['#2fa564','#124a2b','#a6ecc3']},
  {k:'experto',n:'Pajero experto',    min:10,c:['#7b5cd6','#2f1f6b','#d3c6ff']},
  {k:'pajero', n:'Pajero',            min:6, c:['#e3b341','#7a5510','#ffe39a']},
  {k:'aficion',n:'Pajero Aficionado', min:3, c:['#aeb9c4','#5b6773','#f1f5f9']},
  {k:'amateur',n:'Pajero Amateur',    min:1, c:['#c27a3a','#64360f','#f0b783']},
  {k:'paj',    n:'Pajerillo',         min:0, c:['#8a8f98','#444851','#c3c8d0']}];
const rangoDe=n=>RANGOS.find(r=>n>=r.min);
const rangoSig=n=>[...RANGOS].reverse().find(r=>r.min>n)||null;

const ESC_='M32 4 L56 12 V32 C56 46 46 56 32 61 C18 56 8 46 8 32 V12 Z';   // escudo exterior
const ESC2='M32 10 L50 16 V32 C50 43 42 51 32 55 C22 51 14 43 14 32 V16 Z'; // escudo interior
const estrella=(cx,cy,R,r)=>Array.from({length:10},(_,i)=>{const a=(-90+36*i)*Math.PI/180,k=i%2?r:R;
  return (cx+k*Math.cos(a)).toFixed(1)+','+(cy+k*Math.sin(a)).toFixed(1)}).join(' ');
const chevrons=(n,col)=>Array.from({length:n},(_,i)=>{const cy=34+((n-1)/2-i)*9;
  return `<path d="M22 ${cy+5} L32 ${cy-5} L42 ${cy+5}" fill="none" stroke="${col}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`}).join('');

function iconoRango(r,px=48){
  const [m,d,l]=r.c;
  let g='';
  if(r.k=='paj')g=`<circle cx="32" cy="33" r="5" fill="${l}"/>`;
  else if(r.k=='amateur')g=chevrons(1,l);
  else if(r.k=='aficion')g=chevrons(2,d);
  else if(r.k=='pajero')g=chevrons(3,d);
  else if(r.k=='experto')g=`<circle cx="32" cy="33" r="18" fill="none" stroke="${l}" stroke-width="1.5" opacity=".6"/><polygon points="${estrella(32,33,14,6)}" fill="${l}" stroke="${d}" stroke-width="1.5" stroke-linejoin="round"/>`;
  else if(r.k=='caballo')g=`<path d="M22 20 V34 a10 10 0 0 0 20 0 V20" fill="none" stroke="${l}" stroke-width="6" stroke-linecap="round"/>`
    +[24,31].map(y=>`<circle cx="22" cy="${y}" r="1.4" fill="${d}"/><circle cx="42" cy="${y}" r="1.4" fill="${d}"/>`).join('');
  else if(r.k=='acero')g=`<path d="M32 14 L47 23 V41 L32 50 L17 41 V23 Z" fill="${d}" stroke="${l}" stroke-width="2.5" stroke-linejoin="round"/><path d="M35 18 L25 34 H31 L29 46 L40 29 H33 Z" fill="${l}"/>`;
  else if(r.k=='dios'){
    const grano=(x,y,a)=>`<ellipse cx="${x}" cy="${y}" rx="1.8" ry="3.4" transform="rotate(${a} ${x} ${y})" fill="${d}"/>`;
    g=`<path d="M18 42 L16 26 L25 33 L32 21 L39 33 L48 26 L46 42 Z" fill="${l}" stroke="${d}" stroke-width="2" stroke-linejoin="round"/>`
     +`<circle cx="32" cy="35" r="3.2" fill="#ff5c9a" stroke="${d}" stroke-width="1"/>`
     +`<path d="M20 52 Q14 46 17 40 M44 52 Q50 46 47 40" fill="none" stroke="${d}" stroke-width="1.8" stroke-linecap="round"/>`
     +grano(17,45,-25)+grano(15.5,40,-10)+grano(47,45,25)+grano(48.5,40,10)
     +`<polygon points="${estrella(32,15,3.5,1.4)}" fill="${l}"/>`}
  return `<svg class="rg rg-${r.k}" width="${px}" height="${px}" viewBox="0 0 64 64" role="img" aria-label="${esc(r.n)}">`
    +`<path d="${ESC_}" fill="${d}"/><path d="${ESC_}" fill="none" stroke="${l}" stroke-width="2" opacity=".85"/>`
    +`<path d="${ESC2}" fill="${m}"/>${g}</svg>`}