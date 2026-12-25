// Datos de Pocket: la copia guardada en el teléfono y su conexión con el
// repositorio privado. Acá solo se escriben recomendaciones; nunca la biblioteca.
const API='https://api.github.com',REPO='animel-pocket-datos',PORTADAS='pocket-portadas',DATOS='pocket-datos';
const guardar=(k,v)=>{try{localStorage.setItem('pocket_'+k,JSON.stringify(v));return true;}catch{return false;}};
const leer=(k,x)=>{try{return JSON.parse(localStorage.getItem('pocket_'+k))??x;}catch{return x;}};

const nube={
 acceso:leer('acceso',null),biblioteca:null,texto:'',recs:[],
 estado:'listo',error:'',avance:'',ultima:leer('ultima',null),contenido:leer('paquetes',{}),
 alCambiar:()=>{}
};
class ErrorNube extends Error{constructor(m,codigo){super(m);this.codigo=codigo;}}

/** Acepta el código o la dirección completa del QR. */
function leerCodigo(texto){
 const c=/(?:#c=)?([A-Za-z0-9_-]{40,})\s*$/.exec(String(texto).trim())?.[1];
 try{
  const d=JSON.parse(atob(c.replace(/-/g,'+').replace(/_/g,'/')));
  return /^[A-Za-z0-9-]{1,39}$/.test(d.u)&&/^\w{20,255}$/.test(d.k)?{u:d.u,k:d.k}:null;
 }catch{return null;}
}
const codigoDe=a=>btoa(JSON.stringify(a)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');

let corte=new AbortController();
async function pedir(ruta,{metodo='GET',cuerpo,crudo=false,espera=60000}={}){
 let r;
 const c=new AbortController();setTimeout(()=>c.abort(),espera);corte.signal.addEventListener('abort',()=>c.abort());
 try{
  r=await fetch(API+'/repos/'+nube.acceso.u+'/'+REPO+ruta,{method:metodo,cache:metodo==='GET'?'no-cache':'no-store',credentials:'omit',signal:c.signal,
   headers:{Authorization:'Bearer '+nube.acceso.k,Accept:crudo?'application/vnd.github.raw+json':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...(cuerpo?{'Content-Type':'application/json'}:{})},
   body:cuerpo?JSON.stringify(cuerpo):undefined});
 }catch{throw new ErrorNube('Sin conexión.','red');}
 if(r.ok)return r;
 const pausa=r.status===429||r.status===403&&(r.headers.get('retry-after')||r.headers.get('x-ratelimit-remaining')==='0');
 throw new ErrorNube(r.status===401?'La llave venció o se borró. Volvé a conectar el celular desde la PC.':pausa?'GitHub pidió esperar un rato.':r.status===403?'La llave no tiene permiso. Volvé a conectar el celular desde la PC.':'GitHub respondió '+r.status+'.',r.status);
}

// ---------------------------------------------------------------- Copia en el teléfono
const enDatos='biblioteca.json';
async function abrirCopia(){
 try{const r=await (await caches.open(DATOS)).match(enDatos);if(r){const t=await r.text();nube.biblioteca=validar(JSON.parse(t));nube.texto=t;}}catch{}
}
function validar(d){
 if(d?.formato!==1||!Array.isArray(d.obras)||!Array.isArray(d.proximas)||!d.estadisticas)throw new ErrorNube(d?.formato>1?'Hay una versión nueva de Pocket. Cerrá la app y volvé a abrirla.':'La copia llegó incompleta. Se conserva la anterior.','formato');
 return d;
}
const urlPortada=f=>new URL('portadas/'+encodeURIComponent(f),location.href.split('#')[0]).href;

async function bajarPortadas(){
 const b=nube.biblioteca,cache=await caches.open(PORTADAS);
 const usadas=new Set(b.obras.map(o=>o.por).filter(Boolean).map(urlPortada)),hay=new Set((await cache.keys()).map(r=>r.url));
 // Se baja lo nuevo y también lo que el teléfono haya borrado para hacer lugar.
 const faltan=b.paquetes.filter(p=>!nube.contenido[p]||nube.contenido[p].some(f=>usadas.has(urlPortada(f))&&!hay.has(urlPortada(f))));
 let n=0;
 for(const p of faltan){
  cambiar('sincronizando','Portadas '+(++n)+' de '+faltan.length);
  const datos=await (await pedir('/contents/portadas/'+p+'.bin',{crudo:true,espera:120000}).catch(e=>{throw e.codigo===404?new ErrorNube('La PC estaba publicando cambios. Tocá Actualizar en un momento.','portadas'):e;})).arrayBuffer();
  const largo=new DataView(datos).getUint32(0),indice=JSON.parse(new TextDecoder().decode(new Uint8Array(datos,4,largo)));
  let i=4+largo;const tiene=[];
  if(indice.reduce((s,x)=>s+x[1],i)!==datos.byteLength)throw new ErrorNube('Las portadas llegaron incompletas. Se vuelve a intentar.','red');
  for(const [f,bytes,tipo] of indice){
   const sirve=/^image\/(webp|jpeg|png|gif)$/.test(tipo);if(sirve)tiene.push(f);
   if(sirve&&usadas.has(urlPortada(f)))await cache.put(urlPortada(f),new Response(new Blob([new Uint8Array(datos,i,bytes)],{type:tipo}),{headers:{'Content-Type':tipo}}));
   i+=bytes;
  }
  nube.contenido[p]=tiene;guardar('paquetes',nube.contenido);
  nube.alCambiar('portadas');
 }
 nube.contenido=Object.fromEntries(b.paquetes.map(p=>[p,nube.contenido[p]]));guardar('paquetes',nube.contenido);
 for(const u of hay)if(!usadas.has(u))await cache.delete(u);
}

// ---------------------------------------------------------------- Recomendaciones
const normalizar=s=>String(s||'').normalize('NFKC').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const nuevoId=()=>'r'+Date.now().toString(36)+[...crypto.getRandomValues(new Uint8Array(6))].map(b=>b.toString(36).padStart(2,'0')).join('');
// Cada una se guarda por separado: con dos ventanas abiertas, ninguna pisa lo que anotó la otra.
function releerRecs(){
 nube.recs=Object.keys(localStorage).filter(k=>k.startsWith('pocket_rec_')).map(k=>leer(k.slice(7),null)).filter(r=>r?.id).sort((a,b)=>b.fecha.localeCompare(a.fecha));
}
/** Cambia una recomendación tal como está guardada ahora. Devuelve null si ya no existe. */
function cambiarRec(id,cambio){
 const r=leer('rec_'+id,null);
 if(r&&!guardar('rec_'+id,Object.assign(r,cambio(r))))throw new ErrorNube('El teléfono no tiene espacio.','espacio');
 releerRecs();return r;
}
const olvidarRec=id=>{localStorage.removeItem('pocket_rec_'+id);releerRecs();};
function anotar(nombre){
 const limpio=nombre.trim().replace(/\s+/g,' ').slice(0,200),id=nuevoId();
 if(!guardar('rec_'+id,{id,nombre:limpio,fecha:new Date().toISOString(),estado:'pendiente'}))return false;
 releerRecs();void sincronizar();return true;
}
function quitar(id){
 const r=leer('rec_'+id,null);
 // Una que pudo haber llegado a la nube se borra también allá.
 if(!r||r.estado==='pendiente'&&!r.intentada||['agregada','repetida','descartada'].includes(r.estado))olvidarRec(id);
 else cambiarRec(id,()=>({estado:'borrar'}));
 nube.alCambiar('recs');void sincronizar();
}
const base64=s=>btoa(Array.from(new TextEncoder().encode(s),b=>String.fromCharCode(b)).join(''));
const rutaRec=id=>'/contents/recomendaciones/'+id+'.json';
async function borrarRec(id){
 try{
  const {sha}=await (await pedir(rutaRec(id))).json();
  await pedir(rutaRec(id),{metodo:'DELETE',cuerpo:{message:'Recomendación quitada',sha}});
 }catch(e){if(e.codigo!==404)throw e;}
}
async function subirRec(r){
 for(let i=0;;i++)try{
  return await pedir(rutaRec(r.id),{metodo:'PUT',cuerpo:{message:'Recomendación',content:base64(JSON.stringify({id:r.id,nombre:r.nombre,fecha:r.fecha}))}});
 }catch(e){
  if(e.codigo===422)return pedir(rutaRec(r.id)).catch(()=>{throw e;}); // el envío anterior había llegado
  if(e.codigo!==409||i>=3)throw e;
  await new Promise(ok=>setTimeout(ok,600*(i+1)));
 }
}
async function enviarRecs(){
 releerRecs();
 const ids=nube.recs.filter(r=>['pendiente','borrar'].includes(r.estado)).map(r=>r.id);
 if(!ids.length)return;
 if((await (await pedir('')).json()).private!==true)throw new ErrorNube('El repositorio de datos no es privado. Las recomendaciones esperan en el teléfono.','publico');
 for(const id of ids){
  // Se vuelve a leer en cada paso: pudo cambiar mientras viajaba otra.
  let r=leer('rec_'+id,null);
  if(r?.estado==='pendiente'){
   r=cambiarRec(id,()=>({intentada:true}));
   await subirRec(r);
   r=cambiarRec(id,x=>x.estado==='pendiente'?{estado:'enviada'}:{});
   if(!r)await borrarRec(id); // se quitó desde otra ventana
  }
  if(r?.estado==='borrar'){await borrarRec(id);olvidarRec(id);}
  nube.alCambiar('recs');
 }
}
function cruzarRecs(){
 releerRecs();
 const hechas=new Map((nube.biblioteca?.resueltas||[]).map(x=>[x.id,x])),limite=Date.now()-30*86400000;
 for(const r of nube.recs){
  const h=hechas.get(r.id);
  if(h&&r.estado==='enviada')cambiarRec(r.id,()=>({estado:h.resultado,titulo:h.titulo,resuelta:h.fecha}));
  else if(r.resuelta&&Date.parse(r.resuelta)<limite)olvidarRec(r.id);
 }
}
window.addEventListener('storage',e=>{if(e.key?.startsWith('pocket_rec_')){releerRecs();nube.alCambiar('recs');}});

// ---------------------------------------------------------------- Sincronización
function cambiar(estado,avance='',error=''){Object.assign(nube,{estado,avance,error});nube.alCambiar('estado');}
let enCurso=null,otraVez=false;
function sincronizar(){
 if(!nube.acceso)return Promise.resolve();
 if(enCurso){otraVez=true;return enCurso;}
 const señal=corte.signal;
 return enCurso=(async()=>{
  try{
   cambiar('sincronizando');
   // Las recomendaciones van primero: son lo único que nace en el teléfono.
   let falla=null;
   try{await enviarRecs();}catch(e){falla=e;if(e.codigo===401||e.codigo==='red')throw e;}
   const texto=await (await pedir('/contents/'+enDatos,{crudo:true})).text(),nueva=validar(JSON.parse(texto));
   if(texto!==nube.texto){
    await (await caches.open(DATOS)).put(enDatos,new Response(texto,{headers:{'Content-Type':'application/json'}}));
    nube.biblioteca=nueva;nube.texto=texto;nube.alCambiar('biblioteca');
   }
   cruzarRecs();nube.alCambiar('recs');
   await bajarPortadas();
   nube.ultima=Date.now();guardar('ultima',nube.ultima);
   if(falla)throw falla;
   cambiar('listo');
  }catch(e){
   if(señal.aborted)return;
   if(e.codigo==='red')cambiar('sin-conexion');
   else if(e.codigo===404)cambiar('error','','Todavía no hay una copia publicada. Abrí AnimeL en la PC.');
   else cambiar('error','',e instanceof ErrorNube?e.message:e?.name==='QuotaExceededError'?'El teléfono no tiene espacio para guardar las portadas.':'No se pudo actualizar. Se vuelve a intentar.');
  }finally{
   enCurso=null;
   if(otraVez){otraVez=false;void sincronizar();}
  }
 })();
}
async function conectar(texto){
 const a=leerCodigo(texto);if(!a)return false;
 const otra=nube.acceso&&nube.acceso.u!==a.u;
 if(otra){await soltar();await olvidarCopia();}
 nube.acceso=a;guardar('acceso',a);
 try{void navigator.storage?.persist?.();}catch{}
 return true;
}
/** Corta lo que esté en camino y espera a que termine, para que no vuelva a escribir la copia. */
async function soltar(){
 nube.acceso=null;otraVez=false;corte.abort();await enCurso;corte=new AbortController();
}
async function olvidarCopia(){
 await caches.delete(DATOS);await caches.delete(PORTADAS);
 nube.biblioteca=null;nube.texto='';nube.contenido={};nube.ultima=null;guardar('paquetes',{});guardar('ultima',null);
}
async function desconectar(){
 await soltar();await olvidarCopia();nube.recs=[];
 for(const k of Object.keys(localStorage))if(k.startsWith('pocket_'))localStorage.removeItem(k);
 cambiar('listo');
}
