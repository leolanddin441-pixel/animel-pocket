// Pantallas de AnimeL Pocket.
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const num=n=>Number(n).toLocaleString('es-AR');
const ESTADOS={watching:['Viendo','Leyendo'],caught_up:['Al día','Al día'],completed:['Completado','Completado'],plan_to_watch:['Pendiente','Pendiente de leer'],on_hold:['En pausa','En pausa'],dropped:['Abandonado','Abandonado'],uncategorized:['Sin categoría','Sin categoría']};
const FORMATOS={TV:'Serie TV',Movie:'Película',OVA:'OVA',Special:'Especial',ONA:'ONA',Manga:'Manga'};
const ORDENES={recientes:'Últimos cambios',titulo:'Título',nota:'Mi nota',anio:'Año'};
const etiqueta=(e,m)=>(ESTADOS[e]||['Sin categoría','Sin categoría'])[m==='manga'?1:0];
const esDe=(o,e)=>o.e===e||e==='plan_to_watch'&&o.tambien;
const TRAZOS={
 biblioteca:'<rect x="4" y="4" width="7" height="16" rx="2"/><rect x="14" y="4" width="6" height="7" rx="2"/><rect x="14" y="14" width="6" height="6" rx="2"/>',
 cola:'<path d="M4 6h16M4 12h8M4 18h8"/><path d="m16 11 5 4-5 4z"/>',
 anotar:'<path d="M12 5v14M5 12h14"/>',
 numeros:'<path d="M5 20v-7M12 20V4M19 20v-10"/>',
 buscar:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
 cerrar:'<path d="M6 6l12 12M18 6 6 18"/>',
 ajustes:'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
 estrella:'<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z"/>'
};
const icono=n=>'<svg class="icono" viewBox="0 0 24 24" aria-hidden="true">'+TRAZOS[n]+'</svg>';

const VISTA={tab:'biblioteca',medio:'anime',estado:'todas',formato:'',genero:'',favoritas:false,orden:'recientes',busqueda:'',stats:'anime'};
const vista={...VISTA,...leer('vista',{}),busqueda:''};
const recordar=()=>guardar('vista',{...vista,busqueda:''});
const altura={};

// ---------------------------------------------------------------- Piezas
function portada(o,clase=''){
 let n=0;for(const ch of o.t)n=(n*31+ch.codePointAt(0))>>>0;
 return '<span class="portada '+clase+' tono-'+n%6+'"><span class="portada-titulo">'+esc(o.t)+'</span>'+(o.por?'<img src="'+esc(urlPortada(o.por))+'" alt="" loading="lazy" decoding="async" data-por="'+esc(o.por)+'">':'')+'</span>';
}
// La primera vez las imágenes pueden pedirse antes de que lleguen: queda el título.
document.addEventListener('error',async e=>{
 const img=e.target;if(img.tagName!=='IMG'||!img.dataset.por)return;
 const f=img.dataset.por;
 try{
  const r=!img.dataset.reintento&&await (await caches.open(PORTADAS)).match(urlPortada(f));
  if(r){img.dataset.reintento='1';const u=URL.createObjectURL(await r.blob());img.onload=()=>URL.revokeObjectURL(u);img.src=u;return;}
 }catch{}
 img.classList.add('falta');
},true);
function reintentarPortadas(){
 for(const img of document.querySelectorAll('img.falta')){const c=img.cloneNode();c.classList.remove('falta');delete c.dataset.reintento;c.src=urlPortada(c.dataset.por);img.replaceWith(c);}
}
const datosObra=o=>[o.y,o.tm,o.c,['OVA','Special','ONA'].includes(o.f)?FORMATOS[o.f]:null].filter(Boolean).join(' · ');
const barra=p=>p==null?'':'<span class="barra"><i style="width:'+Number(p)+'%"></i></span>';
const estadoObra=o=>'<span class="punto e-'+esc(o.e)+'"></span>'+esc(etiqueta(o.e,o.m)+(o.tambien?' + Pendiente':''));
const vacio=(t,p,extra='')=>'<div class="vacio"><h2>'+t+'</h2><p>'+p+'</p>'+extra+'</div>';
const segmento=(clave,opciones)=>'<div class="segmento" role="group">'+opciones.map(([v,t,n])=>'<button type="button" data-poner="'+clave+'" data-valor="'+v+'" aria-pressed="'+(vista[clave]===v)+'">'+t+(n==null?'':' <small>'+num(n)+'</small>')+'</button>').join('')+'</div>';
function hace(ms){
 const m=Math.round((Date.now()-ms)/60000);
 return m<1?'recién':m<60?'hace '+m+' min':m<1440?'hace '+Math.round(m/60)+' h':'hace '+Math.round(m/1440)+(Math.round(m/1440)===1?' día':' días');
}
let avisoTimer=0;
function avisar(t){$('aviso').textContent=t;clearTimeout(avisoTimer);avisoTimer=setTimeout(()=>{$('aviso').textContent='';},3500);}

// ---------------------------------------------------------------- Biblioteca
const titulos=o=>[o.t,...(o.otros||[])];
const obras=()=>nube.biblioteca?.obras||[];
function filtradas(sinEstado=false){
 const q=normalizar(vista.busqueda);
 return obras().filter(o=>o.m===vista.medio&&(sinEstado||vista.estado==='todas'||esDe(o,vista.estado))&&(!vista.formato||o.f===vista.formato)&&(!vista.genero||o.g?.includes(vista.genero))&&(!vista.favoritas||o.fav)&&
  (!q||normalizar([...titulos(o),...(o.g||[])].join(' ')).includes(q)));
}
function ordenar(l){
 const f={titulo:(a,b)=>a.t.localeCompare(b.t,'es'),nota:(a,b)=>(b.n??-1)-(a.n??-1),anio:(a,b)=>(b.y||0)-(a.y||0),recientes:(a,b)=>(b.u||'').localeCompare(a.u||'')}[vista.orden];
 return l.sort(f);
}
function tarjeta(o){
 const pie=o.e==='completed'?(o.n?'<span class="nota">★ '+num(o.n)+'</span>':''):o.p.pct!=null||/\d/.test(o.p.corto)?esc(o.p.corto):'';
 return '<button type="button" class="tarjeta" data-obra="'+esc(o.id)+'">'+portada(o)+'<strong>'+esc(o.t)+'</strong><small><span class="punto e-'+esc(o.e)+'"></span>'+esc(etiqueta(o.e,'anime'))+'</small>'+(pie?'<small>'+pie+'</small>':'')+(o.e==='completed'?'':barra(o.p.pct))+'</button>';
}
function listaBiblioteca(){
 const l=ordenar(filtradas());
 if(l.length)return '<div class="grilla">'+l.map(tarjeta).join('')+'</div>';
 const otro=vista.busqueda&&obras().filter(o=>o.m!==vista.medio&&normalizar(titulos(o).join(' ')).includes(normalizar(vista.busqueda))).length;
 return vacio('Sin resultados',otro?'En '+(vista.medio==='anime'?'Manga':'Anime')+' hay '+otro+'.':'Probá con otro nombre o quitá los filtros.',
  (otro?'<button type="button" class="boton" data-poner="medio" data-valor="'+(vista.medio==='anime'?'manga':'anime')+'">Ver en '+(vista.medio==='anime'?'Manga':'Anime')+'</button>':'')+(vista.busqueda?'<button type="button" class="boton" data-recomendar>Anotar como recomendación</button>':'')+'<button type="button" class="boton" data-limpiar>Quitar filtros</button>');
}
function chips(){
 const base=filtradas(true),n=e=>base.filter(o=>esDe(o,e)).length;
 return [['todas','Todas',base.length],...Object.keys(ESTADOS).map(e=>[e,etiqueta(e,vista.medio),n(e)]).filter(x=>x[2]||x[0]===vista.estado)]
  .map(([v,t,c])=>'<button type="button" class="chip" data-poner="estado" data-valor="'+v+'" aria-pressed="'+(vista.estado===v)+'">'+t+' <small>'+num(c)+'</small></button>').join('');
}
const cuantosFiltros=()=>!!vista.formato+!!vista.genero+vista.favoritas;
function pantallaBiblioteca(){
 const n=m=>obras().filter(o=>o.m===m).length,f=cuantosFiltros();
 return '<div class="fijo"><div class="buscador"><label class="campo-buscar">'+icono('buscar')+'<input type="search" id="buscar" placeholder="Buscar título o género" aria-label="Buscar título o género" autocomplete="off" enterkeyhint="search" value="'+esc(vista.busqueda)+'"></label><button type="button" class="boton-icono'+(f?' activo':'')+'" id="filtros" aria-label="Filtros y orden'+(f?', '+f+' activos':'')+'">'+icono('ajustes')+(f?'<b>'+f+'</b>':'')+'</button></div>'+
  segmento('medio',[['anime','Anime',n('anime')],['manga','Manga',n('manga')]])+'<div class="chips" id="chips">'+chips()+'</div></div><div id="lista">'+listaBiblioteca()+'</div>';
}
function hojaFiltros(){
 const cuenta=k=>{const m=new Map();for(const o of obras())if(o.m===vista.medio)for(const v of k(o))m.set(v,(m.get(v)||0)+1);return [...m].sort((a,b)=>b[1]-a[1]);};
 const grupo=(t,clave,ops)=>'<fieldset><legend>'+t+'</legend><div class="opciones">'+ops.map(([v,l])=>'<button type="button" class="chip" data-poner="'+clave+'" data-valor="'+esc(v)+'" aria-pressed="'+(vista[clave]===v)+'">'+esc(l)+'</button>').join('')+'</div></fieldset>';
 const formatos=cuenta(o=>FORMATOS[o.f]?[o.f]:[]),generos=cuenta(o=>o.g||[]);
 return cabezaHoja('Filtros y orden')+grupo('Ordenar por','orden',Object.entries(ORDENES))+
  '<fieldset><legend>Mostrar</legend><div class="opciones"><button type="button" class="chip" data-favoritas aria-pressed="'+vista.favoritas+'">Solo favoritas</button></div></fieldset>'+
  (formatos.length>1?grupo('Formato','formato',[['','Todos'],...formatos.map(([f])=>[f,FORMATOS[f]])]):'')+(generos.length?grupo('Género','genero',[['','Todos'],...generos.map(([g])=>[g,g])]):'')+
  '<div class="pie-hoja"><button type="button" class="boton" data-limpiar>Quitar filtros</button><button type="button" class="boton principal" data-cerrar>Ver '+num(filtradas().length)+' obras</button></div>';
}

// ---------------------------------------------------------------- Ficha
const cabezaHoja=t=>'<div class="hoja-cabeza"><h2 id="hoja-titulo">'+esc(t)+'</h2><button type="button" class="boton-icono" data-cerrar aria-label="Cerrar">'+icono('cerrar')+'</button></div>';
function hojaObra(id){
 const o=obras().find(x=>x.id===id);if(!o)return '';
 const puesto=nube.biblioteca.proximas.indexOf(id)+1;
 return cabezaHoja(o.t)+'<div class="ficha">'+portada(o,'grande')+'<div><p class="ficha-estado">'+estadoObra(o)+(o.fav?' <span class="nota" title="Favorita">'+icono('estrella')+'</span>':'')+'</p><p class="ficha-datos">'+esc([FORMATOS[o.f],datosObra({...o,f:''})].filter(Boolean).join(' · '))+'</p>'+
  (o.n?'<p class="ficha-nota"><b>'+num(o.n)+'</b> mi nota</p>':'')+(puesto?'<p class="ficha-puesto">'+icono('cola')+' Próximamente, puesto '+puesto+'</p>':'')+'</div></div>'+
  '<div class="caja"><strong>'+esc(o.p.texto)+'</strong>'+(o.e==='completed'?'':barra(o.p.pct))+'</div>'+
  (o.s?'<p class="premisa">'+esc(o.s)+'</p>':'')+(o.g?.length?'<p class="generos">'+o.g.map(g=>'<span>'+esc(g)+'</span>').join('')+'</p>':'')+
  (o.otros?.length?'<p class="otros">También conocida como '+esc(o.otros.slice(0,3).join(' · '))+'</p>':'');
}

// ---------------------------------------------------------------- Próximamente
function pantallaCola(){
 const mapa=new Map(obras().map(o=>[o.id,o])),l=nube.biblioteca.proximas.map(id=>mapa.get(id)).filter(Boolean);
 return '<h2 class="titulo">Próximamente</h2>'+(l.length?'<p class="bajada">'+(l.length===1?'Una obra':num(l.length)+' obras')+', en tu orden.</p><ol class="cola">'+l.map((o,i)=>'<li><button type="button" class="fila" data-obra="'+esc(o.id)+'"><span class="puesto">'+(i+1)+'</span>'+portada(o,'chica')+'<span class="fila-texto"><strong>'+esc(o.t)+'</strong><small>'+esc(datosObra(o))+'</small>'+(o.s?'<span class="fila-premisa">'+esc(o.s)+'</span>':'')+'</span></button></li>').join('')+'</ol>':
  vacio('No hay nada en la cola','Agregá obras a Próximamente desde AnimeL en la PC.'));
}

// ---------------------------------------------------------------- Recomendaciones
let borrador='';
const TEXTO_REC={pendiente:'Se envía al tener conexión',enviada:'Esperando en la PC',agregada:'En tu biblioteca',repetida:'Ya la tenías',descartada:'Descartada'};
function coincidencias(texto){
 const q=normalizar(texto);if(q.length<2)return [];
 const l=obras().map(o=>{const k=titulos(o).map(normalizar);return {o,n:k.includes(q)?3:k.some(t=>t.startsWith(q))?2:q.length>2&&k.some(t=>t.includes(q))?1:0};}).filter(x=>x.n);
 return l.sort((a,b)=>b.n-a.n||a.o.t.length-b.o.t.length).slice(0,4);
}
const repetidaEnLista=t=>{const q=normalizar(t);return q&&nube.recs.find(r=>['pendiente','enviada'].includes(r.estado)&&normalizar(r.nombre)===q);};
function ayudaRec(){
 const l=coincidencias(borrador),rep=repetidaEnLista(borrador);
 return (rep?'<p class="nota-rec">Ya la anotaste.</p>':'')+(l.length?'<p class="nota-rec">'+(l[0].n===3?'Ya está en tu biblioteca':'Parecidas en tu biblioteca')+'</p><div class="parecidas">'+l.map(({o})=>'<button type="button" class="fila" data-obra="'+esc(o.id)+'">'+portada(o,'mini')+'<span class="fila-texto"><strong>'+esc(o.t)+'</strong><small>'+(o.m==='manga'?'Manga':'Anime')+' · '+estadoObra(o)+'</small></span></button>').join('')+'</div>':'');
}
const textoBoton=()=>coincidencias(borrador)[0]?.n===3?'Anotar igual':'Anotar';
function pantallaRecs(){
 const l=nube.recs.filter(r=>r.estado!=='borrar');
 return '<h2 class="titulo">Recomendaciones</h2><p class="bajada">Anotá el nombre. El resto lo completa AnimeL en la PC.</p>'+
  '<form id="form-rec" class="form-rec"><input type="text" id="rec" placeholder="Nombre del anime o manga" aria-label="Nombre del anime o manga" maxlength="200" autocomplete="off" autocapitalize="words" enterkeyhint="done" value="'+esc(borrador)+'"><button class="boton principal" id="rec-boton">'+textoBoton()+'</button></form><div id="ayuda-rec" aria-live="polite">'+ayudaRec()+'</div>'+
  (l.length?'<ul class="recs">'+l.map(r=>'<li class="r-'+r.estado+'"><span><strong>'+esc(r.titulo&&r.estado==='agregada'?r.titulo:r.nombre)+'</strong><small>'+TEXTO_REC[r.estado]+'</small></span><button type="button" class="boton-icono" data-quitar="'+esc(r.id)+'" aria-label="Quitar '+esc(r.nombre)+'">'+icono('cerrar')+'</button></li>').join('')+'</ul>':'');
}

// ---------------------------------------------------------------- Estadísticas
function pantallaStats(){
 const s=nube.biblioteca.estadisticas[vista.stats],manga=vista.stats==='manga',peli=vista.stats==='movies';
 const kpi=(v,t,sub)=>'<div class="kpi"><strong>'+v+'</strong><span>'+t+'</span>'+(sub?'<small>'+sub+'</small>':'')+'</div>';
 const barras=(l,clase=()=>'')=>{const max=Math.max(...l.map(x=>x[1]),1);return '<ul class="barras">'+l.map(([t,n,e])=>'<li><span>'+esc(t)+'</span><b>'+num(n)+'</b><span class="barra '+clase(e)+'"><i style="width:'+n/max*100+'%"></i></span></li>').join('')+'</ul>';};
 return '<h2 class="titulo">Estadísticas</h2>'+segmento('stats',[['anime','Anime'],['movies','Películas'],['manga','Manga']])+'<div class="kpis">'+
  kpi(num(s.completadas),'completadas','de '+num(s.total)+' obras')+(peli?'':kpi(num(s.episodios),manga?'capítulos leídos':'episodios vistos',s.sinProgreso?num(s.sinProgreso)+' obras sin progreso registrado':''))+
  (manga?'':kpi(num(s.horas)+' h','frente a la pantalla','Tiempo estimado'))+kpi(s.promedio==null?'—':num(s.promedio),'nota promedio',s.puntuadas?num(s.puntuadas)+(s.puntuadas===1?' obra puntuada':' obras puntuadas'):'Sin obras puntuadas')+'</div>'+
  (s.estados.length?'<section class="caja"><h3>Por estado</h3>'+barras(s.estados.map(([e,n])=>[etiqueta(e,manga?'manga':'anime'),n,e]),e=>'b-'+e)+'</section>':'')+(s.generos.length?'<section class="caja"><h3>Géneros más frecuentes</h3>'+barras(s.generos)+'</section>':'');
}

// ---------------------------------------------------------------- Conexión
const instalada=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const esIOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
let instalador=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();instalador=e;if(hoja==='estado')abrirHoja('estado');});
function pantallaConectar(){
 return '<div class="bienvenida"><img src="iconos/logo.png" alt="" width="128" height="95"><h2>Tu biblioteca, con vos</h2><p>En la PC, abrí AnimeL, entrá en <b>Celular</b> y tocá <b>Conectar un celular</b>. Después escaneá el código con la cámara.</p>'+
  '<form id="form-codigo"><label for="codigo">¿Ya tenés el código? Pegalo acá</label><textarea id="codigo" rows="3" autocomplete="off" autocapitalize="off" spellcheck="false" required></textarea><button class="boton principal">Conectar</button></form></div>';
}
function hojaEstado(){
 const b=nube.biblioteca,texto={listo:'Todo al día',sincronizando:'Actualizando…','sin-conexion':'Sin conexión: ves la última copia',error:nube.error}[nube.estado];
 const pend=nube.recs.filter(r=>r.estado==='pendiente').length;
 return cabezaHoja('AnimeL Pocket')+'<div class="caja"><strong>'+esc(texto)+'</strong><small>'+(b?'Copia de la PC: '+hace(Date.parse(b.publicadoAt))+'. ':'')+(nube.ultima?'Última consulta: '+hace(nube.ultima)+'.':'')+(pend?' '+(pend===1?'Hay una recomendación':'Hay '+pend+' recomendaciones')+' por enviar.':'')+'</small></div>'+
  (instalada()?'':'<div class="caja"><strong>Ponela en tu pantalla de inicio</strong>'+(instalador?'<button type="button" class="boton principal" id="instalar">Instalar</button>':esIOS?'<small>1. Copiá el código. 2. Tocá Compartir y «Agregar a inicio». 3. Abrila desde el ícono y pegá el código.</small><button type="button" class="boton principal" id="copiar-codigo">Copiar código</button>':'<small>En el menú del navegador, elegí «Instalar» o «Agregar a la pantalla principal».</small>')+'</div>')+
  '<div class="pie-hoja"><button type="button" class="boton" id="desconectar">Desconectar</button><button type="button" class="boton principal" id="actualizar">Actualizar</button></div>';
}

// ---------------------------------------------------------------- Dibujo
const TABS=[['biblioteca','Biblioteca','biblioteca',pantallaBiblioteca],['cola','Próximamente','cola',pantallaCola],['recs','Anotar','anotar',pantallaRecs],['stats','Estadísticas','numeros',pantallaStats]];
function dibujarEstado(){
 const pend=nube.recs.some(r=>r.estado==='pendiente'),b=$('sync');
 b.hidden=!nube.acceso;b.className='sync s-'+nube.estado;
 b.textContent=nube.estado==='sincronizando'?nube.avance||'Actualizando…':nube.estado==='sin-conexion'?'Sin conexión':nube.estado==='error'?'Revisar':pend?'Por enviar':nube.biblioteca?'Al día':'';
}
function dibujar(){
 dibujarEstado();
 const listo=nube.acceso&&nube.biblioteca;
 $('tabs').hidden=!listo;
 if(!nube.acceso){$('pantalla').innerHTML=pantallaConectar();return;}
 if(!listo){
  $('pantalla').innerHTML=nube.estado==='sincronizando'||nube.estado==='listo'?vacio('Trayendo tu biblioteca…','La primera vez tarda un poco.'):vacio('Todavía no hay una copia',esc(nube.error||'Conectate a internet para traer tu biblioteca.'),'<button type="button" class="boton principal" id="actualizar">Reintentar</button>');return;
 }
 $('tabs').innerHTML=TABS.map(([id,t,i])=>'<button type="button" data-tab="'+id+'" '+(vista.tab===id?'aria-current="page"':'')+'>'+icono(i)+'<span>'+t+'</span></button>').join('');
 $('pantalla').dataset.tab=vista.tab;
 $('pantalla').innerHTML=(TABS.find(t=>t[0]===vista.tab)||TABS[0])[3]();
 document.querySelector('.chip[aria-pressed=true]')?.scrollIntoView?.({inline:'center',block:'nearest'});
}
/** Vuelve a dibujar sin mover la pantalla ni cortar lo que se está escribiendo. */
function refrescar(){
 const a=document.activeElement,id=a?.id,pos=[a?.selectionStart,a?.selectionEnd],y=scrollY;
 dibujar();scrollTo(0,y);
 if(id&&['buscar','rec'].includes(id)&&$(id)){$(id).focus({preventScroll:true});try{$(id).setSelectionRange(...pos);}catch{}}
}
function refrescarLista(){$('lista').innerHTML=listaBiblioteca();$('chips').innerHTML=chips();}

// Las hojas se cierran con el botón «atrás» del teléfono.
let hoja=null,hojaDato=null,cerrando=false,siguiente=null;
function abrirHoja(tipo,dato=null){
 if(cerrando){if(tipo!==hoja||dato!==hojaDato)siguiente=[tipo,dato];return;}
 const html={obra:hojaObra,filtros:hojaFiltros,estado:hojaEstado}[tipo](dato);if(!html)return;
 const d=$('hoja'),y=hoja===tipo?d.scrollTop:0;
 d.innerHTML=html;d.setAttribute('aria-labelledby','hoja-titulo');
 if(!hoja){d.showModal();history.pushState({hoja:1},'');}
 hoja=tipo;hojaDato=dato;d.scrollTop=y;
}
function cerrarHoja(){if(hoja&&!cerrando){cerrando=true;history.back();}}
window.addEventListener('popstate',()=>{
 if(!hoja)return;
 const f=hoja==='filtros',s=siguiente;hoja=null;cerrando=false;siguiente=null;$('hoja').close();
 if(f)refrescar();
 if(s)abrirHoja(...s);
});
if(history.state?.hoja)history.back(); // se recargó con una hoja abierta
$('hoja').addEventListener('cancel',e=>{e.preventDefault();cerrarHoja();});

function irA(tab){
 altura[vista.tab]=scrollY;
 const misma=vista.tab===tab;vista.tab=tab;recordar();dibujar();scrollTo(0,misma?0:altura[tab]||0);
}
document.addEventListener('click',async e=>{
 if(e.target===$('hoja')){cerrarHoja();return;}
 const b=e.target.closest('button');if(!b)return;
 const d=b.dataset;
 if(d.tab)irA(d.tab);
 else if(d.obra)abrirHoja('obra',d.obra);
 else if('cerrar' in d)cerrarHoja();
 else if(d.poner){
  vista[d.poner]=d.valor;
  if(d.poner==='medio')Object.assign(vista,{estado:'todas',formato:'',genero:''});
  recordar();
  if(hoja==='filtros')abrirHoja('filtros');else{refrescar();if(d.poner==='medio'||d.poner==='estado')scrollTo(0,0);}
 }
 else if('favoritas' in d){vista.favoritas=!vista.favoritas;recordar();abrirHoja('filtros');}
 else if('limpiar' in d){Object.assign(vista,{estado:'todas',formato:'',genero:'',favoritas:false,busqueda:''});recordar();if(hoja)abrirHoja('filtros');else refrescar();}
 else if('recomendar' in d){borrador=vista.busqueda;irA('recs');$('rec')?.focus();}
 else if(d.quitar){quitar(d.quitar);}
 else if(b.id==='filtros')abrirHoja('filtros');
 else if(b.id==='sync')abrirHoja('estado');
 else if(b.id==='actualizar'){void sincronizar();if(hoja)abrirHoja('estado');}
 else if(b.id==='instalar'){const p=instalador;instalador=null;await p?.prompt();}
 else if(b.id==='copiar-codigo'){try{await navigator.clipboard.writeText(codigoDe(nube.acceso));avisar('Código copiado.');}catch{avisar('No se pudo copiar.');}}
 else if(b.id==='desconectar'){
  if(b.dataset.seguro){cerrarHoja();await desconectar();dibujar();}
  else{b.dataset.seguro='1';b.textContent=nube.recs.some(r=>r.estado==='pendiente')?'Se pierde lo no enviado. ¿Seguro?':'¿Borrar la copia?';}
 }
});
document.addEventListener('input',e=>{
 if(e.target.id==='buscar'){vista.busqueda=e.target.value;refrescarLista();}
 if(e.target.id==='rec'){borrador=e.target.value;$('ayuda-rec').innerHTML=ayudaRec();$('rec-boton').textContent=textoBoton();}
});
document.addEventListener('submit',async e=>{
 e.preventDefault();
 if(e.target.id==='form-rec'){
  if(!normalizar(borrador)){avisar('Escribí el nombre con letras o números.');return;}
  if(repetidaEnLista(borrador)){avisar('Esa ya la anotaste.');return;}
  if(anotar(borrador)){avisar('Anotada.');borrador='';refrescar();$('rec').focus();}else avisar('No hay espacio en el teléfono para guardarla.');
 }
 if(e.target.id==='form-codigo'){
  if(await conectar($('codigo').value)){dibujar();void sincronizar();}else avisar('Ese código no es válido. Copialo entero.');
 }
});
nube.alCambiar=que=>{
 dibujarEstado();
 if(que==='portadas'){reintentarPortadas();return;}
 if(que==='estado'){if(hoja==='estado')abrirHoja('estado');if(!nube.biblioteca)dibujar();return;}
 if(que==='recs'&&vista.tab!=='recs')return;
 if(!hoja||hoja==='estado')refrescar();
 else if(que==='biblioteca')dibujar();
};

/** El QR trae la llave después de «#»: esa parte nunca viaja por internet. Se borra de la barra enseguida. */
async function leerDireccion(){
 if(!location.hash.startsWith('#c='))return false;
 const c=location.hash;history.replaceState(null,'',location.pathname);
 return conectar(c);
}
window.addEventListener('hashchange',async()=>{if(await leerDireccion()){dibujar();void sincronizar();}});
window.addEventListener('online',()=>void sincronizar());
window.addEventListener('offline',()=>cambiar('sin-conexion'));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void sincronizar();});
(async()=>{
 if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(()=>navigator.serviceWorker.ready).then(()=>reintentarPortadas()).catch(()=>{});
 const nueva=await leerDireccion();
 await abrirCopia();cruzarRecs();dibujar();
 await sincronizar();
 if(nueva&&!instalada())abrirHoja('estado');
})();
