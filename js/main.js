// Arranque de la aplicación
boot();
const ir=(id,url)=>{const b=document.getElementById(id);if(b)b.onclick=()=>location.href=url};   // si un botón no existe, no rompe el resto
ir('dirBtn','directorio.html');
ir('rkBtn','ranking.html');
ir('resBtn','resena.html');
ir('misBtn','mis-resenas.html');
ir('pubBtn','publicadas.html');
ir('anunBtn','anuncios.html');
ir('anunNuevoBtn','crear-anuncio.html');
ir('anunAdmBtn','admin-anuncios.html');
ir('calBtn','vista.html?w=cal');
ir('notasBtn','vista.html?w=notes');
ir('novBtn','vista.html?w=nov');