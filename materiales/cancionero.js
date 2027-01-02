import {crearCancioneroLocal} from './cancionero-offline.js?v=20261222-11';
import {sinRed,avisarAlmacenLocal} from '../sin-conexion-almacen.js?v=20261222-11';
import {guardarRecursoLocal,recursosLocales,urlRecursoLocal} from '../sin-conexion-recursos.js?v=20261222-11';
import {catalogosCancionero,modeloDesdeTexto,modeloDeCancion,bloquesDeCancion,bloquesModelo,letraDesdeModelo,unirModelos,trasladarComentarios} from './cancionero-clasificacion.js?v=20261225-22';
import {abrirEditorClasificado,selectorCategoriaHTML,vincularSelectorCategoria,administrarCatalogo} from './cancionero-editor.js?v=20261225-23';
import {urlMedioR2} from '../medios-reproduccion.js?v=20261222-9';
import {fuentesEditorImagen, montarOpcionesColorEditor} from '../imagen-editor.js?v=20261207-1';
import {montarFondosProyeccion} from './cancionero-fondos.js?v=20261222-11';
import {sombraIluminacionTexto,actualizarBotonLuzWrapper} from '../efectos-devocional.js?v=20261216-5';
import {encabezadoCancion,estrofasCancion,quitarTituloRepetido,separarTituloLetra,textoDesdePDF,textoDesdeOCR,tamanoPrincipal,textoDesdePDFMarcado,textoDesdeOCRMarcado,quitarParentesis,tituloVisible,letraSinCabecera,cancionParaLeer} from './cancionero-texto.js?v=20261222-10';
export {encabezadoCancion,estrofasCancion,quitarTituloRepetido,separarTituloLetra,textoDesdePDF};
// Mesa de Cancionero: datos y originales existentes; una única salida para letra y Biblia.
const RAIZ=new URL('./',import.meta.url),APP=new URL('../',RAIZ);
const WORKER='https://subir-imagen-r2.vidaabundante-tristansuarez.workers.dev';
const $=id=>document.getElementById(id);
const h=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icono=n=>`<i class="fa-solid fa-${n}" aria-hidden="true"></i>`;
const limitar=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(Number(v))?Number(v):a));
const normalizar=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const textoLimpio=v=>String(v||'').replace(/\r\n?/g,'\n').replace(/\u0000/g,'').trim();
const nombreArchivo=v=>String(v||'Canción').replace(/[\x00-\x1f\\/:*?"<>|]/g,'').trim().slice(0,120)||'Canción';
const admin=()=>!!window.__UID&&!!window.__ES_ADMIN;
const colaborador=()=>!!window.__UID&&!!window.__ES_COLABORADOR;
const puedeControlar=()=>admin()||colaborador();
const puedeLeer=()=>admin()||colaborador();
const urlSegura=v=>{if(!v)return '';try{const u=new URL(v,APP);return /^(https?:|blob:)$/.test(u.protocol)?u.href:'';}catch{return '';}};
const archivosDe=c=>Array.isArray(c?.archivos)?c.archivos.filter(a=>a&&urlSegura(a.url)):[];
const tareas=new Map(),clienteRemoto=crypto.randomUUID();
let contenidoLista=[],contenidoActual=null,contenidoConsulta='',contenidoCategoria='',contenidoOrden='titulo',contenidoLocales=new Set(),contenidoConfig=null,contenidoEstadoAnterior=null;let canciones=[],videos=[],importados=[],dejarEscucha=null,escuchaUid='',root=null;
let consulta='',cancionAbierta=null,documentoAbierto=null,seleccion=new Set(),modo='parrafo',unidades=[],unidadActual=-1;
let unidadesElegidas=new Set(),anclaUnidad=-1,ordenLocal=new Map(),archivadas=false;
let modoHoy=false,hoyIds=[],ordenCanciones=[],claveHoy='',claveOrdenCanciones='';
let proyeccion=null,datosBiblia=null,ventanaSalida=null,canal=null,canalToken='',seq=0,enviando=false;
let vistaMesa='cancionero',versionBibliaMesa='RV1960',revisionBibliaMesa=0,gestorFondos=null;
let catalogoConfig=null,catalogos=catalogosCancionero(),categoriaFiltro='',listadoComprimido=false,revisionAbrirCancion=0;
let vistaLetra=1,maxVistaLetra=1,claseLocalizada='',observadorLetra=null,agruparRepeticiones=true;
const historialOrden=new Map(),lecturasPreparadas=new Map(),archivosPreparados=new Map();
let revisionEscucha=0,resolverPrimeraLectura,primeraLectura=new Promise(r=>resolverPrimeraLectura=r);
const cancioneroLocal=crearCancioneroLocal({uidActual:()=>window.__FB?.auth?.currentUser?.uid||'',puedeEditar:()=>admin()&&window.__UID===window.__FB?.auth?.currentUser?.uid,conectado:()=>window.__VA_DB_CONECTADA__!==false&&!sinRed(),api:()=>window.__FB_API,db:()=>window.__FB?.db,alCambiar:datos=>{aplicarCatalogo(datos);resolverPrimeraLectura?.();}});
try{listadoComprimido=localStorage.getItem('va_can_lista_comprimida')==='1';}catch{}
let remoto=null,remotoEnvio=null,remotoAplicando=false,alturaObserver=null,editando=false;
const controlSolicitado=new URLSearchParams(location.search).get('controlProyector')||'';
function estilos(){if($('can-estilos'))return;const l=document.createElement('link');l.id='can-estilos';l.rel='stylesheet';l.href=new URL('cancionero.css?v=20261229-30',RAIZ);document.head.appendChild(l);}
function aviso(t,error=false,host=$('canEstado')){if(host){host.textContent=t;host.dataset.error=String(error);}}
function toast(t){document.querySelector('.can-toast')?.remove();const n=document.createElement('div');n.className='can-toast';n.role='status';n.textContent=t;document.body.appendChild(n);setTimeout(()=>n.remove(),4500);}
function dialogo(id,titulo,cuerpo,pie=''){estilos();$(id)?.remove();const d=document.createElement('dialog');d.id=id;d.className='can-dialog';d.setAttribute('aria-labelledby',id+'Encabezado');d.innerHTML=`<header class="can-modal-head"><h2 id="${id}Encabezado">${h(titulo)}</h2><button class="can-btn can-icono" type="button" data-cerrar aria-label="Cerrar">${icono('xmark')}</button></header><div class="can-modal-body">${cuerpo}</div>${pie?`<footer class="can-modal-foot">${pie}</footer>`:''}`;document.body.appendChild(d);d.querySelector('[data-cerrar]').onclick=()=>d.close();d.addEventListener('close',()=>d.remove(),{once:true});return d;}
function cerrarConCuidado(d,cambios,limpiar){d.addEventListener('cancel',e=>{if(cambios()&&!confirm('¿Cerrar y descartar los cambios sin guardar?'))e.preventDefault();});d.querySelector('[data-cerrar]').onclick=()=>{const e=new Event('cancel',{cancelable:true});d.dispatchEvent(e);if(!e.defaultPrevented)d.close();};d.addEventListener('close',limpiar,{once:true});}

// Detectar calles blancas y separadores de hojas de letras de dos/tres
// columnas. El encabezado general se lee una vez, antes de las columnas.
export function distribucionLetra({data,width:w,height:h}, forzadas = 0) {
  const inicio=Math.floor(h*.1),fin=Math.floor(h*.97),perfil=new Float64Array(w);
  for(let y=inicio;y<fin;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4;if(data[i+3]>120 && (data[i]+data[i+1]+data[i+2])/3<165)perfil[x]++;
  }
  let cortes=[],numero=1;
  for(const n of (forzadas?[forzadas]:[3,2])){
    if(n===1)break;
    const candidatos=[];
    for(let b=1;b<n;b++){
      const centro=w*b/n,desde=Math.floor(centro-w*.085),hasta=Math.ceil(centro+w*.085);
      let mejor=null,abierto=-1;
      for(let x=desde;x<=hasta;x++){
        const vacio=perfil[x]<(fin-inicio)*.006;
        if(vacio&&abierto<0)abierto=x;
        if((!vacio||x===hasta)&&abierto>=0){
          const largo=x-abierto,medio=(abierto+x)/2,puntos=largo-Math.abs(medio-centro)*.12;
          if(largo>=Math.max(8,w*.008)&&(!mejor||puntos>mejor.puntos))mejor={x:Math.round(medio),puntos};
          abierto=-1;
        }
      }
      if(!mejor&&forzadas)mejor={x:Math.round(centro)};
      if(mejor)candidatos.push(mejor.x);
    }
    if(candidatos.length===n-1){cortes=candidatos;numero=n;break;}
  }
  let cabecera=0;
  if(numero>1){
    for(const corte of cortes){
      let mejor={cuenta:0,arriba:0};
      for(let x=Math.max(0,Math.floor(corte-w*.04));x<Math.min(w,corte+w*.04);x++){
        let cuenta=0,arriba=h,corrida=0;
        for(let y=0;y<fin;y++){
          const i=(y*w+x)*4,r=data[i],g=data[i+1],b=data[i+2],promedio=(r+g+b)/3;
          if(promedio>175&&promedio<247&&Math.max(r,g,b)-Math.min(r,g,b)<18){cuenta++;corrida++;if(corrida>=Math.max(20,h*.012)&&arriba===h)arriba=y-corrida+1;}else corrida=0;
        }
        if(cuenta>mejor.cuenta)mejor={cuenta,arriba};
      }
      if(mejor.cuenta>h*.48&&mejor.arriba<h*.2)cabecera=Math.max(cabecera,mejor.arriba-2);
    }
  }
  const bordes=[0,...cortes,w],regiones=[];
  if(cabecera>12)regiones.push({x:0,y:0,w,h:cabecera,encabezado:true});
  for(let i=0;i<numero;i++)regiones.push({x:bordes[i],y:cabecera,w:bordes[i+1]-bordes[i],h:h-cabecera,encabezado:false});
  return {columnas:numero,regiones};
}

export function agruparArchivosCanciones(archivos) {
  const grupos = new Map();
  for (const archivo of archivos) {
    const titulo = archivo.name.replace(/\.[^.]+$/, '').replace(/(?:[-_ ](?:A4|png|pdf)|[-_ ](?:p[aá]gina|page)[-_ ]?\d+)$/gi, '').trim();
    const clave = normalizar(titulo);
    if (!grupos.has(clave)) grupos.set(clave, {titulo, archivos:[]});
    grupos.get(clave).archivos.push(archivo);
  }
  return [...grupos.values()];
}


async function bibliotecasArchivos() {
  if (!tareas.has('pdf')) tareas.set('pdf', (async () => {
    const cargar = (ruta, existe) => existe() ? Promise.resolve() : new Promise((resolve,reject) => {
      const s=document.createElement('script');s.src=new URL(ruta,RAIZ).href;s.onload=()=>existe()?resolve():reject(new Error('No se pudo abrir el lector de PDF.'));s.onerror=()=>reject(new Error('No se pudo cargar el lector de PDF.'));document.head.appendChild(s);
    });
    await Promise.all([cargar('vendor/pdf.min.js',()=>window.pdfjsLib),cargar('vendor/pdf-lib.min.js',()=>window.PDFLib)]);
    window.pdfjsLib.GlobalWorkerOptions.workerSrc=new URL('vendor/pdf.worker.min.js',RAIZ).href;
  })().catch(e=>{tareas.delete('pdf');throw e;}));
  return tareas.get('pdf');
}
async function archivosApp() {return import('../carga-imagenes.js?v=20261109-medios-1');}
async function blobArchivo(archivo) {
  if (archivo.file instanceof Blob) return archivo.file;
  const {obtenerBlobImagen}=await archivosApp();
  return obtenerBlobImagen(archivo.url,archivo.nombre || 'archivo');
}
function tipoArchivo(file) {
  if (/\.pdf$/i.test(file.name || file.nombre) || file.type==='application/pdf' || file.tipo==='pdf') return 'pdf';
  if (/\.txt$/i.test(file.name || file.nombre) || file.type==='text/plain' || file.tipo==='txt') return 'txt';
  if (/\.(?:png|jpe?g|webp)$/i.test(file.name || file.nombre) || /^image\//.test(file.type) || file.tipo==='imagen') return 'imagen';
  throw new Error('Elegí archivos PNG, JPG, WebP, PDF o TXT.');
}
function aBase64(blob) {return new Promise((resolve,reject)=>{const f=new FileReader();f.onload=()=>resolve(String(f.result).split(',')[1]);f.onerror=()=>reject(new Error('No pude leer el archivo.'));f.readAsDataURL(blob);});}
async function reconocerImagen(blob,completa=false) {
  // Se utiliza el mismo OCR de Devocionales; no se agregan claves ni servicios.
  const respuesta=await fetch(WORKER,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'ocr',imageBase64:await aBase64(blob)})});
  const datos=await respuesta.json().catch(()=>({}));
  if(!respuesta.ok)throw new Error(datos.error || 'No se pudo reconocer la letra. Podés pegarla o escribirla.');
  return completa?{texto:textoDesdeOCR(datos),marcado:textoDesdeOCRMarcado(datos),primero:String(datos.text||'').split('\n').find(l=>l.trim())||''}:textoDesdeOCR(datos);
}
async function decodificarImagen(blob) {
  if(typeof createImageBitmap==='function'){try{return await createImageBitmap(blob);}catch{}}
  const url=URL.createObjectURL(blob),img=new Image();
  try{await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error('No pude abrir esta imagen.'));img.src=url;});return img;}
  finally{URL.revokeObjectURL(url);}
}
async function canvasImagen(blob, maximo=2200) {
  const img=await decodificarImagen(blob),w=img.naturalWidth || img.width,h=img.naturalHeight || img.height;
  try{const factor=Math.min(1,maximo/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.round(w*factor);c.height=Math.round(h*factor);const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);return c;}
  finally{img.close?.();}
}
async function reconocerColumnas(canvas, distribucion, progreso) {
  const partes=[];
  for(let i=0;i<distribucion.regiones.length;i++){
    const r=distribucion.regiones[i],c=document.createElement('canvas');c.width=r.w;c.height=r.h;
    try{c.getContext('2d').drawImage(canvas,r.x,r.y,r.w,r.h,0,0,r.w,r.h);
      progreso(r.encabezado?'Leyendo encabezado…':`Leyendo columna ${distribucion.regiones.slice(0,i+1).filter(r=>!r.encabezado).length}/${distribucion.columnas}…`);
      partes.push(await reconocerImagen(await new Promise(resolve=>c.toBlob(resolve,'image/png'))));
    }finally{c.width=c.height=1;}
  }
  return partes.filter(Boolean).join('\n\n');
}

async function guardarRegistro(id, datos, revision = null) {
  if(!admin())throw new Error('Solo los administradores pueden guardar canciones y fondos.');
  const {db}=window.__FB || {},api=window.__FB_API || {};
  if(!db || !api.runTransaction)throw new Error('La sesión todavía no está lista. Intentá nuevamente.');
  if(sinRed()||window.__VA_DB_CONECTADA__===false||await cancioneroLocal.tienePendiente(id)){const copia=await cancioneroLocal.guardar(id,datos,revision);aviso('Guardado en este dispositivo. Pendiente de sincronizar.');if(!sinRed()&&window.__VA_DB_CONECTADA__!==false)cancioneroLocal.sincronizar().catch(avisarAlmacenLocal);return copia;}
  const destino=api.ref(db,'ediciones/'+id);
  const resultado=await api.runTransaction(destino,actual=>{
    if(revision!==null && Number(actual?.actualizado || actual?.ts || 0)!==Number(revision))return;
    if(revision===null && actual)return;
    return {...(actual || {}),...datos,creadoPor:actual?.creadoPor || window.__UID,ts:actual?.ts || Date.now(),actualizado:Date.now(),audiencia:'sesion'};
  },{applyLocally:false});
  if(!resultado.committed)throw new Error('Esta canción cambió en otra pantalla. Tu edición sigue abierta; copiá el texto y volvé a abrir la ficha actualizada.');
  return resultado.snapshot.val();
}


// El título se conserva como dato separado; los renglones de la letra no se vuelven columnas.
async function leerPaginasArchivo(archivo,progreso=()=>{}){
  const blob=await blobArchivo(archivo),tipo=archivo.tipo||tipoArchivo(archivo.file||archivo),nombre=archivo.nombre||archivo.file?.name||'Letra';
  const sugerido=nombre.replace(/\.[^.]+$/,'').replace(/[-_]/g,' '),resultados=[];
  if(tipo==='txt'){const bruto=await blob.text(),datos=separarTituloLetra(bruto,sugerido),modelo=modeloDesdeTexto(datos.letra,catalogos);return [{...datos,letra:letraDesdeModelo(modelo,catalogos),clasificacionLetra:modelo,bruto,pagina:1,total:1}];}
  async function leerCanvas(c,items=null,vp=null){
    const layout=distribucionLetra(c.getContext('2d').getImageData(0,0,c.width,c.height));
    const partes=[];let tituloImagen='',detectado='';
    if(items){
      const orden=items.filter(i=>i.str?.trim()).map(i=>({...i,origen:i,pt:vp.convertToViewportPoint(i.transform[4],i.transform[5])})).sort((a,b)=>a.pt[1]-b.pt[1]||a.pt[0]-b.pt[0]);
      let titulos=new Set();const primero=orden[0];if(primero&&primero.pt[1]<c.height*.16){const fila=orden.filter(i=>Math.abs(i.pt[1]-primero.pt[1])<3).sort((a,b)=>a.pt[0]-b.pt[0]);const nombre=fila.map(i=>i.str).join(' ');if(!encabezadoCancion(nombre)){detectado=nombre;titulos=new Set(fila.map(i=>i.origen));}}
      const ubicados=items.filter(i=>i.str?.trim()&&!titulos.has(i)).map(item=>{const [x,y]=vp.convertToViewportPoint(item.transform[4],item.transform[5]);return {...item,height:item.height*vp.scale,transform:[1,0,0,item.height*vp.scale,x,-y],cx:x+item.width*vp.scale/2,cy:y-item.height*vp.scale/2};});
      const principal=tamanoPrincipal(ubicados);
      for(const r of layout.regiones)partes.push(textoDesdePDFMarcado(ubicados.filter(i=>i.cx>=r.x&&i.cx<r.x+r.w&&i.cy>=r.y&&i.cy<r.y+r.h),{principal}));
    }else{
      for(const r of layout.regiones){const recorte=document.createElement('canvas');recorte.width=r.w;recorte.height=r.h;recorte.getContext('2d').drawImage(c,r.x,r.y,r.w,r.h,0,0,r.w,r.h);
        try{const lectura=await reconocerImagen(await new Promise(resolve=>recorte.toBlob(resolve,'image/png')),true);let marcado=lectura.marcado;if(r.encabezado||layout.columnas===1){tituloImagen=lectura.primero;if(!encabezadoCancion(tituloImagen)){const lineas=marcado.split('\n'),indice=lineas.findIndex(l=>normalizar(l.replace(/⟦\/?comentario⟧/g,''))===normalizar(tituloImagen));if(indice>=0)lineas.splice(indice,1);marcado=lineas.join('\n');}}partes.push(marcado);}finally{recorte.width=recorte.height=1;}}
      detectado=tituloImagen;
    }
    const bruto=partes.filter(Boolean).join('\n\n');
    if(encabezadoCancion(detectado))detectado='';
    const modelo=modeloDesdeTexto(bruto,catalogos);return {titulo:detectado||sugerido,letra:letraDesdeModelo(modelo,catalogos),clasificacionLetra:modelo,bruto,detectado};
  }
  if(tipo==='imagen'){
    progreso('Leyendo '+nombre+'…');const c=await canvasImagen(blob);
    try{return [{...await leerCanvas(c),pagina:1,total:1}];}finally{c.width=c.height=1;}
  }
  await bibliotecasArchivos();const pdf=await window.pdfjsLib.getDocument({data:new Uint8Array(await blob.arrayBuffer()),isEvalSupported:false}).promise;
  try{for(const n of (Array.isArray(archivo.paginas)?archivo.paginas:Array.from({length:pdf.numPages},(_,i)=>i+1))){
    progreso('Leyendo '+nombre+' · hoja '+n+' de '+pdf.numPages+'…');
    const pagina=await pdf.getPage(n),contenido=await pagina.getTextContent(),base=pagina.getViewport({scale:1}),tiene=contenido.items.map(i=>i.str||'').join('').trim().length>15;
    const vp=pagina.getViewport({scale:Math.min(tiene?1.6:2.5,(tiene?1300:2200)/Math.max(base.width,base.height))}),c=document.createElement('canvas');c.width=Math.ceil(vp.width);c.height=Math.ceil(vp.height);
    try{await pagina.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;resultados.push({...await leerCanvas(c,tiene?contenido.items:null,vp),pagina:n,total:pdf.numPages});}
    finally{c.width=c.height=1;pagina.cleanup();}
  }}finally{await pdf.destroy();}
  return resultados;
}
export function cancionesPorPaginas(paginas,archivos,unaPorHoja=true){
  if(unaPorHoja)return paginas.map(p=>({titulo:p.titulo,letra:p.letra,clasificacionLetra:p.clasificacionLetra||modeloDesdeTexto(p.letra,catalogos),tituloSeparado:true,archivos:archivos.filter(a=>a.origenLectura===p.origenLectura).map(a=>a.tipo==='pdf'?{...a,paginas:[p.pagina],totalPaginas:p.total}:a)}));
  if(!paginas.length)return [];
  const primero=paginas[0],modelo=unirModelos(paginas.map(p=>p.clasificacionLetra||modeloDesdeTexto(p.letra,catalogos)));
  return [{titulo:primero.titulo,letra:letraDesdeModelo(modelo,catalogos),clasificacionLetra:modelo,tituloSeparado:true,archivos:archivos.map(a=>{const {paginas,...resto}=a;return resto;})}];
}
// La versión histórica sigue siendo la de impresión. Proyección es independiente.
export function cancionParaProyeccion(c){
  const tieneModelo=c.proyeccionPersonalizada===true&&c.clasificacionProyeccion?.version===1&&typeof c.clasificacionProyeccion.texto==='string';
  return {...c,clasificacionLetra:tieneModelo?c.clasificacionProyeccion:c.clasificacionLetra,ordenBloques:tieneModelo?(c.ordenProyeccion||[]):c.ordenBloques};
}
export function bloquesParaProyeccion(c,cat){
  const repetidos=new Set(Object.values(c.repeticionesProyeccion||{}));
  return bloquesDeCancion(cancionParaProyeccion(c),cat).map(b=>({...b,repetirDos:repetidos.has(b.id)}));
}
function bloquesCancion(c){return ordenLocal.get(c.id)||bloquesParaProyeccion(c,catalogos);}
export function agruparBloquesRepetidos(bloques,activo=true){
  const grupos=[];
  for(const b of bloques){
    const previo=grupos.at(-1),cantidad=b.repetirDos?2:1;
    if(activo&&b.tipoId&&previo?.tipoId===b.tipoId&&previo.texto===b.texto&&!b.comentario&&!previo.comentario){
      previo.cantidadRepeticiones+=cantidad;previo.originales.push(b);
    }else grupos.push({...b,cantidadRepeticiones:cantidad,originales:[b]});
  }
  return grupos;
}
function bloquesVistaCancion(c){return agruparBloquesRepetidos(bloquesCancion(c),agruparRepeticiones);}
function textoConBloques(bloques){return bloques.map(b=>`[${b.rotulo}]\n${b.texto}`).join('\n\n');}

function aplicarCatalogo(datos){
  const items=Object.entries(datos||{}).map(([id,d])=>({...d,id}));
  catalogoConfig=items.find(c=>c.id==='can_config_clasificaciones')||null;catalogos=catalogosCancionero(catalogoConfig||{});
  canciones=items.filter(c=>c.tipo==='cancionero').map(c=>({...c,titulo:tituloVisible(c),letra:letraSinCabecera(c)})).sort((a,b)=>String(a.titulo).localeCompare(String(b.titulo),'es',{sensitivity:'base',numeric:true}));
  contenidoConfig=items.find(c=>c.id==='can_config_contenido')||null;contenidoLista=items.filter(c=>c.tipo==='cancionero-contenido'&&!c.archivada);contenidoActual=contenidoLista.find(c=>c.id===contenidoActual?.id)||null;videos=items.filter(c=>c.tipo==='cancionero-fondo'&&!c.archivada);importados=items.filter(c=>c.tipo==='cancionero-archivo');
  const abierto=canciones.find(c=>c.id===cancionAbierta?.id);if(abierto){const preparada=lecturasPreparadas.get(claveLectura(abierto));cancionAbierta=preparada?{...abierto,...preparada}:abierto;}
  pintarCatalogo();if(documentoAbierto?.tipo==='cancion'||vistaMesa==='contenido')pintarLetra();gestorFondos?.actualizar();
}
async function escuchar(){
  const uid=window.__UID||'';if(dejarEscucha&&escuchaUid===uid)return;
  dejarEscucha?.();dejarEscucha=null;escuchaUid=uid;const turno=++revisionEscucha;primeraLectura=new Promise(r=>resolverPrimeraLectura=r);
  if(!window.__FB?.db)throw new Error('Esperá a que se cargue la sesión y volvé a entrar.');
  const guardado=await cancioneroLocal.catalogo();if(escuchaUid!==uid||turno!==revisionEscucha)return;if(Object.keys(guardado).length){aplicarCatalogo(guardado);resolverPrimeraLectura();}
  const {escucharPublicaciones}=await import('../visibilidad-publicaciones.js?v=20261222-11');
  if(escuchaUid!==uid||turno!==revisionEscucha)return;
  dejarEscucha=escucharPublicaciones(window.__FB.db,'ediciones',(datos,listo)=>{
    if(listo===false||escuchaUid!==uid||turno!==revisionEscucha||window.__FB?.auth?.currentUser?.uid!==uid)return;
    const internas=Object.fromEntries(Object.entries(datos||{}).filter(([,d])=>d?.tipo==='cancionero'||String(d?.tipo||'').startsWith('cancionero-')));
    Object.assign(internas,videosDeEdiciones(datos));
    cancioneroLocal.recibir(internas).catch(avisarAlmacenLocal);aviso(sinRed()?'Sin conexión · copia del dispositivo':'');
  },error=>aviso(sinRed()?'Sin conexión · copia del dispositivo':'No pude actualizar las canciones. La copia del dispositivo sigue disponible. '+(error?.message||''),true));
  cancioneroLocal.sincronizar().catch(avisarAlmacenLocal);
}

function medirMesa(){
  if(!root)return;
  const visible=root.getClientRects().length>0;
  document.documentElement.classList.toggle('can-trabajo',visible);
  if(visible){const top=Math.max(0,root.getBoundingClientRect().top),alto=window.visualViewport?.height||window.innerHeight;root.style.setProperty('--can-altura',Math.max(250,alto-top-6)+'px');}
}
export async function mostrarCancionero(){
  if(!puedeLeer())return;
  estilos();root=$('cancioneroApp');if(!root)return;
  const rol=String(admin())+'-'+String(colaborador());
  if(root.dataset.rol!==rol){root.dataset.rol=rol;construirMesa();}
  if(!alturaObserver){alturaObserver=new ResizeObserver(()=>requestAnimationFrame(medirMesa));alturaObserver.observe(root);window.addEventListener('resize',medirMesa);window.visualViewport?.addEventListener('resize',medirMesa);}
  if(!document.documentElement.classList.contains('can-trabajo'))window.scrollTo({top:0,behavior:'auto'});requestAnimationFrame(medirMesa);
  try{await escuchar();}catch(error){aviso(error.message,true);}
}
function controlesEstiloHTML(){return `<div class="can-barra can-controles can-barra-estilo" aria-label="Diseño del texto proyectado"><div class="can-estilo-fila"><label class="can-ajuste" title="Tamaño de letra">${icono('text-height')}<span class="can-paso"><button id="canMenos" aria-label="Achicar letra">−</button><input id="canTamano" type="number" min="18" max="160" aria-label="Tamaño de letra"><button id="canMas" aria-label="Agrandar letra">+</button></span></label><label class="can-ajuste" title="Separación entre renglones">${icono('arrows-up-down')}<span class="can-paso"><button id="canLineaMenos" aria-label="Menos separación entre renglones">−</button><input id="canInterlinea" type="number" min="0.9" max="2.4" step="0.05" aria-label="Separación entre renglones"><button id="canLineaMas" aria-label="Más separación entre renglones">+</button></span></label><label class="can-ajuste" title="Separación entre palabras">${icono('text-width')}<span class="can-paso"><button id="canPalabraMenos" aria-label="Menos separación entre palabras">−</button><input id="canEspacio" type="number" min="0" max="35" aria-label="Separación entre palabras"><button id="canPalabraMas" aria-label="Más separación entre palabras">+</button></span></label><button class="can-btn can-icono" id="canFuentes" title="Fuentes" aria-label="Fuentes">${icono('font')}</button><button class="can-btn can-icono" id="canNegrita" title="Negrita" aria-label="Negrita">B</button><button class="can-btn can-icono" id="canCursiva" title="Cursiva" aria-label="Cursiva"><i>I</i></button><button class="can-btn can-icono" id="canSubrayado" title="Subrayar" aria-label="Subrayar"><u>U</u></button><input id="canColor" type="hidden" value="#ffffff"><button id="canColorHost" class="pickr-host can-color-host" data-target="#canColor" type="button" aria-label="Color de letra" title="Color de letra"></button><button class="can-btn can-icono" id="canEfectoTipo" aria-label="Wrapper o iluminación" title="Wrapper o iluminación">${icono('circle-half-stroke')}</button><input id="canEfectoColor" type="hidden" value="#000000"><button id="canEfectoColorHost" class="pickr-host can-color-host" data-target="#canEfectoColor" type="button" aria-label="Color del wrapper o iluminación" title="Color del wrapper o iluminación"></button><label class="can-ajuste" title="Opacidad del wrapper o iluminación"><input id="canEfectoOpacidad" type="range" min="0" max="100" value="0" aria-label="Opacidad del wrapper o iluminación"></label></div></div>`;}
function controlesSeleccionHTML(){return `<div class="can-clases-rapidas" id="canClasesRapidas" hidden role="group" aria-label="Localizar clasificación"></div><div class="can-barra can-controles-letra" aria-label="Selección y pasos de proyección"><div class="can-modos" role="group" aria-label="Seleccionar texto por"><button data-modo="palabra">Palabra</button><button data-modo="renglon">Renglón</button><button data-modo="parrafo">Párrafo</button><button data-modo="libre">Libre</button></div><div class="can-disposicion-letra" role="group" aria-label="Disposición visual de la letra"><span class="can-disposicion-rotulo">${icono('table-cells-large')} Vista</span><button id="canVistaMenos" type="button" aria-label="Menos columnas">−</button><output id="canVistaNumero">1</output><button id="canVistaMas" type="button" aria-label="Más columnas">+</button><button id="canAgruparRepeticiones" type="button" aria-pressed="true" aria-label="Agrupar repeticiones consecutivas" title="Mostrar una sola vez los bloques consecutivos idénticos">/</button></div><span class="can-spacer"></span><button class="can-btn can-icono" id="canAnterior" title="Anterior" aria-label="Anterior">${icono('chevron-left')}</button><button class="can-btn can-icono" id="canSiguiente" title="Siguiente" aria-label="Siguiente">${icono('chevron-right')}</button></div>`;}
function pintarModoListado(){if(!root)return;root.classList.toggle('can-listado-comprimido',listadoComprimido);const b=$('canComprimirLista');if(b){b.innerHTML=icono(listadoComprimido?'chevron-right':'chevron-left');b.title=listadoComprimido?'Abrir listado de canciones':'Comprimir listado de canciones';b.setAttribute('aria-label',b.title);b.setAttribute('aria-expanded',String(!listadoComprimido));}}
function deshacerOrden(){const id=cancionAbierta?.id,historia=historialOrden.get(id);if(documentoAbierto?.tipo!=='cancion'||!historia?.length)return false;ordenLocal.set(id,historia.pop());unidadActual=-1;unidadesElegidas.clear();pintarLetra();return true;}
function construirMesa(){
  gestorFondos?.cerrar();
  const barraEstilo=controlesEstiloHTML(),barraSeleccion=controlesSeleccionHTML();
  root.innerHTML=`<div class="can-barra can-barra-general"><div class="can-vistas" role="group" aria-label="Contenido para proyectar"><button id="canVistaCancionero">${icono('music')} Cancionero</button><button id="canVistaBiblia">${icono('book-bible')} Biblia</button><button id="canVistaContenido">${icono('film')} Contenido</button></div><div class="can-busqueda-wrap"><label class="can-buscar">${icono('magnifying-glass')}<input id="canBuscar" name="buscarProyeccion" type="search" value="${h(consulta)}" placeholder="Buscar título o letra…" aria-label="Buscar canciones" autocomplete="off"></label><div id="canLibrosLista" class="can-libros-lista" role="listbox" aria-label="Libros de la Biblia" hidden></div></div><div id="canCitaControles" class="can-cita-controles" hidden><label>Cap. <select id="canCapituloMesa" aria-label="Capítulo"></select></label><label>Vers. <select id="canVersiculoMesa" aria-label="Versículo"></select></label></div><div id="canVersionesMesa" class="can-versiones" hidden><button data-version-mesa="RV1960">RV1960</button><button data-version-mesa="NTV">NTV</button><button data-version-mesa="ambas">Ambas</button></div>${admin()?`<button class="can-btn can-principal" id="canAgregarLetra">${icono('plus')} Agregar letra</button>`:''}<button class="can-btn" id="canArchivos">${icono('folder-open')} Originales</button><button class="can-btn can-icono" id="canSinConexion" aria-label="Sin conexión" title="Preparar para usar sin conexión">${icono('cloud-arrow-down')}</button><button class="can-btn" id="canDescargas">${icono('download')} Descargar</button></div>
  <div class="can-mesa"><section class="can-panel can-catalogo"><button class="can-catalogo-toggle" id="canComprimirLista" aria-label="Comprimir listado de canciones" title="Comprimir listado de canciones">${icono('chevron-left')}</button><header class="can-panel-cabecera"><h2 id="canCatalogoTitulo">Canciones</h2><small id="canCoincidencias" hidden></small><button class="can-papelera" id="canHoy" type="button" title="Elegir las canciones de hoy" aria-pressed="false">HOY</button></header><div class="can-scroll"><div id="canLista" class="can-lista"></div></div><div class="can-filtros-canciones" id="canFiltroCategorias" role="group" aria-label="Filtrar canciones por clasificación"></div><div class="can-panel-acciones" id="canSeleccionCatalogo"><label class="can-ajuste"><input id="canTodas" class="can-marca-redonda" type="checkbox"> Todas</label><small id="canElegidas" aria-live="polite"></small><button class="can-btn can-icono" id="canArchivo" type="button" title="Ver papelera" aria-label="Ver papelera">${icono('box-archive')}</button><button id="canBorrarSeleccion" class="can-btn can-icono" aria-label="Borrar seleccionadas" title="Borrar seleccionadas" hidden>${icono('trash-can')}</button></div></section>
  <section class="can-panel can-previa"><header class="can-panel-cabecera"><h2>Vista previa</h2><small id="canEstadoSalida">Salida cerrada</small><span class="can-spacer"></span><button class="can-btn can-icono can-principal" id="canAbrirSalida" aria-label="Proyectar" title="Proyectar">${icono('display')}</button></header><div class="can-preview-cuerpo"><div class="can-preview-marco">${escenaHTML('canEscenaPreview')}</div><section id="canGaleriaFondosInline" class="can-fondos-inline" aria-label="Fondos de proyección"></section></div>${barraEstilo}</section>
  <section class="can-panel can-letras"><header class="can-panel-cabecera can-letra-cabecera"><h2 id="canLetraTitulo">Letra completa</h2><div class="can-acciones"><button class="can-btn can-icono" id="canLecturaMenos" aria-label="Achicar letra de lectura">A−</button><button class="can-btn can-icono" id="canLecturaMas" aria-label="Agrandar letra de lectura">A+</button><button class="can-btn" id="canEditar" ${admin()?'':'hidden'}>${icono('pen')} Editar</button><button class="can-btn can-icono" id="canSoloFondo" title="Mostrar solo el fondo" aria-label="Mostrar solo el fondo">${icono('image')}</button><button class="can-btn" id="canGuardarOrden" hidden>${icono('check')} Guardar orden</button></div></header><div class="can-scroll can-hoja" id="canLetra"></div>${barraSeleccion}<div class="can-panel-acciones"><span class="can-ayuda" id="canLetraAyuda"></span></div></section></div>
  <div class="can-barra-estado"><div id="canEstado" class="can-estado" role="status" aria-live="polite"></div><div id="canRemotoEstado" class="can-remoto"></div></div>`;
  $('canVistaCancionero').onclick=()=>cambiarVistaMesa('cancionero');$('canVistaBiblia').onclick=abrirBiblia;$('canVistaContenido').onclick=()=>cambiarVistaMesa('contenido');
  $('canBuscar').oninput=e=>{if(vistaMesa==='biblia')pintarBuscadorLibros(e.target.value);else if(vistaMesa==='contenido'){contenidoConsulta=e.target.value;pintarCatalogo();}else{consulta=normalizar(e.target.value);pintarCatalogo();$('canLista').parentElement.scrollTop=0;}};
  $('canBuscar').onkeydown=e=>{if(vistaMesa==='biblia'&&e.key==='Enter'){e.preventDefault();abrirCitaMesa(e.target.value);}if(e.key==='Escape')$('canLibrosLista').hidden=true;};
  $('canCapituloMesa').onchange=e=>cargarCapituloMesa(datosBiblia.libro,Number(e.target.value));
  $('canVersiculoMesa').onchange=e=>{const n=Number(e.target.value);if(n)$('canLetra')?.querySelector('[data-versiculo="'+n+'"]')?.scrollIntoView({block:'start'});};
  $('canBuscar').onfocus=e=>{if(vistaMesa==='biblia'){e.target.select();pintarBuscadorLibros('');}};
  root.querySelectorAll('[data-version-mesa]').forEach(b=>b.onclick=()=>{versionBibliaMesa=b.dataset.versionMesa;cargarCapituloMesa(datosBiblia.libro,datosBiblia.capitulo);});
  $('canAgregarLetra')?.addEventListener('click',()=>abrirImportacion());$('canArchivos').onclick=abrirArchivos;$('canDescargas').onclick=()=>abrirDescargas();$('canControlarPC')?.addEventListener('click',elegirPC);
  $('canHoy').onclick=()=>{cargarListasCanciones();if(archivadas){archivadas=false;seleccion.clear();}modoHoy=!modoHoy;pintarCatalogo();};$('canArchivo').onclick=()=>{archivadas=!archivadas;modoHoy=false;seleccion.clear();pintarCatalogo();};$('canTodas').onchange=e=>{for(const c of cancionesVisibles()){if(modoHoy&&!archivadas)cambiarHoy(c.id,e.target.checked);else e.target.checked?seleccion.add(c.id):seleccion.delete(c.id);}pintarCatalogo();};$('canBorrarSeleccion').onclick=borrarSeleccionadas;
  root.querySelectorAll('[data-modo]').forEach(b=>b.onclick=()=>{if(vistaMesa==='biblia'||documentoAbierto?.tipo==='biblia')return;modo=b.dataset.modo;unidadActual=-1;unidadesElegidas.clear();pintarLetra();pintarControles();});
  $('canVistaMenos').onclick=()=>{vistaLetra=Math.max(1,vistaLetra-1);pintarLetra();};
  $('canVistaMas').onclick=()=>{vistaLetra=Math.min(maxVistaLetra,vistaLetra+1);pintarLetra();};
  $('canAgruparRepeticiones').onclick=()=>{agruparRepeticiones=!agruparRepeticiones;unidadActual=-1;anclaUnidad=-1;unidadesElegidas.clear();pintarLetra();};
  $('canAnterior').onclick=()=>accionProyector('anterior');$('canSiguiente').onclick=()=>accionProyector('siguiente');
  for(const [id,campo,delta] of [['canMenos','tamano',-4],['canMas','tamano',4],['canLineaMenos','interlinea',-.05],['canLineaMas','interlinea',.05],['canPalabraMenos','espacio',-1],['canPalabraMas','espacio',1]])$(id).onclick=()=>cambiarEstilo(campo,(proyeccion?.[campo]??preferencias()[campo])+delta);
  for(const [id,campo]of [['canTamano','tamano'],['canInterlinea','interlinea'],['canEspacio','espacio']])$(id).onchange=e=>cambiarEstilo(campo,e.target.value);
  for(const [id,campo]of [['canColor','color'],['canEfectoColor','efectoColor']])$(id).oninput=e=>cambiarEstilo(campo,e.target.value);
  for(const [id,campo]of [['canNegrita','bold'],['canCursiva','italic'],['canSubrayado','under']])$(id).onclick=()=>cambiarEstilo(campo,!(proyeccion?.[campo]??preferencias()[campo]));
  $('canSinConexion').onclick=()=>window.vaSinConexion?.abrir();$('canFuentes').onclick=abrirFuentes;$('canAbrirSalida').onclick=abrirSalida;
  $('canSoloFondo').onclick=()=>{proyeccion.soloFondo=!proyeccion.soloFondo;actualizarProyeccion();};
  $('canComprimirLista').onclick=()=>{listadoComprimido=!listadoComprimido;try{localStorage.setItem('va_can_lista_comprimida',listadoComprimido?'1':'0');}catch{}pintarModoListado();pintarLetra();ajustarPreviewMesa();};

  $('canEfectoTipo').onclick=()=>{if(!proyeccion.efectoOpacidad)proyeccion.efectoOpacidad=.8;cambiarEstilo('efecto',proyeccion.efecto==='luz'?'wrapper':'luz');};$('canEfectoOpacidad').oninput=e=>cambiarEstilo('efectoOpacidad',Number(e.target.value)/100);
  $('canEditar').onclick=()=>{if(cancionAbierta&&documentoAbierto?.tipo==='cancion')solicitarEdicion(cancionAbierta);};$('canGuardarOrden').onclick=guardarOrdenCancion;
  let lectura=21;for(const [id,d]of [['canLecturaMenos',-2],['canLecturaMas',2]])$(id).onclick=()=>{lectura=limitar(lectura+d,12,42);$('canLetra').style.setProperty('--can-lectura',lectura+'px');if(documentoAbierto?.tipo==='cancion')pintarLetra();};
  root.onpointerdown=e=>{if(!e.target.closest('.can-busqueda-wrap'))$('canLibrosLista').hidden=true;};
  if(!proyeccion)nuevaProyeccion('cancion','',[]);
  montarColoresMesa();gestorFondos=montarFondosProyeccion($('canGaleriaFondosInline'),{worker:WORKER,admin:admin(),cuenta:{uid:window.__UID||'',api:window.__FB_API,db:window.__FB?.db,uidActual:()=>window.__UID},actual:()=>proyeccion?.fondo,obtenerSubidos:()=>videos,usar:async f=>{if(f&&sinRed()){try{await guardarRecursoLocal(f);}catch(e){aviso(e.message,true);return;}}proyeccion.fondo=f;actualizarProyeccion();if(f&&!sinRed())guardarRecursoLocal(f,t=>aviso(t)).then(()=>aviso('Fondo disponible sin conexión.')).catch(e=>aviso(e.message,true));},subir:subirFondoMesa,dialogo,velo:()=>proyeccion?.velo||0,ajustarVelo:v=>cambiarEstilo('velo',v)});
  observadorLetra?.disconnect();const hoja=$('canLetra');let medida='';observadorLetra=new ResizeObserver(()=>{const m=hoja.clientWidth+':'+hoja.clientHeight+':'+window.matchMedia('(max-width:800px)').matches;if(m===medida)return;medida=m;if(hoja.clientWidth&&hoja.clientHeight&&documentoAbierto?.tipo==='cancion')requestAnimationFrame(()=>{if($('canLetra')===hoja)pintarLetra();});});observadorLetra.observe(hoja);
  new ResizeObserver(ajustarPreviewMesa).observe(root.querySelector('.can-preview-marco'));new ResizeObserver(ajustarBarraAcciones).observe(root.querySelector('.can-controles'));pintarModoListado();pintarVistaMesa();pintarCatalogo();pintarLetra();pintarControles();
}
function ajustarBarraAcciones(){const barra=root?.querySelector('.can-barra-estilo'),fila=barra?.querySelector('.can-estilo-fila');if(!barra||!fila||!barra.clientWidth)return;fila.style.zoom='';barra.classList.remove('can-compacta');const estilo=getComputedStyle(barra),ancho=barra.clientWidth-parseFloat(estilo.paddingLeft)-parseFloat(estilo.paddingRight);if(fila.getBoundingClientRect().width>ancho)barra.classList.add('can-compacta');const disponible=barra.clientWidth-parseFloat(getComputedStyle(barra).paddingLeft)-parseFloat(getComputedStyle(barra).paddingRight),natural=fila.getBoundingClientRect().width;if(natural>disponible)fila.style.zoom=String(Math.max(1,disponible-2)/natural);}
function ajustarPreviewMesa(){const marco=root?.querySelector('.can-preview-marco'),escena=$('canEscenaPreview');if(!marco||!escena)return;const ancho=Math.max(1,Math.min(marco.clientWidth,marco.clientHeight*16/9));escena.style.width=ancho+'px';escena.style.height=ancho*9/16+'px';if(proyeccion)ajustarEscena(escena,proyeccion);}
function montarColoresMesa(){for(const [id,campo]of [['canColorHost','color'],['canEfectoColorHost','efectoColor']]){const host=$(id);montarOpcionesColorEditor(host,()=>({titulo:campo==='color'?'Color de letra':proyeccion?.efecto==='luz'?'Color de iluminación':'Color de wrapper',fondo:proyeccion?.fondo?.tipo==='imagen'?proyeccion.fondo.url:'',tomarColor:src=>window.bibliaAbrirCuentagotasWrapper?.(host,src)}));}window.initPickrEnHosts?.('#canColorHost,#canEfectoColorHost');for(const [id,campo]of [['canColorHost','color'],['canEfectoColorHost','efectoColor']]){const host=$(id),pickr=host?._pickr;if(!pickr||host.dataset.canColorVivo)return;host.dataset.canColorVivo='1';let inicio;pickr.on('show',()=>{inicio=proyeccion?.[campo];host._canPickrAbierto=true;});pickr.on('change',color=>{if(host._canPickrAbierto&&color)cambiarEstilo(campo,color.toHEXA().toString().slice(0,7));});pickr.on('hide',()=>host._canPickrAbierto=false);pickr.on('cancel',()=>{if(inicio)cambiarEstilo(campo,inicio);});}}
async function subirFondoMesa(file){if(!admin())throw Error('Solo los administradores pueden guardar fondos.');const {subirArchivoR2}=await archivosApp(),r=await subirArchivoR2(file,'cancionero/fondos',Date.now()+'_'+nombreArchivo(file.name));await guardarRegistro('can_fondo_'+crypto.randomUUID().replace(/-/g,''),{tipo:'cancionero-fondo',rama:'cancionero',titulo:file.name.replace(/\.[^.]+$/,''),url:r.url,medio:/^video\//.test(file.type)||/\.(mp4|webm)$/i.test(file.name)?'video':'imagen',archivada:false});}
function pintarVistaMesa(){if(!root)return;const biblia=vistaMesa==='biblia',esContenido=vistaMesa==='contenido';root.dataset.vista=vistaMesa;$('canVistaCancionero').setAttribute('aria-pressed',String(!biblia&&!esContenido));$('canVistaContenido').setAttribute('aria-pressed',String(esContenido));$('canVistaBiblia').setAttribute('aria-pressed',String(biblia));$('canVersionesMesa').hidden=!biblia;$('canCitaControles').hidden=!biblia;if(biblia&&datosBiblia){$('canCapituloMesa').innerHTML=Array.from({length:datosBiblia.libros.find(l=>l.nombre===datosBiblia.libro)?.capitulos||1},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+'</option>').join('');$('canCapituloMesa').value=String(datosBiblia.capitulo);$('canVersiculoMesa').innerHTML='<option value="0">Todos</option>'+datosBiblia.filas.map(v=>'<option value="'+v.numero+'">'+v.numero+'</option>').join('');}for(const id of ['canAgregarLetra','canArchivos','canDescargas','canArchivo','canHoy','canSeleccionCatalogo','canFiltroCategorias'])if($(id))$(id).hidden=biblia||esContenido;$('canCatalogoTitulo').textContent=esContenido?'Videos':biblia?'Capítulos':archivadas?'Papelera':'Canciones';$('canBuscar').placeholder=esContenido?'Buscar video o clasificación…':biblia?'Buscar libro o pegar cita…':'Buscar título o letra…';$('canBuscar').setAttribute('aria-label',esContenido?'Buscar videos':biblia?'Buscar libro o cita bíblica':'Buscar canciones');$('canBuscar').value=esContenido?contenidoConsulta:biblia?(datosBiblia?datosBiblia.libro+' '+datosBiblia.capitulo:''):consulta;root.querySelectorAll('[data-version-mesa]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.versionMesa===versionBibliaMesa)));}
async function cambiarVistaMesa(vista){
  if(vistaMesa==='contenido'&&vista!=='contenido'&&proyeccion?.tipo==='contenido'){
    proyeccion.negro=true;proyeccion.reproduciendo=false;actualizarProyeccion();
    proyeccion=contenidoEstadoAnterior||{...preferencias(),token:proyeccion.token,tipo:'cancion',titulo:'',bloques:[],pantallas:[],indice:0,negro:true};proyeccion.negro=true;contenidoEstadoAnterior=null;actualizarProyeccion();
  }
  vistaMesa=vista;if(vista==='contenido'){++revisionBibliaMesa;++revisionAbrirCancion;$('canLibrosLista').hidden=true;documentoAbierto=null;unidadActual=-1;unidadesElegidas.clear();pintarVistaMesa();pintarCatalogo();pintarLetra();void actualizarLocalesContenido();return;}$('canLibrosLista').hidden=true;if(vista==='biblia'){if(!datosBiblia){datosBiblia=await window.vaDatosBibliaProyeccion();versionBibliaMesa=datosBiblia.version||'RV1960';}await cargarCapituloMesa(datosBiblia.libro,datosBiblia.capitulo);return;}if(cancionAbierta)await abrirCancion(cancionAbierta);else{documentoAbierto=null;pintarVistaMesa();pintarCatalogo();pintarLetra();pintarControles();}}
async function cargarCapituloMesa(libro,capitulo,versiculo=0){try{const revision=++revisionBibliaMesa,datos=await window.vaDatosBibliaProyeccion({libro,capitulo});if(revision!==revisionBibliaMesa)return;datosBiblia=datos;vistaMesa='biblia';const versiones=versionBibliaMesa==='ambas'?['RV1960','NTV']:[versionBibliaMesa];documentoAbierto={tipo:'biblia',titulo:datos.libro+' '+datos.capitulo,version:versionBibliaMesa,biblia:{libro:datos.libro,capitulo:datos.capitulo},bloques:datos.filas.map(v=>({numero:v.numero,rotulo:datos.libro+' '+datos.capitulo+':'+v.numero,columnas:versiones.map(etiqueta=>({etiqueta,texto:v[etiqueta]||''}))}))};unidadActual=-1;unidadesElegidas.clear();pintarVistaMesa();pintarCatalogo();pintarLetra();pintarControles();if(versiculo)requestAnimationFrame(()=>{$('canVersiculoMesa').value=String(versiculo);const verso=$('canLetra').querySelector('[data-versiculo="'+versiculo+'"]');verso?.scrollIntoView({block:'start'});verso?.querySelector('button')?.focus({preventScroll:true});});}catch(e){aviso(e.message,true);}}
function pintarBuscadorLibros(valor){const lista=$('canLibrosLista'),q=normalizar(valor),entrada=/^\d+(?::\d+)?$/.test(valor.trim())&&datosBiblia?datosBiblia.libro+' '+valor.trim():valor;lista.hidden=false;const cita=window.vaInterpretarCitaBiblia?.(entrada);lista.innerHTML=(cita?.existe?`<button data-cita-biblia role="option">${h(cita.libro+' '+cita.capitulo+(cita.versiculo?':'+cita.versiculo:''))}</button>`:'')+(datosBiblia?.libros||[]).filter(l=>!q||normalizar(l.nombre).includes(q)).map(l=>`<button role="option" data-libro-mesa="${h(l.nombre)}">${h(l.nombre)}</button>`).join('');lista.querySelector('[data-cita-biblia]')?.addEventListener('click',()=>abrirCitaMesa(valor));lista.querySelectorAll('[data-libro-mesa]').forEach(b=>b.onclick=()=>{lista.hidden=true;cargarCapituloMesa(b.dataset.libroMesa,1);});}
async function abrirCitaMesa(valor){let entrada=valor.trim();if(/^\d+(?::\d+(?:-\d+)?)?$/.test(entrada)&&datosBiblia)entrada=datosBiblia.libro+' '+entrada;let cita=window.vaInterpretarCitaBiblia?.(entrada);if(!cita?.existe)cita=window.vaInterpretarCitaBiblia?.(entrada+' 1');if(!cita?.existe)return aviso('Elegí un libro de la lista o pegá una cita, por ejemplo Salmos 103:2.',true);$('canLibrosLista').hidden=true;await cargarCapituloMesa(cita.libro,cita.capitulo,cita.versiculo);}

function fechaListaHoy(d=new Date()){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function cargarListasCanciones(){
  const uid=window.__UID||'',dia=uid?'va_can_hoy_'+uid+'_'+fechaListaHoy():'',orden=uid?'va_can_orden_canciones_'+uid:'';
  const leer=k=>{try{const a=JSON.parse(localStorage.getItem(k)||'[]');return Array.isArray(a)?[...new Set(a.filter(x=>typeof x==='string'))]:[];}catch{return [];}};
  if(dia!==claveHoy){claveHoy=dia;hoyIds=dia?leer(dia):[];modoHoy=false;}
  if(orden!==claveOrdenCanciones){claveOrdenCanciones=orden;ordenCanciones=orden?leer(orden):[];}
}
function guardarListasCanciones(){try{if(claveHoy)localStorage.setItem(claveHoy,JSON.stringify(hoyIds));if(claveOrdenCanciones)localStorage.setItem(claveOrdenCanciones,JSON.stringify(ordenCanciones));}catch{}}
export function ordenarListaCanciones(lista,orden=[]){const pos=new Map(orden.map((id,i)=>[id,i]));return lista.map((c,i)=>({c,i})).sort((a,b)=>(pos.get(a.c.id)??orden.length+a.i)-(pos.get(b.c.id)??orden.length+b.i)).map(x=>x.c);}
export function moverIdCancion(orden,origen,destino,despues=false){
  if(origen===destino||!orden.includes(origen)||!orden.includes(destino))return [...orden];
  const nuevo=orden.filter(id=>id!==origen);nuevo.splice(nuevo.indexOf(destino)+(despues?1:0),0,origen);return nuevo;
}
function cancionesVisibles(){cargarListasCanciones();return ordenarListaCanciones(canciones.filter(c=>!!c.archivada===archivadas&&(!categoriaFiltro||c.categoriaCancion===categoriaFiltro)&&(!consulta||consulta.split(/\s+/).every(p=>normalizar(c.titulo+' '+c.letra+' '+archivosDe(c).map(a=>a.nombre).join(' ')).includes(p)))),ordenCanciones);}
export function gruposListaCanciones(visibles,todas,hoy,marcadas,mostrarMarcadas=true){
  const porId=new Map(todas.filter(c=>!c.archivada).map(c=>[c.id,c])),usados=new Set();
  const tomar=ids=>ids.flatMap(id=>{if(!porId.has(id)||usados.has(id))return [];usados.add(id);return [porId.get(id)];});
  const primera=tomar(hoy),segunda=mostrarMarcadas?tomar(marcadas):[];
  return {hoy:primera,marcadas:segunda,resto:visibles.filter(c=>!usados.has(c.id))};
}
function cambiarHoy(id,marcada){if(marcada){if(!hoyIds.includes(id))hoyIds.push(id);}else hoyIds=hoyIds.filter(x=>x!==id);guardarListasCanciones();}
function marcarCancion(id,marcada){if(modoHoy&&!archivadas)cambiarHoy(id,marcada);else marcada?seleccion.add(id):seleccion.delete(id);pintarCatalogo();}
function pintarSeleccionCatalogo(){
  const lista=cancionesVisibles(),hoy=modoHoy&&!archivadas,marcadas=canciones.filter(c=>!!c.archivada===archivadas&&(hoy?hoyIds.includes(c.id):seleccion.has(c.id))),marca=id=>hoy?hoyIds.includes(id):seleccion.has(id);
  $('canElegidas').textContent=marcadas.length?marcadas.length+(hoy?' para hoy':' marcadas'):hoy?'Elegí canciones':'';
  $('canTodas').checked=!!lista.length&&lista.every(c=>marca(c.id));$('canTodas').indeterminate=lista.some(c=>marca(c.id))&&!$('canTodas').checked;
  $('canBorrarSeleccion').hidden=hoy||!admin()||!marcadas.length;$('canBorrarSeleccion').innerHTML=icono(archivadas?'rotate-left':'trash-can');$('canBorrarSeleccion').setAttribute('aria-label',archivadas?'Restaurar seleccionadas':'Borrar seleccionadas');
  $('canLista').querySelectorAll('[data-elegir]').forEach(n=>n.checked=marca(n.dataset.elegir));
}

// Biblioteca de videos independiente: las referencias de Ediciones no se escriben de nuevo en Firebase.
export function videosDeEdiciones(datos){
  const salida={};
  for(const [id,d] of Object.entries(datos||{})){
    if(d?.tipo!=='edicion'||d.archivada)continue;
    for(const [pid,p] of Object.entries(d.paginas||{})){
      const url=p?.videoUrl||p?.mediaUrl||p?.imagenUrl;
      if(!url||!(p.videoUrl||String(p.mediaType||'').startsWith('video/')||/\.(mp4|webm|mov)(?:\?|$)/i.test(url)))continue;
      salida['can_ed_video_'+id+'_'+pid]={tipo:'cancionero-contenido',titulo:d.titulo||'Video de Ediciones',url,medio:'video',origenEdicion:true,ts:Number(d.ts||d.fecha||0)};
    }
  }
  return salida;
}
function categoriasContenido(){return contenidoConfig?.categorias||{};}
function categoriaDeVideo(c){return contenidoConfig?.asignaciones?.[c.id]??c.categoriaContenido??'';}
function nombreCategoriaVideo(c){return categoriasContenido()[categoriaDeVideo(c)]?.nombre||'Sin clasificación';}
function opcionesContenido(valor=''){return '<option value="">Sin clasificación</option>'+Object.entries(categoriasContenido()).filter(([id,c])=>!c.archivada||id===valor).map(([id,c])=>'<option value="'+h(id)+'" '+(id===valor?'selected':'')+'>'+h(c.nombre)+(c.archivada?' (archivada)':'')+'</option>').join('');}
async function guardarConfigContenido(categorias,asignaciones){
  if(!admin())throw Error('Solo administradores.');
  const datos=await guardarRegistro('can_config_contenido',{tipo:'cancionero-config-contenido',rama:'cancionero',categorias,asignaciones},contenidoConfig?Number(contenidoConfig.actualizado||contenidoConfig.ts):null);
  contenidoConfig={...datos,id:'can_config_contenido'};pintarCatalogo();pintarLetra();
}
async function crearCategoriaContenido(nombre){
  nombre=String(nombre||'').trim();if(!nombre)throw Error('Escribí el nombre de la clasificación.');
  if(Object.values(categoriasContenido()).some(c=>!c.archivada&&normalizar(c.nombre)===normalizar(nombre)))throw Error('Esa clasificación ya existe.');
  const id='cv_'+crypto.randomUUID().replace(/-/g,'');await guardarConfigContenido({...categoriasContenido(),[id]:{nombre}}, {...contenidoConfig?.asignaciones});return id;
}
function administrarContenido(alCerrar=()=>{}){
  if(!admin())return;
  const d=dialogo('canCategoriasVideo','Clasificaciones de videos','<div id="canCategoriasFilas"></div><label>Nueva clasificación <input id="canCategoriaNueva" maxlength="80"></label><button class="can-btn" id="canCategoriaAlta">Agregar</button><p id="canCategoriaEstado" role="status"></p>');
  const mostrar=()=>{const host=d.querySelector('#canCategoriasFilas');host.innerHTML=Object.entries(categoriasContenido()).map(([id,c])=>'<div class="can-video-cat-fila"><input maxlength="80" value="'+h(c.nombre)+'" aria-label="Nombre"><button class="can-btn" data-cat-guardar="'+h(id)+'">Guardar</button><button class="can-btn" data-cat-archivo="'+h(id)+'">'+(c.archivada?'Restaurar':'Archivar')+'</button></div>').join('');host.querySelectorAll('button').forEach(b=>b.onclick=async()=>{const id=b.dataset.catGuardar||b.dataset.catArchivo,c=categoriasContenido()[id],nombre=b.parentElement.querySelector('input').value.trim();if(!nombre)return;try{b.disabled=true;await guardarConfigContenido({...categoriasContenido(),[id]:{...c,nombre,archivada:b.dataset.catArchivo?!c.archivada:!!c.archivada}},{...contenidoConfig?.asignaciones});mostrar();}catch(e){d.querySelector('#canCategoriaEstado').textContent=e.message;}finally{b.disabled=false;}});};
  d.querySelector('#canCategoriaAlta').onclick=async()=>{try{await crearCategoriaContenido(d.querySelector('#canCategoriaNueva').value);d.querySelector('#canCategoriaNueva').value='';mostrar();}catch(e){d.querySelector('#canCategoriaEstado').textContent=e.message;}};mostrar();d.addEventListener('close',alCerrar,{once:true});d.showModal();
}
function videoDisponible(c){try{return contenidoLocales.has(urlRecursoLocal(c.url));}catch{return false;}}
async function actualizarLocalesContenido(){const uid=window.__UID;try{const lista=await recursosLocales();if(uid!==window.__UID)return;contenidoLocales=new Set(lista.map(r=>r.url));if(vistaMesa==='contenido'){pintarCatalogo();pintarLetra();}}catch(e){aviso(e.message,true);}}
function menuContenido(clases){
  const d=dialogo('canMenuVideos',clases?'Clasificaciones':'Ordenar videos','<div class="can-video-menu-lista"></div>',clases&&admin()?'<button class="can-btn can-principal" id="canAdministrarVideo">Administrar clasificaciones</button>':'');
  const items=clases?[['','Todas'],...Object.entries(categoriasContenido()).filter(([,c])=>!c.archivada).map(([id,c])=>[id,c.nombre])]:[['titulo','Por nombre'],['fecha','Más recientes'],['categoria','Por clasificación']];
  d.querySelector('.can-video-menu-lista').innerHTML=items.map(([id,nombre])=>'<button class="can-btn" data-opcion="'+h(id)+'" aria-pressed="'+String(id===(clases?contenidoCategoria:contenidoOrden))+'">'+h(nombre)+'</button>').join('');
  d.classList.add('can-video-menu-dialog');
  d.querySelectorAll('[data-opcion]').forEach(b=>b.onclick=()=>{if(clases)contenidoCategoria=b.dataset.opcion;else contenidoOrden=b.dataset.opcion;d.close();pintarCatalogo();});
  if($('canAdministrarVideo'))$('canAdministrarVideo').onclick=()=>{d.close();administrarContenido();};d.showModal();
}
function pintarCatalogoContenido(){
  const host=$('canLista');$('canCatalogoTitulo').textContent='Videos';
  const lista=contenidoLista.filter(c=>(!contenidoCategoria||categoriaDeVideo(c)===contenidoCategoria)&&(!contenidoConsulta||normalizar(c.titulo+' '+nombreCategoriaVideo(c)).includes(normalizar(contenidoConsulta))));
  lista.sort((a,b)=>contenidoOrden==='fecha'?Number(b.ts||0)-Number(a.ts||0):contenidoOrden==='categoria'?nombreCategoriaVideo(a).localeCompare(nombreCategoriaVideo(b),'es')||a.titulo.localeCompare(b.titulo,'es'):a.titulo.localeCompare(b.titulo,'es'));
  $('canCoincidencias').textContent=lista.length+' videos';
  host.innerHTML='<div class="can-video-herramientas">'+(admin()?'<button class="can-btn can-principal" id="canSubirVideo">+ Subir video</button><button class="can-btn" id="canCrearVideo" title="Crear video">'+icono('film')+'</button>':'')+'<button class="can-btn can-icono" id="canOrdenVideo" aria-label="Ordenar videos" title="Ordenar videos">'+icono('arrow-up-wide-short')+'</button><button class="can-btn can-icono" id="canFiltroVideo" aria-label="Clasificaciones" title="Clasificaciones">'+icono('list')+'</button></div>'+lista.map(c=>'<article class="can-contenido-fila"><button class="can-item" data-video-contenido="'+h(c.id)+'" aria-current="'+(contenidoActual?.id===c.id)+'"><strong>'+h(c.titulo)+'</strong><small>'+h(nombreCategoriaVideo(c))+' · '+(c.origenEdicion?'Ediciones · ':'')+(videoDisponible(c)?'Sin conexión':'En línea')+'</small></button></article>').join('')+(lista.length?'':'<div class="can-vacio">No hay videos para mostrar.</div>');
  $('canOrdenVideo').onclick=()=>menuContenido(false);$('canFiltroVideo').onclick=()=>menuContenido(true);
  if($('canSubirVideo'))$('canSubirVideo').onclick=()=>abrirSubidaContenido();if($('canCrearVideo'))$('canCrearVideo').onclick=async()=>{if(!admin())return;try{const {abrirEstudioVideo}=await import('./contenido-estudio.js?v=20261229-30');abrirEstudioVideo({dialogo,admin,subir:(file,nombre)=>abrirSubidaContenido(file,nombre)});}catch(e){aviso(e.message,true);}};
  host.querySelectorAll('[data-video-contenido]').forEach(b=>b.onclick=()=>{contenidoActual=contenidoLista.find(c=>c.id===b.dataset.videoContenido);pintarCatalogo();pintarLetra();});
}
function pintarDetalleContenido(){
  const host=$('canLetra');host.classList.remove('can-hoja-columnas','can-hoja-biblia','can-biblia-doble');$('canLetraTitulo').textContent=contenidoActual?.titulo||'Contenido';$('canGuardarOrden').hidden=true;$('canEditar').hidden=true;
  const c=contenidoActual;if(!c){host.innerHTML='<div class="can-vacio"><strong>Elegí un video</strong><p>Podés preparar los videos con internet para usarlos después sin conexión.</p></div>';return;}
  host.innerHTML='<div class="can-contenido-detalle"><h3>'+h(c.titulo)+'</h3><p>'+h(nombreCategoriaVideo(c))+'</p><small>'+(videoDisponible(c)?'Disponible sin conexión':'Todavía no descargado en esta PC')+'</small>'+(admin()?'<label>Clasificación <select id="canVideoCategoria">'+opcionesContenido(categoriaDeVideo(c))+'</select></label>':'')+'<button class="can-btn" id="canVideoDescargar">Descargar para usar sin conexión</button><button class="can-btn can-principal" id="canVideoProyectar">Preparar proyección</button><button class="can-btn" id="canVideoPausa">Reproducir / Pausar</button><button class="can-btn" id="canVideoReinicio">Reiniciar video</button><small>El sonido sale en la ventana de proyección. Si el navegador lo bloquea, tocá Reproducir en esa ventana.</small></div>';
  if($('canVideoCategoria'))$('canVideoCategoria').onchange=async e=>{try{await guardarConfigContenido({...categoriasContenido()},{...contenidoConfig?.asignaciones,[c.id]:e.target.value});}catch(err){aviso(err.message,true);pintarLetra();}};
  $('canVideoDescargar').onclick=async()=>{const b=$('canVideoDescargar');b.disabled=true;try{await guardarRecursoLocal({...c,tipo:'video'},t=>aviso(t));await actualizarLocalesContenido();aviso('Video disponible sin conexión.');}catch(e){aviso(e.message,true);}finally{b.disabled=false;}};
  $('canVideoProyectar').onclick=()=>{if(sinRed()&&!videoDisponible(c)){aviso('Descargá el video con internet primero.',true);return;}if(proyeccion?.tipo!=='contenido')contenidoEstadoAnterior=proyeccion?JSON.parse(JSON.stringify(proyeccion)):null;nuevaProyeccion('contenido',c.titulo,[]);Object.assign(proyeccion,{fondo:{tipo:'video',url:c.url},soloFondo:true,velo:0,reproduciendo:false,reinicioContenido:Date.now()});actualizarProyeccion();};
  $('canVideoPausa').onclick=()=>{if(proyeccion?.tipo!=='contenido'||proyeccion.fondo?.url!==c.url)return aviso('Prepará primero el video.',true);proyeccion.reproduciendo=!proyeccion.reproduciendo;actualizarProyeccion();};
  $('canVideoReinicio').onclick=()=>{if(proyeccion?.tipo==='contenido'&&proyeccion.fondo?.url===c.url){proyeccion.reinicioContenido=Date.now();actualizarProyeccion();}};
}
function selectorCategoriaContenido(host,valor='',onChange=()=>{}){
  let elegida=valor,abierto=false;
  host.classList.add('can-video-selector');
  host.innerHTML='<button type="button" class="can-btn can-video-cat-trigger" aria-expanded="false"></button><div class="can-video-cat-pop" hidden><div class="can-video-cat-opciones"></div>'+(admin()?'<footer><button type="button" class="can-btn can-video-administrar">'+icono('gear')+' Administrar</button></footer>':'')+'</div>';
  const trigger=host.querySelector('.can-video-cat-trigger'),pop=host.querySelector('.can-video-cat-pop'),lista=host.querySelector('.can-video-cat-opciones');
  const abrir=estado=>{abierto=estado;pop.hidden=!estado;trigger.setAttribute('aria-expanded',String(estado));};
  const pintar=()=>{trigger.innerHTML='<span>'+h(categoriasContenido()[elegida]?.nombre||'Sin clasificación')+'</span>'+icono('chevron-down');
    lista.innerHTML=[['','Sin clasificación'],...Object.entries(categoriasContenido()).filter(([id,c])=>!c.archivada||id===elegida).map(([id,c])=>[id,c.nombre])].map(([id,n])=>'<button type="button" class="can-btn" data-categoria="'+h(id)+'" aria-pressed="'+String(id===elegida)+'">'+h(n)+'</button>').join('');
    lista.querySelectorAll('button').forEach(btn=>btn.onclick=()=>{elegida=btn.dataset.categoria;abrir(false);pintar();onChange(elegida);});};
  trigger.onclick=()=>abrir(!abierto);
  host.querySelector('.can-video-administrar')?.addEventListener('click',()=>{abrir(false);administrarContenido(()=>{pintar();abrir(true);});});
  pintar();return {valor:()=>elegida};
}
function abrirSubidaContenido(archivoInicial=null,nombreInicial=''){
  if(!admin())return;
  const d=dialogo('canSubidaVideo','Subir video','<div class="can-video-form"><label class="can-video-campo" for="canVideoNombre">Nombre<input id="canVideoNombre" maxlength="150" placeholder="Nombre del video"></label><div class="can-video-campo"><span>Archivo de video</span><input type="file" id="canVideoArchivo" accept="video/mp4,video/webm,.mp4,.webm" hidden><label for="canVideoArchivo" class="can-btn can-video-file">'+icono('film')+' Elegir video</label><small id="canVideoArchivoNombre">Ningún archivo seleccionado · MP4 o WebM</small></div><div class="can-video-campo"><span>Clasificación</span><div id="canVideoCatSubida"></div></div><p role="status" id="canVideoSubidaEstado"></p></div>','<button type="button" class="can-btn" id="canVideoCancelar">Cancelar</button><button type="button" class="can-btn can-principal" id="canVideoSubir">'+icono('cloud-arrow-up')+' Subir video</button>');
  d.classList.add('can-video-form-dialog');
  const archivo=$('canVideoArchivo'),nombre=$('canVideoNombre'),estado=$('canVideoSubidaEstado'),boton=$('canVideoSubir');let archivoElegido=archivoInicial;
  const selector=selectorCategoriaContenido($('canVideoCatSubida'));
  nombre.value=nombreInicial||archivoInicial?.name?.replace(/\.[^.]+$/,'')||'';
  const mostrarArchivo=()=>{$('canVideoArchivoNombre').textContent=archivoElegido?archivoElegido.name+' · '+(archivoElegido.size/1048576).toFixed(1)+' MB':'Ningún archivo seleccionado · MP4 o WebM';};
  archivo.onchange=()=>{if(archivo.files[0])archivoElegido=archivo.files[0];if(!nombre.value)nombre.value=archivoElegido?.name.replace(/\.[^.]+$/,'')||'';mostrarArchivo();};mostrarArchivo();
  $('canVideoCancelar').onclick=()=>d.close();
  boton.onclick=async()=>{const file=archivoElegido;if(!file||!nombre.value.trim())return estado.textContent='Elegí un video y un nombre.';if(!/\.(mp4|webm)$/i.test(file.name)||sinRed())return estado.textContent='Usá MP4 o WebM con internet.';boton.disabled=true;const uid=window.__UID;try{estado.textContent='Subiendo video…';const {subirArchivoR2}=await archivosApp(),r=await subirArchivoR2(file,'cancionero/contenido',Date.now()+'_'+nombreArchivo(file.name));if(uid!==window.__UID||!admin())throw Error('La sesión cambió.');await guardarRegistro('can_contenido_'+crypto.randomUUID().replace(/-/g,''),{tipo:'cancionero-contenido',rama:'cancionero',titulo:nombre.value.trim(),url:r.url,medio:'video',categoriaContenido:selector.valor(),archivada:false});d.close();aviso('Video agregado a Contenido.');}catch(e){estado.textContent=e.message;}finally{boton.disabled=false;}};d.showModal();
}

function pintarCatalogo(){
  if(!$('canLista'))return;if(vistaMesa==='contenido'){pintarCatalogoContenido();return;}
  if(vistaMesa==='biblia'){
    const capitulos=datosBiblia?.resumenCapitulos||[];$('canCoincidencias').textContent=capitulos.length+' capítulos';$('canLista').innerHTML=capitulos.map(c=>`<article class="can-catalogo-item"><button class="can-item" data-capitulo-mesa="${c.numero}" aria-current="${c.numero===datosBiblia.capitulo}"><strong>${h(datosBiblia.libro+' '+c.numero)}</strong><small>${h(c[versionBibliaMesa==='NTV'?'NTV':'RV1960'])}</small></button></article>`).join('');$('canLista').querySelectorAll('[data-capitulo-mesa]').forEach(b=>b.onclick=()=>cargarCapituloMesa(datosBiblia.libro,Number(b.dataset.capituloMesa)));return;
  }
  const filtro=$('canFiltroCategorias');if(filtro){const izquierda=filtro.scrollLeft;filtro.innerHTML='<button data-categoria-cancion="" aria-pressed="'+String(!categoriaFiltro)+'">Todas</button>'+Object.values(catalogos.canciones).filter(t=>!t.archivada).map(t=>'<button data-categoria-cancion="'+h(t.id)+'" aria-pressed="'+String(categoriaFiltro===t.id)+'">'+h(t.nombre)+'</button>').join('');filtro.querySelectorAll('button').forEach(b=>b.onclick=()=>{categoriaFiltro=b.dataset.categoriaCancion;pintarCatalogo();});filtro.scrollLeft=izquierda;}
  const lista=cancionesVisibles(),papelera=canciones.filter(c=>c.archivada).length,modoSeleccionHoy=modoHoy&&!archivadas,host=$('canLista'),scroll=host.parentElement.scrollTop;
  const grupos=archivadas?{hoy:[],marcadas:[],resto:lista}:gruposListaCanciones(lista,canciones,hoyIds,[...seleccion],!modoSeleccionHoy);
  $('canCoincidencias').textContent=lista.length+' canciones';$('canCatalogoTitulo').textContent=archivadas?'Papelera':'Canciones';
  $('canHoy').textContent='HOY'+(grupos.hoy.length?' ('+grupos.hoy.length+')':'');$('canHoy').setAttribute('aria-pressed',String(modoSeleccionHoy));$('canHoy').title=modoSeleccionHoy?'Terminar selección de hoy':'Elegir canciones de hoy';
  $('canArchivo').innerHTML=icono(archivadas?'chevron-left':'box-archive');$('canArchivo').title=archivadas?'Volver a Canciones':'Papelera'+(papelera?' ('+papelera+')':'');$('canArchivo').setAttribute('aria-label',$('canArchivo').title);$('canArchivo').setAttribute('aria-pressed',String(archivadas));
  const fila=(c,zona,i)=>{const primero=primerRenglonCancion(c),marcada=modoSeleccionHoy?hoyIds.includes(c.id):seleccion.has(c.id);
    return `<article class="can-catalogo-item ${zona==='hoy'?'can-cancion-hoy':''}" data-fila-cancion="${h(c.id)}" data-zona-cancion="${zona}" ${archivadas?'':'draggable="true"'}><input class="can-marca-redonda" type="checkbox" data-elegir="${h(c.id)}" aria-label="${modoSeleccionHoy?'Elegir para hoy ':'Marcar '}${h(c.titulo)}" ${marcada?'checked':''}><button class="can-item" data-cancion="${h(c.id)}" aria-current="${c.id===cancionAbierta?.id}"><strong>${zona==='hoy'?'<span class="can-hoy-numero">'+(i+1)+'. </span>':''}${h(c.titulo)}</strong><small>${h(primero)}</small></button><div class="can-mini-acciones">${admin()?`<button data-editar="${h(c.id)}" aria-label="Editar ${h(c.titulo)}" title="Editar">${icono('pen')}</button>`:''}<button data-descargar="${h(c.id)}" aria-label="Descargar ${h(c.titulo)}" title="Descargar">${icono('download')}</button></div></article>`;};
  const seccion=(nombre,zona,items)=>items.length?'<div class="can-catalogo-grupo">'+h(nombre)+'</div>'+items.map((c,i)=>fila(c,zona,i)).join(''):'';
  host.innerHTML=seccion('Para hoy','hoy',grupos.hoy)+seccion('Marcadas','marcadas',grupos.marcadas)+(grupos.hoy.length||grupos.marcadas.length?seccion(consulta?'Coincidencias':'Resto de canciones','resto',grupos.resto):grupos.resto.map((c,i)=>fila(c,'resto',i)).join(''))||`<div class="can-vacio"><p>${consulta?'No hay coincidencias.':archivadas?'La papelera está vacía.':'Todavía no hay canciones. Usá Agregar letra.'}</p></div>`;
  if(consulta&&!grupos.resto.length&&(grupos.hoy.length||grupos.marcadas.length))host.insertAdjacentHTML('beforeend','<div class="can-catalogo-grupo">No hay otras coincidencias</div>');
  host.querySelectorAll('[data-cancion]').forEach(b=>b.onclick=()=>abrirCancion(canciones.find(c=>c.id===b.dataset.cancion)));host.querySelectorAll('[data-descargar]').forEach(b=>b.onclick=()=>abrirDescargas([canciones.find(c=>c.id===b.dataset.descargar)]));host.querySelectorAll('[data-editar]').forEach(b=>b.onclick=()=>solicitarEdicion(canciones.find(c=>c.id===b.dataset.editar)));host.querySelectorAll('[data-elegir]').forEach(b=>b.onchange=()=>marcarCancion(b.dataset.elegir,b.checked));
  let arrastre=null;
  host.querySelectorAll('[draggable=true]').forEach(n=>{
    n.ondragstart=ev=>{if(ev.target.closest('input,.can-mini-acciones')){ev.preventDefault();return;}arrastre={id:n.dataset.filaCancion,zona:n.dataset.zonaCancion};ev.dataTransfer.setData('text/plain',arrastre.id);ev.dataTransfer.effectAllowed='move';n.classList.add('can-cancion-arrastre');};
    const compatible=()=>arrastre&&arrastre.id!==n.dataset.filaCancion&&(arrastre.zona==='hoy')===(n.dataset.zonaCancion==='hoy');
    n.ondragover=ev=>{if(!compatible())return;ev.preventDefault();ev.dataTransfer.dropEffect='move';n.classList.add('can-cancion-destino');};
    n.ondragleave=()=>n.classList.remove('can-cancion-destino');
    n.ondragend=()=>{arrastre=null;host.querySelectorAll('.can-cancion-arrastre,.can-cancion-destino').forEach(x=>x.classList.remove('can-cancion-arrastre','can-cancion-destino'));};
    n.ondrop=ev=>{if(!compatible())return;ev.preventDefault();const destino=n.dataset.filaCancion,despues=ev.clientY>n.getBoundingClientRect().top+n.offsetHeight/2;
      if(arrastre.zona==='hoy')hoyIds=moverIdCancion(hoyIds,arrastre.id,destino,despues);else{const completa=ordenarListaCanciones(canciones.filter(c=>!c.archivada),ordenCanciones).map(c=>c.id);ordenCanciones=moverIdCancion(completa,arrastre.id,destino,despues);}
      arrastre=null;guardarListasCanciones();pintarCatalogo();
    };
  });
  pintarSeleccionCatalogo();host.parentElement.scrollTop=scroll;
}
function primerRenglonCancion(c){const bloques=bloquesCancion(c),texto=bloques.find(b=>!/^intro/i.test(normalizar(b.rotulo)))?.texto||bloques[0]?.texto||'';return texto.split('\n').find(l=>l.trim()&&normalizar(l)!==normalizar(c.titulo))||texto.split('\n').find(l=>l.trim())||'';}
async function borrarSeleccionadas(){
  if(!admin())return;const elegidas=canciones.filter(c=>seleccion.has(c.id)&&!!c.archivada===archivadas);if(!elegidas.length)return;const restaurar=archivadas,verbo=restaurar?'Restaurar':'Borrar';
  if(!confirm(verbo+' '+elegidas.length+' '+(elegidas.length===1?'canción':'canciones')+' seleccionadas:\n\n'+elegidas.map(c=>'• '+c.titulo).join('\n')+(restaurar?'':'\n\nSe conservarán en Papelera. Los archivos originales se mantienen.')))return;
  const boton=$('canBorrarSeleccion');boton.disabled=true;try{for(const c of elegidas){await guardarRegistro(c.id,{archivada:!restaurar},Number(c.actualizado||c.ts));seleccion.delete(c.id);if(!restaurar&&cancionAbierta?.id===c.id){cancionAbierta=null;documentoAbierto=null;}}pintarCatalogo();pintarLetra();toast(elegidas.length+' '+(restaurar?'restauradas.':'enviadas a Papelera.'));}catch(e){aviso(e.message,true);}finally{boton.disabled=false;}
}

function solicitarEdicion(c){if(c&&admin()&&confirm('¿Querés editar «'+c.titulo+'»?'))abrirEditor(c);}
async function borrarCancion(c){
  if(!c||!admin())return;const restaurar=!!c.archivada;
  if(!confirm(restaurar?'¿Restaurar «'+c.titulo+'»?':'¿Borrar «'+c.titulo+'» del cancionero? Podés recuperarla desde la papelera.'))return;
  try{await guardarRegistro(c.id,{archivada:!restaurar},Number(c.actualizado||c.ts));seleccion.delete(c.id);if(!restaurar&&cancionAbierta?.id===c.id){cancionAbierta=null;documentoAbierto=null;pintarLetra();}pintarCatalogo();toast(restaurar?'Canción restaurada.':'Canción enviada a la papelera.');}catch(e){aviso(e.message,true);}
}

async function abrirCancion(c){
  if(!c)return;const revision=++revisionAbrirCancion;if(!c.clasificacionLetra&&archivosDe(c).length){aviso('Recuperando las marcas de comentarios del original…');try{const marcas=await prepararModeloOriginal(c);if(revision!==revisionAbrirCancion)return;c={...c,...marcas};}catch{aviso('Podés revisar los comentarios desde Editar.',true);}}vistaMesa='cancionero';if(cancionAbierta?.id!==c.id){vistaLetra=1;claseLocalizada='';$('canLetra')?.scrollTo({left:0,top:0});}cancionAbierta=c;documentoAbierto={tipo:'cancion',titulo:c.titulo,bloques:bloquesVistaCancion(c).map(b=>({...b,columnas:[{etiqueta:'',texto:b.texto}]}))};
  unidadActual=-1;unidadesElegidas.clear();pintarVistaMesa();pintarCatalogo();pintarLetra();pintarControles();
}

export function construirUnidades(bloques,forma='parrafo'){
  const lista=[];
  bloques.forEach((b,bi)=>{
    if(forma==='parrafo'){lista.push({bloque:bi,columna:-1,rotulo:b.rotulo,columnas:b.columnas.map(c=>({...c}))});return;}
    b.columnas.forEach((c,ci)=>{
      c.texto.split('\n').forEach((linea,li)=>{const partes=forma==='palabra'?linea.split(/\s+/).filter(Boolean):(linea.trim()?[linea]:[]);partes.forEach(texto=>lista.push({bloque:bi,columna:ci,linea:li,rotulo:b.rotulo,columnas:[{etiqueta:c.etiqueta,texto}]}));});
    });
  });
  return lista;
}
export function dividirUnidadesParaProyeccion(bloques,forma,estilo,medir){
  return construirUnidades(bloques,forma).flatMap((u,base)=>{const partes=paginarPantallas([{rotulo:u.rotulo,columnas:u.columnas}],estilo.tamano||72,medir,estilo);return partes.map((p,parte)=>({...u,base,parte,partes:partes.length,clave:base+':'+parte,columnas:partes.length===1?u.columnas:p.columnas}));});
}
function unidadesEnMesa(bloques){if(documentoAbierto?.tipo==='biblia')return construirUnidades(bloques,'parrafo').map((u,i)=>({...u,base:i,parte:0,partes:1,clave:i+':0'}));const estilo={...(proyeccion||preferencias()),tipo:documentoAbierto?.tipo||'cancion',titulo:documentoAbierto?.titulo||''},ctx=document.createElement('canvas').getContext('2d');ctx.font=`${estilo.italic?'italic ':''}${estilo.bold?700:400} ${estilo.tamano}px ${estilo.fuente}`;return dividirUnidadesParaProyeccion(bloques,modo==='libre'?'renglon':modo,estilo,t=>ctx.measureText(t).width);}
// La disposición solo afecta la mesa de lectura; no altera el texto ni la proyección.
function actualizarVistaLetra(host){
  if(!host?.classList.contains('can-hoja-columnas')||!host.clientWidth||!host.clientHeight)return;
  const nodos=[...host.querySelectorAll('.can-bloque')];if(!nodos.length)return;
  const viejo=host.querySelector('.can-columna-letra:last-child'),scroll=viejo?.scrollTop??host.scrollTop,activo=document.activeElement;
  const fisico=Math.max(1,Math.floor((host.clientWidth+4)/149));
  // Cada bloque es una unidad indivisible en la mesa. Medir con el ancho real.
  const crear=()=>{const col=document.createElement('div');col.className='can-columna-letra';return col;};
  const montar=n=>{
    const cols=Array.from({length:n},crear);host.style.setProperty('--can-columnas-lectura',String(n));host.replaceChildren(...cols);
    let i=0;
    for(const nodo of nodos){
      let col=cols[i];col.append(nodo);
      if(i<n-1&&col.scrollHeight>col.clientHeight){
        if(col.children.length===1){ // El bloque por sí solo no cabe: no dejar una columna vacía.
          cols[n-1].append(nodo);i=n-1;
        }else{cols[++i].append(nodo);if(i<n-1&&cols[i].scrollHeight>cols[i].clientHeight){cols[n-1].append(nodo);i=n-1;}}
      }
    }
    return cols;
  };
  const limite=Math.min(fisico,nodos.length);
  maxVistaLetra=1;
  // El máximo depende de los bloques que realmente caben sin desbordar.
  for(let n=2;n<=limite;n++){const cols=montar(n);if(cols.every(c=>c.children.length))maxVistaLetra=n;}
  vistaLetra=Math.max(1,Math.min(vistaLetra,maxVistaLetra));
  let cols=montar(vistaLetra);
  while(vistaLetra>1&&cols.some(c=>!c.children.length)){vistaLetra--;cols=montar(vistaLetra);}
  cols.at(-1).scrollTop=scroll;
  if(activo&&host.contains(activo)&&document.activeElement!==activo)activo.focus({preventScroll:true});
  $('canVistaNumero').textContent=String(vistaLetra);$('canVistaMenos').disabled=vistaLetra===1;$('canVistaMas').disabled=vistaLetra>=maxVistaLetra;
}
function pintarClasesRapidas(host,bloques){
  const barra=$('canClasesRapidas');if(!barra)return;barra.hidden=!bloques.length;
  const grupos=new Map();
  bloques.forEach((b,i)=>{const clave=b.tipoId||normalizar(b.rotulo);if(!grupos.has(clave))grupos.set(clave,{nombre:b.rotulo,indices:[]});grupos.get(clave).indices.push(i);});
  barra.innerHTML=[...grupos].map(([k,g])=>`<button type="button" data-clase-rapida="${h(k)}" aria-pressed="${k===claseLocalizada}">${h(g.nombre)}</button>`).join('');
  const marcar=()=>{host.querySelectorAll('[data-bloque]').forEach(b=>b.classList.toggle('can-clase-localizada',!!claseLocalizada&&!!grupos.get(claseLocalizada)?.indices.includes(Number(b.dataset.bloque))));barra.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.claseRapida===claseLocalizada)));};
  barra.querySelectorAll('button').forEach(b=>b.onclick=()=>{const k=b.dataset.claseRapida;claseLocalizada=claseLocalizada===k?'':k;marcar();if(claseLocalizada){const n=host.querySelector('[data-bloque="'+grupos.get(k).indices[0]+'"]');if(n)n.scrollIntoView({block:'nearest',inline:'nearest',behavior:'smooth'});}});
  marcar();
}
// En Biblia una unidad de lectura equivale siempre a un versículo completo.
function pintarVersiculosMesa(host,bloques){
  const versiones=bloques[0]?.columnas.map(c=>c.etiqueta)||[];
  const doble=versiones.length===2;
  host.classList.add('can-hoja-biblia');host.classList.toggle('can-biblia-doble',doble);
  const encabezado=doble?'<div class="can-biblia-versiones"><span aria-hidden="true"></span>'+versiones.map(v=>'<strong>'+h(v)+'</strong>').join('')+'</div>':'';
  host.innerHTML=encabezado+bloques.map((b,i)=>
    `<section class="can-verso-fila" data-bloque="${i}" data-versiculo="${h(b.numero)}"><button type="button" class="can-unidad can-verso-unidad" data-unidad="${i}" aria-label="${h(b.rotulo)}" aria-pressed="${unidadesElegidas.has(i)}"><span class="can-numero-versiculo">${h(b.numero)}</span>${b.columnas.map(c=>`<span class="can-verso-texto" data-version="${h(c.etiqueta)}">${h(c.texto)}</span>`).join('')}</button></section>`
  ).join('');
  host.querySelectorAll('[data-unidad]').forEach(b=>b.onclick=e=>elegirUnidad(Number(b.dataset.unidad),e));
  host.onpointerup=null;
}
function pintarLetra(){
  const host=$('canLetra');if(!host)return;if(vistaMesa==='contenido'){pintarDetalleContenido();return;}const scroll=host.querySelector('.can-columna-letra:last-child')?.scrollTop??host.scrollTop,esCancion=documentoAbierto?.tipo==='cancion',multiple=esCancion;
  host.classList.toggle('can-hoja-columnas',esCancion);host.classList.remove('can-hoja-biblia','can-biblia-doble');host.style.removeProperty('column-count');host.style.removeProperty('column-width');
  if($('canClasesRapidas'))$('canClasesRapidas').hidden=true;$('canAgruparRepeticiones')?.setAttribute('aria-pressed',String(agruparRepeticiones));
  const enBiblia=vistaMesa==='biblia'||documentoAbierto?.tipo==='biblia',grupo=root.querySelector('.can-disposicion-letra');if(grupo)grupo.hidden=enBiblia;root.querySelectorAll('[data-modo]').forEach(b=>{b.hidden=enBiblia&&b.dataset.modo!=='parrafo';if(b.dataset.modo==='parrafo')b.textContent=enBiblia?'Versículo':'Párrafo';b.setAttribute('aria-pressed',String(b.dataset.modo===(enBiblia?'parrafo':modo)));});
  if(!documentoAbierto){$('canEditar').disabled=true;$('canLetraTitulo').textContent=vistaMesa==='biblia'?'Versículos':'Letra completa';$('canGuardarOrden').hidden=true;host.innerHTML='<div class="can-vacio"><strong>'+ (vistaMesa==='biblia'?'Elegí un capítulo':'Elegí una canción')+'</strong><p>El texto se abre completo acá.</p></div>';return;}
  $('canLetraTitulo').textContent=documentoAbierto.titulo;$('canEditar').hidden=!admin()||documentoAbierto.tipo!=='cancion';$('canEditar').disabled=!cancionAbierta;$('canGuardarOrden').hidden=!admin()||!cancionAbierta||!ordenLocal.has(cancionAbierta.id)||documentoAbierto.tipo!=='cancion';
  if(documentoAbierto.tipo==='cancion'&&cancionAbierta)documentoAbierto.bloques=bloquesVistaCancion(cancionAbierta).map(b=>({...b,columnas:[{etiqueta:'',texto:b.texto}]}));
  const claves=new Set([...unidadesElegidas].map(i=>unidades[i]?.clave)),claveActual=unidades[unidadActual]?.clave,bloques=documentoAbierto.bloques;unidades=unidadesEnMesa(bloques);unidadesElegidas=new Set(unidades.flatMap((u,i)=>claves.has(u.clave)?[i]:[]));unidadActual=unidades.findIndex(u=>u.clave===claveActual);
  $('canLetraAyuda').textContent=enBiblia?'Seleccioná un versículo completo. Ctrl + clic para seleccionar varios.':modo==='libre'?'Seleccioná palabras o renglones con el mouse o el dedo.':'Solo la última columna se desplaza. Ctrl+Z deshace el orden.';
  if(!bloques.length){host.innerHTML='<div class="can-vacio"><strong>Falta preparar la letra</strong><p>El archivo original está disponible en Originales.</p></div>';return;}
  if(documentoAbierto.tipo==='biblia'){pintarVersiculosMesa(host,bloques);host.scrollTop=scroll;pintarMarca();return;}

  const htmlBloques=bloques.map((b,bi)=>{
    const indices=unidades.flatMap((u,i)=>u.bloque===bi?[i]:[]),esBiblia=documentoAbierto.tipo==='biblia',mover=admin()&&!esBiblia;
    const cabecera=esBiblia?'':`<header class="can-bloque-head"><span>${h(b.rotulo)}${b.cantidadRepeticiones>1?` <b class="can-repeticion-marca" title="Repetir ${b.cantidadRepeticiones} veces">${'/'.repeat(b.cantidadRepeticiones)}</b>`:''}</span>${mover?`<span title="Arrastrar bloque">${icono('grip-vertical')}</span><button data-mover="${bi}" data-delta="-1" aria-label="Subir ${h(b.rotulo)}">${icono('chevron-up')}</button><button data-mover="${bi}" data-delta="1" aria-label="Bajar ${h(b.rotulo)}">${icono('chevron-down')}</button>`:''}</header>`;
    const contenidoUnidad=(i,clase='')=>`<button type="button" class="can-unidad ${clase}" data-unidad="${i}" aria-pressed="${unidadesElegidas.has(i)}">${unidades[i].partes>1&&unidades[i].parte?'<small class="can-continuacion">Continuación</small>':''}${unidades[i].columnas.map(c=>`${c.etiqueta?`<span class="can-rotulo-version">${h(c.etiqueta)}</span><br>`:''}${h(c.texto)}`).join('<br><br>')}</button>`;
    let cuerpo='';if(modo==='libre')cuerpo=b.columnas.map((c,ci)=>`${c.etiqueta?`<div class="can-rotulo-version">${h(c.etiqueta)}</div>`:''}<div class="can-libres" data-libre-bloque="${bi}" data-libre-col="${ci}">${h(c.texto)}</div>`).join('');
    else if(modo==='parrafo')cuerpo=indices.map(i=>contenidoUnidad(i,'can-parrafo')).join('');
    else cuerpo=b.columnas.map((c,ci)=>`${c.etiqueta?`<div class="can-rotulo-version">${h(c.etiqueta)}</div>`:''}<div class="${modo==='palabra'?'can-palabras':''}">${indices.filter(i=>unidades[i].columna===ci).map((i,n,col)=>`${modo==='palabra'&&n&&unidades[i].linea!==unidades[col[n-1]].linea?'<br>':''}${contenidoUnidad(i,modo==='renglon'?'can-renglon':'')}`).join(modo==='palabra'?' ':'')}</div>`).join('');
    return `<section class="can-bloque ${esBiblia?'can-versiculo':''}" data-bloque="${bi}" ${esBiblia?`data-versiculo="${b.numero}"`:''} ${mover?'draggable="true"':''}>${cabecera}${esBiblia?`<span class="can-numero-versiculo">${b.numero}</span>`:''}<div class="can-bloque-textos">${cuerpo}</div></section>`;
  });
  host.innerHTML=htmlBloques.join('');
  host.querySelectorAll('[data-unidad]').forEach(b=>b.onclick=e=>{if(Date.now()<(root.__canFinArrastre||0))return;elegirUnidad(Number(b.dataset.unidad),e);});host.querySelectorAll('[data-mover]').forEach(b=>b.onclick=()=>moverBloque(Number(b.dataset.mover),Number(b.dataset.delta)));
  host.querySelectorAll('[draggable=true]').forEach(b=>{b.ondragstart=e=>{if((!multiple&&e.target.closest('button'))||modo==='libre'){e.preventDefault();return;}e.dataTransfer.setData('text/can-bloque',b.dataset.bloque);e.dataTransfer.effectAllowed='move';b.classList.add('can-arrastrando');};b.ondragend=()=>{root.__canFinArrastre=Date.now()+150;host.querySelectorAll('.can-arrastrando,.can-destino').forEach(n=>n.classList.remove('can-arrastrando','can-destino'));};b.ondragover=e=>{if(e.dataTransfer.types.includes('text/can-bloque')){e.preventDefault();b.classList.add('can-destino');}};b.ondragleave=()=>b.classList.remove('can-destino');b.ondrop=e=>{e.preventDefault();const i=Number(e.dataTransfer.getData('text/can-bloque')),j=Number(b.dataset.bloque);if(Number.isInteger(i)&&i!==j)moverBloque(i,j-i);};});
  host.onpointerup=()=>{if(modo!=='libre')return;requestAnimationFrame(()=>{const seleccionDOM=window.getSelection();if(!seleccionDOM?.rangeCount||!seleccionDOM.toString().trim())return;const rango=seleccionDOM.getRangeAt(0),columnas=new Map();let primero=null;host.querySelectorAll('[data-libre-bloque]').forEach(n=>{n.classList.remove('can-libre-elegido');if(!rango.intersectsNode(n))return;const parcial=rango.cloneRange();if(!n.contains(rango.startContainer))parcial.setStart(n,0);if(!n.contains(rango.endContainer))parcial.setEnd(n,n.childNodes.length);const texto=parcial.toString().trim();if(!texto)return;const bi=Number(n.dataset.libreBloque),ci=Number(n.dataset.libreCol),b=bloques[bi],etiqueta=b.columnas[ci].etiqueta;primero??={bi,ci,b};n.classList.add('can-libre-elegido');if(!columnas.has(etiqueta))columnas.set(etiqueta,[]);columnas.get(etiqueta).push(texto);});if(!primero)return;unidadesElegidas.clear();unidadActual=unidades.findIndex(u=>u.bloque===primero.bi&&u.columna===primero.ci);mostrarSeleccion([{rotulo:primero.b.rotulo,columnas:[...columnas].map(([etiqueta,textos])=>({etiqueta,texto:textos.join('\n\n')}))}]);});};
  pintarMarca();pintarClasesRapidas(host,bloques);pintarFragmentosSeleccion();const ultima=host.querySelector('.can-columna-letra:last-child');if(ultima)ultima.scrollTop=scroll;
}
function pintarFragmentosSeleccion(){
  const host=$('canLetra');$('canSeleccionLarga')?.remove();if(documentoAbierto?.tipo==='biblia')return;if(!documentoAbierto||!proyeccion||proyeccion.pantallas.length<2||proyeccion.documento?.titulo!==documentoAbierto.titulo){if(host)actualizarVistaLetra(host);return;}
  const bloque=$('canLetra')?.querySelector('[data-bloque="'+(unidades[unidadActual]?.bloque||0)+'"] .can-bloque-textos');if(!bloque){if(host)actualizarVistaLetra(host);return;}const cont=document.createElement('div');cont.id='canSeleccionLarga';cont.className='can-seleccion-larga';cont.innerHTML='<small>Selección para proyectar</small>'+proyeccion.pantallas.map((p,i)=>`<button class="can-unidad can-parrafo" data-fragmento-seleccion="${i}" aria-pressed="${i===proyeccion.indice}">${p.columnas.map(c=>h(c.texto)).join('<br><br>')}</button>`).join('');bloque.appendChild(cont);cont.querySelectorAll('[data-fragmento-seleccion]').forEach(b=>b.onclick=()=>{proyeccion.indice=Number(b.dataset.fragmentoSeleccion);actualizarProyeccion();});if(host)actualizarVistaLetra(host);
}

function moverBloque(i,delta){
  if(!admin()||!cancionAbierta)return;
  const originales=bloquesCancion(cancionAbierta),bloques=agruparBloquesRepetidos(originales,agruparRepeticiones),j=i+delta;if(i<0||i>=bloques.length||j<0||j>=bloques.length)return;
  const historia=historialOrden.get(cancionAbierta.id)||[];historia.push(JSON.parse(JSON.stringify(originales)));if(historia.length>40)historia.shift();historialOrden.set(cancionAbierta.id,historia);
  const [b]=bloques.splice(i,1);bloques.splice(j,0,b);ordenLocal.set(cancionAbierta.id,bloques.flatMap(b=>b.originales));unidadActual=-1;unidadesElegidas.clear();pintarLetra();
}
async function guardarOrdenCancion(){
  const c=cancionAbierta;if(!c||!admin()||!ordenLocal.has(c.id))return;
  const bloques=ordenLocal.get(c.id).map(b=>({...b}));
  try{const respaldo=await preguntarRespaldo(c);if(respaldo===null)return;await guardarRegistro(c.id,datosConRespaldo(c,{ordenProyeccion:bloques.map(b=>b.id),clasificacionProyeccion:modeloDeCancion(cancionParaProyeccion(c),catalogos),proyeccionPersonalizada:true},respaldo),Number(c.actualizado||c.ts));ordenLocal.delete(c.id);pintarLetra();toast('Orden de bloques guardado.');}
  catch(e){aviso(e.message,true);}
}
function elegirUnidad(i,event={}){
  if(!unidades[i])return;
  if(event.shiftKey&&anclaUnidad>=0){unidadesElegidas.clear();for(let n=Math.min(i,anclaUnidad);n<=Math.max(i,anclaUnidad);n++)unidadesElegidas.add(n);}
  else if(event.ctrlKey||event.metaKey){unidadesElegidas.has(i)?unidadesElegidas.delete(i):unidadesElegidas.add(i);anclaUnidad=i;}
  else{unidadesElegidas=new Set([i]);anclaUnidad=i;}
  unidadActual=i;if(!unidadesElegidas.size){pintarMarca();return;}
  const elegidas=[...unidadesElegidas].sort((a,b)=>a-b).map(n=>unidades[n]);
  const columnas=new Map();
  for(const u of elegidas)for(const c of u.columnas){const k=c.etiqueta||'';if(!columnas.has(k))columnas.set(k,[]);columnas.get(k).push(c.texto);}
  const biblia=documentoAbierto?.tipo==='biblia',unidor=biblia?'\n':modo==='palabra'?' ':modo==='renglon'?'\n':'\n\n';
  const numeros=biblia?elegidas.map(u=>documentoAbierto.bloques[u.bloque].numero):[];
  const rotulo=biblia?documentoAbierto.titulo+':'+numeros.join(', '):elegidas[0].rotulo;
  mostrarSeleccion([{rotulo,columnas:[...columnas].map(([etiqueta,textos])=>({etiqueta,texto:textos.join(unidor)}))}]);pintarMarca();
}
function pintarMarca(){
  $('canLetra')?.querySelectorAll('[data-unidad]').forEach(b=>b.setAttribute('aria-pressed',String(unidadesElegidas.has(Number(b.dataset.unidad)))));
}
function mostrarSeleccion(bloques){
  const d=documentoAbierto;if(!d)return;
  nuevaProyeccion(d.tipo,d.titulo,bloques);proyeccion.cancionId=d.tipo==='cancion'?cancionAbierta?.id||'':'';
  proyeccion.documento=JSON.parse(JSON.stringify(d));proyeccion.version=d.version||'';proyeccion.biblia=d.biblia||null;proyeccion.unidad=unidadActual;proyeccion.modo=d.tipo==='biblia'?'parrafo':modo;
  actualizarProyeccion();
}
function tecladoMesa(e){
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!e.target.closest('input,textarea,select,[contenteditable=true]')){if(deshacerOrden()){e.preventDefault();return;}}
  if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest('input,textarea,select,[contenteditable=true]'))return;
  if(['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].includes(e.key)){e.preventDefault();accionProyector(e.key==='ArrowRight'||e.key==='ArrowDown'?'siguiente':'anterior');}
}
export function lineasProyeccion(texto,ancho,medir){
  const resultado=[];
  for(const original of String(texto||'').split('\n')){
    if(!original.trim()){resultado.push('');continue;}
    const inicio=resultado.length;let linea='';for(const palabra of original.trim().split(/\s+/)){
      if(medir(linea?linea+' '+palabra:palabra)<=ancho){linea=linea?linea+' '+palabra:palabra;continue;}
      if(linea){resultado.push(linea);linea='';}
      if(medir(palabra)<=ancho){linea=palabra;continue;}
      for(const letra of palabra){if(linea&&medir(linea+letra)>ancho){resultado.push(linea);linea='';}linea+=letra;}
    }if(linea)resultado.push(linea);
    // Evitar una última palabra aislada si cabe con palabras del renglón anterior.
    if(resultado.length-inicio>1){const ultimo=resultado.length-1,anterior=resultado[ultimo-1].split(' ');if(!resultado[ultimo].includes(' ')&&anterior.length>=3){while(anterior.length>2&&medir(anterior.at(-1)+' '+resultado[ultimo])<=ancho){resultado[ultimo]=anterior.pop()+' '+resultado[ultimo];if(medir(resultado[ultimo])>=medir(anterior.join(' ')))break;}resultado[ultimo-1]=anterior.join(' ');}}
  }return resultado;
}
export function paginarPantallas(bloques,tamano=72,medir,opciones={}){
  const pantallas=[];
  bloques.forEach((b,origen)=>{
    // Reservar también la cita, la versión y el título al agrandar la letra.
    let alto=756;
    if(opciones.tipo==='biblia')alto-=tamano*.494+43;
    else if(opciones.titulo)alto-=lineasProyeccion(opciones.titulo,1400,t=>medir(t)*.28).length*tamano*.364+43;
    if(b.columnas.some(c=>c.etiqueta))alto-=tamano*.735;
    const renglones=Math.max(1,Math.floor(Math.min(630,alto-12)/(tamano*(opciones.interlinea||1.2))));
    const ancho=(b.columnas.length>1?650:1400)-(opciones.efecto==='wrapper'&&opciones.efectoOpacidad?tamano*.5:0);
    const columnas=b.columnas.map(c=>({...c,lineas:lineasProyeccion(c.texto,ancho,t=>medir(t)+(t.split(' ').length-1)*(opciones.espacio||0))}));
    const total=Math.max(1,...columnas.map(c=>Math.ceil(c.lineas.length/renglones)));
    for(let p=0;p<total;p++)pantallas.push({origen,fragmento:p,paginas:total,rotulo:b.rotulo,columnas:columnas.map(c=>({etiqueta:c.etiqueta,texto:c.lineas.slice(p*renglones,(p+1)*renglones).join('\n')}))});
  });return pantallas;
}
function preferencias(){
  let p={};try{p=JSON.parse(localStorage.getItem('va_can_proyeccion_v8')||'{}');}catch{}
  return {tamano:72,fuente:fuentesEditorImagen[0].css,interlinea:1.2,espacio:0,bold:true,italic:false,under:false,color:'#ffffff',velo:.5,fondo:null,efecto:'wrapper',efectoColor:'#000000',efectoOpacidad:0,...p};
}
function nuevaProyeccion(tipo,titulo,bloques){
  const previa=proyeccion||preferencias();
  proyeccion={...previa,token:previa.token||crypto.randomUUID(),tipo,titulo,bloques,pantallas:[],indice:0,negro:false,soloFondo:false};
  conectarCanalSalida();
  if(tipo==='contenido')proyeccion.pantallas=[{columnas:[]}];else repaginar();
}
function conectarCanalSalida(){
  if(!proyeccion||canalToken===proyeccion.token)return;
  canal?.close();canal=null;canalToken=proyeccion.token;
  if(typeof BroadcastChannel==='function'){canal=new BroadcastChannel('va-proyeccion-'+canalToken);canal.onmessage=e=>recibirControl(e.data);}
}
function repaginar(conservar=false){
  if(!proyeccion||proyeccion.tipo==='contenido')return;const anterior=proyeccion.pantallas[proyeccion.indice];
  const c=document.createElement('canvas'),ctx=c.getContext('2d');ctx.font=`${proyeccion.italic?'italic ':''}${proyeccion.bold?700:400} ${proyeccion.tamano}px ${proyeccion.fuente}`;
  proyeccion.pantallas=paginarPantallas(proyeccion.bloques,proyeccion.tamano,t=>ctx.measureText(t).width,proyeccion);
  proyeccion.indice=conservar&&anterior?Math.min(anterior.fragmento,Math.max(0,proyeccion.pantallas.length-1)):0;
}
export function escenaHTML(id){return `<div id="${id}" class="can-escena"><video class="can-fondo-video" muted loop playsinline preload="metadata" aria-hidden="true"></video><img class="can-fondo-imagen" alt="" hidden><div class="can-velo"></div><div class="can-contenido"><header class="can-cita"></header><div class="can-columnas"></div><footer class="can-pie"></footer></div></div>`;}
export function pintarEscena(escena,estado){
  if(!escena||!estado)return;
  const p=estado.pantallas?.[estado.indice],f=estado.fondo||{},video=escena.querySelector('video'),img=escena.querySelector('img');
  const esContenidoVideo=estado.tipo==='contenido';escena.dataset.contenido=String(esContenidoVideo);
  if(esContenidoVideo){
    const url=urlMedioR2(urlSegura(f.url)),salida=escena.id==='canSalidaEscena';
    escena.dataset.negro=String(!!estado.negro);escena.dataset.soloFondo='true';img.hidden=true;video.hidden=false;video.loop=false;video.muted=!salida;video.controls=salida;video.removeAttribute('poster');
    if(video.dataset.url!==url){video.src=url;video.dataset.url=url;video.load();}
    if(video.dataset.reinicio!==String(estado.reinicioContenido||0)){video.dataset.reinicio=String(estado.reinicioContenido||0);try{video.currentTime=0;}catch{}}
    if(estado.reproduciendo&&!estado.negro)video.play().catch(()=>{});else video.pause();return;
  }
  video.loop=true;video.controls=false;delete video.dataset.reinicio;
  const esVideo=f.tipo==='video'||(!f.tipo&&/\.mp4(?:\?|$)/i.test(f.url||'')),url=esVideo?urlMedioR2(urlSegura(f.url)):urlSegura(f.url);
  escena.dataset.soloFondo=String(!!estado.soloFondo);escena.dataset.negro=String(!!estado.negro);escena.dataset.indice=String(estado.indice||0);
  if(esVideo&&url){
    img.hidden=true;video.hidden=false;if(video.dataset.url!==url){video.src=url;video.poster=urlSegura(f.poster);video.dataset.url=url;video.load();}
    video.muted=true;if(!estado.negro)video.play().catch(()=>{});else video.pause();
  }else{video.pause();video.hidden=true;if(video.dataset.url){video.removeAttribute('src');video.load();delete video.dataset.url;}img.hidden=!url;if(url&&img.getAttribute('src')!==url)img.src=url;}
  escena.querySelector('.can-velo').style.opacity=String(estado.velo);
  escena.querySelector('.can-cita').innerHTML=estado.tipo==='biblia'&&p?.rotulo?'<span class="can-texto-pantalla">'+h(p.rotulo)+'</span>':'';
  const columnas=escena.querySelector('.can-columnas');columnas.style.setProperty('--can-cols',String(p?.columnas?.length||1));columnas.classList.toggle('can-columnas-biblia-doble',estado.tipo==='biblia'&&p?.columnas?.length===2);
  columnas.innerHTML=(p?.columnas||[]).map(c=>`<section class="can-columna"><p><span class="can-texto-pantalla">${h(c.texto||'')}</span></p>${c.etiqueta?`<footer class="can-version"><span class="can-texto-pantalla">${h(c.etiqueta)}</span></footer>`:''}</section>`).join('');
  const contenido=escena.querySelector('.can-contenido');Object.assign(contenido.style,{fontFamily:estado.fuente,color:estado.color,fontWeight:estado.bold?'700':'400',fontStyle:estado.italic?'italic':'normal',textDecoration:estado.under?'underline':'none'});
  columnas.querySelectorAll('p').forEach(n=>{n.style.lineHeight=estado.interlinea;n.style.wordSpacing=((estado.espacio||0)/(estado.tamano||72))+'em';n.style.textShadow='0 .025em .06em #000c';});
  escena.querySelector('.can-pie').innerHTML=estado.tipo!=='biblia'&&estado.titulo?'<span class="can-texto-pantalla">'+h(estado.titulo)+'</span>':'';ajustarEscena(escena,estado);
}
function luzProyeccion(color,op,escala){
  const s=Math.max(.02,escala),rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)),rgba=a=>'rgba('+rgb.join(',')+','+Math.min(1,a)+')';
  return [sombraIluminacionTexto({color,opacidad:Math.min(1,op*1.25)},s*1.65),`0 0 ${s*25}px ${rgba(op)}`,`0 0 ${s*48}px ${rgba(op*.9)}`,`0 0 ${s*72}px ${rgba(op*.55)}`].join(',');
}
export function ajustarEscena(escena,estado){if(!escena)return;const r=escena.getBoundingClientRect(),escala=Math.min(r.width/1600,r.height/900);escena.querySelector('.can-contenido').style.fontSize=(estado.tamano*escala)+'px';const color=/^#[\da-f]{6}$/i.test(estado.efectoColor||'')?estado.efectoColor:'#000000',rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)),op=limitar(estado.efectoOpacidad||0,0,1);escena.querySelectorAll('.can-texto-pantalla').forEach(n=>{n.style.backgroundColor=estado.efecto==='wrapper'&&op?'rgba('+rgb.join(',')+','+op+')':'transparent';n.style.padding=estado.efecto==='wrapper'&&op?'.06em .18em':'0';n.style.textShadow=estado.efecto==='luz'&&op?luzProyeccion(color,op,escala*(estado.tamano/72)*(n.closest('.can-cita')?.38:n.closest('.can-version')?.30:n.closest('.can-pie')?.28:1)):'0 .025em .06em #000c';});}
function pintarControles(){
  if(!root||!proyeccion||!$('canVelo'))return;if(vistaMesa==='contenido'){ $('canEstadoSalida').textContent=ventanaSalida&&!ventanaSalida.closed?'Proyectando':'Salida cerrada';return;}root.querySelectorAll('[data-modo]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.modo===(documentoAbierto?.tipo==='biblia'||vistaMesa==='biblia'?'parrafo':modo))));
  for(const [id,campo]of [['canTamano','tamano'],['canInterlinea','interlinea'],['canEspacio','espacio'],['canColor','color'],['canEfectoColor','efectoColor']])if($(id))$(id).value=campo==='interlinea'?String(interlineadoCorto(proyeccion[campo])):proyeccion[campo];
  for(const [id,campo]of [['canNegrita','bold'],['canCursiva','italic'],['canSubrayado','under']])$(id)?.setAttribute('aria-pressed',String(!!proyeccion[campo]));
  for(const [id,campo]of [['canColorHost','color'],['canEfectoColorHost','efectoColor']]){const host=$(id);if(host){host.style.setProperty('--pickr-color',proyeccion[campo]);host.style.background=proyeccion[campo];if(!host._canPickrAbierto)host._pickr?.setColor(proyeccion[campo],true);}}
  $('canSoloFondo')?.setAttribute('aria-pressed',String(!!proyeccion.soloFondo));if($('canSoloFondo')){$('canSoloFondo').title=proyeccion.soloFondo?'Volver a mostrar la letra':'Mostrar solo el fondo';$('canSoloFondo').setAttribute('aria-label',$('canSoloFondo').title);}
  actualizarBotonLuzWrapper($('canEfectoTipo'),proyeccion.efecto==='luz');$('canEfectoOpacidad').value=Math.round((proyeccion.efectoOpacidad||0)*100);$('canVelo').value=Math.round(proyeccion.velo*100);$('canEstadoSalida').textContent=remoto&&!remoto.host?'Controlando PC':ventanaSalida&&!ventanaSalida.closed?'Proyectando':'Salida cerrada';pintarMarca();pintarFragmentosSeleccion();gestorFondos?.marcar();pintarRemoto();
}

export function interlineadoCorto(valor){return Math.round(limitar(valor,.9,2.4)*20)/20;}
function cambiarEstilo(campo,valor){
  if(!proyeccion)nuevaProyeccion('cancion','',[]);
  const rangos={tamano:[18,160],interlinea:[.9,2.4],espacio:[0,35],velo:[0,.9],efectoOpacidad:[0,1]};
  if(rangos[campo])valor=limitar(valor,...rangos[campo]);
  if(campo==='interlinea')valor=interlineadoCorto(valor);
  proyeccion[campo]=valor;if(['tamano','interlinea','espacio','fuente','bold','italic','efecto','efectoOpacidad'].includes(campo))repaginar(true);if(['tamano','interlinea','espacio','fuente','bold','italic','efecto','efectoOpacidad'].includes(campo))pintarLetra();actualizarProyeccion();
  if(['fuente','bold','italic'].includes(campo)&&document.fonts){
    const fuente=`${proyeccion.italic?'italic ':''}${proyeccion.bold?700:400} ${proyeccion.tamano}px ${proyeccion.fuente}`;
    document.fonts.load(fuente).then(()=>{if(proyeccion&&`${proyeccion.italic?'italic ':''}${proyeccion.bold?700:400} ${proyeccion.tamano}px ${proyeccion.fuente}`===fuente){repaginar(true);pintarLetra();actualizarProyeccion();}}).catch(()=>{});
  }
}
function actualizarProyeccion(){
  if(!proyeccion)return;pintarEscena($('canEscenaPreview'),proyeccion);pintarControles();enviarSalida();if(proyeccion.tipo==='contenido')return;programarRemoto();
  try{const p={};for(const k of ['tamano','fuente','interlinea','espacio','bold','italic','under','color','velo','fondo','efecto','efectoColor','efectoOpacidad'])p[k]=proyeccion[k];localStorage.setItem('va_can_proyeccion_v8',JSON.stringify(p));}catch{}
}
function accionProyector(accion){
  if(!proyeccion)return;if(proyeccion.tipo==='contenido'&&accion!=='negro')return;
  if(accion==='negro'){proyeccion.negro=!proyeccion.negro;actualizarProyeccion();return;}
  if(accion==='siguiente'&&proyeccion.indice<proyeccion.pantallas.length-1){proyeccion.indice++;actualizarProyeccion();return;}
  if(accion==='anterior'&&proyeccion.indice>0){proyeccion.indice--;actualizarProyeccion();return;}
  const delta=accion==='siguiente'?1:-1,i=unidadActual<0?(delta>0?0:unidades.length-1):unidadActual+delta;
  if(i>=0&&i<unidades.length){elegirUnidad(i);$('canLetra')?.querySelector(`[data-unidad="${i}"]`)?.scrollIntoView({block:'nearest',inline:'nearest'});}
}
function estadoSalida(){return proyeccion?JSON.parse(JSON.stringify(proyeccion)):null;}
function enviarSalida(){const estado=estadoSalida();if(!estado)return;conectarCanalSalida();const m={can:'estado',token:estado.token,id:clienteRemoto+'-'+(++seq),estado};canal?.postMessage(m);try{ventanaSalida?.postMessage(m,location.origin);}catch{}}
function recibirControl(m){if(!proyeccion||m?.token!==proyeccion.token)return;if(m.can==='listo')enviarSalida();if(m.can==='fondo-error')aviso('No se pudo cargar el fondo. El texto sigue disponible sobre fondo liso.',true);}
window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===ventanaSalida)recibirControl(e.data);});
function abrirSalida(){
  if(remoto&&!remoto.host)return toast('La salida se abre en la PC vinculada.');
  if(!proyeccion?.pantallas.length)return toast('Elegí primero el texto que querés proyectar.');
  const url=new URL('proyeccion.html',RAIZ);url.searchParams.set('salida',proyeccion.token);
  if(!ventanaSalida||ventanaSalida.closed)ventanaSalida=window.open(url.href,'vida-proyeccion-'+proyeccion.token,'popup,width=1280,height=760');
  if(!ventanaSalida)return aviso('Permití la ventana emergente para abrir la proyección.',true);
  enviarSalida();pintarControles();if(proyeccion.tipo==='contenido'){proyeccion.reproduciendo=true;proyeccion.negro=false;actualizarProyeccion();return;}if(puedeControlar()&&!sinRed()&&window.__VA_DB_CONECTADA__!==false)mostrarQRControl();else if(sinRed())aviso('Proyectando sin conexión en esta PC.');
}
async function mostrarQRControl(){
  const d=dialogo('canQRControl','Controlar desde el teléfono',`<div class="can-qr-contenido"><canvas id="canQRCanvas" aria-label="QR para controlar la proyección" hidden></canvas><p id="canQREstado" role="status">Preparando el QR…</p><a id="canQREnlace" hidden target="_blank" rel="noopener">Abrir control del teléfono</a><p class="can-ayuda">Escaneá con el celular usando la misma cuenta. Solo verás la letra grande y Anterior / Siguiente.</p></div>`,`<button class="can-btn" data-solo-pc>Seguir solo desde la PC</button>`);d.querySelector('[data-solo-pc]').onclick=()=>d.close();d.showModal();
  try{
    const sesion=await activarSesionRemota();if(!d.open)return;
    const url=new URL('telefono.html',RAIZ);url.hash=new URLSearchParams({pc:sesion.id,cuenta:window.__UID}).toString();
    if(!tareas.has('qr'))tareas.set('qr',new Promise((resolve,reject)=>{if(window.QRCode)return resolve();const script=document.createElement('script');script.src=new URL('vendor/qrcode.min.js',RAIZ);script.onload=()=>resolve();script.onerror=()=>{tareas.delete('qr');reject(Error('No se pudo abrir el QR. Podés usar el enlace.'));};document.head.appendChild(script);}));
    $('canQREnlace').href=url.href;$('canQREnlace').hidden=false;
    await tareas.get('qr');if(!d.open)return;await window.QRCode.toCanvas($('canQRCanvas'),url.href,{width:280,margin:4,errorCorrectionLevel:'M',color:{dark:'#19334d',light:'#ffffff'}});$('canQRCanvas').hidden=false;$('canQREstado').textContent='';
  }catch(e){if(d.open)$('canQREstado').textContent=e.message;}
}
async function terminarProyeccion(){
  if(remoto&&!remoto.host&&!confirm('¿Terminar la proyección en la PC?'))return;
  if(remoto)await cerrarSesionRemota();
  if(proyeccion){proyeccion.negro=true;enviarSalida();pintarEscena($('canEscenaPreview'),proyeccion);}
  try{ventanaSalida?.close();}catch{}ventanaSalida=null;pintarControles();
}
function iniciarSalida(token){
  estilos();document.body.className='can-salida';document.body.innerHTML=escenaHTML('canSalidaEscena')+'<div id="canBienvenida" class="can-bienvenida">Esperando el texto de la vista previa…</div>';
  const escena=$('canSalidaEscena');let estado=null,ultimo='',conexion=null;
  if(typeof BroadcastChannel==='function')conexion=new BroadcastChannel('va-proyeccion-'+token);
  const recibir=m=>{if(m?.can!=='estado'||m.token!==token||m.id===ultimo)return;ultimo=m.id;estado=m.estado;$('canBienvenida').textContent='';document.title=(estado.titulo||'Vida Abundante')+' · Proyección';pintarEscena(escena,estado);document.fonts.ready.then(()=>pintarEscena(escena,estado));};
  if(conexion)conexion.onmessage=e=>recibir(e.data);
  window.addEventListener('message',e=>{if(e.origin===location.origin&&(!window.opener||e.source===window.opener))recibir(e.data);});
  new ResizeObserver(()=>{if(estado)ajustarEscena(escena,estado);}).observe(escena);
  escena.querySelector('video').onerror=()=>{try{window.opener?.postMessage({can:'fondo-error',token},location.origin);}catch{}};
  const listo=()=>{const m={can:'listo',token};conexion?.postMessage(m);try{window.opener?.postMessage(m,location.origin);}catch{}};listo();const t=setInterval(()=>{if(estado)clearInterval(t);else listo();},600);setTimeout(()=>clearInterval(t),15000);
  window.addEventListener('beforeunload',()=>{clearInterval(t);conexion?.close();});
}

function abrirFuentes(){
  if($('canFuentesDialogo')?.open){$('canFuentesDialogo').close();return;}
  const d=dialogo('canFuentesDialogo','Fuentes',`<div class="can-fonts">${fuentesEditorImagen.map((f,i)=>`<button class="can-btn" data-fuente="${i}" style="font-family:${h(f.css)}" aria-pressed="${proyeccion?.fuente===f.css}">${h(f.nombre)}</button>`).join('')}</div>`);
  d.querySelectorAll('[data-fuente]').forEach(b=>b.onclick=async()=>{
    const f=fuentesEditorImagen[Number(b.dataset.fuente)];try{await document.fonts.load(`${proyeccion?.bold?700:400} 72px ${f.css}`);}catch{}
    cambiarEstilo('fuente',f.css);d.querySelectorAll('[data-fuente]').forEach(n=>n.setAttribute('aria-pressed',String(n===b)));
  });d.classList.add('can-fuentes-flotante');d.show();
}
function abrirFondos(){gestorFondos?.abrirFiltros();}
async function prepararCorreccion(c,progreso,cache=null){
  const originales=archivosDe(c),archivo=originales.find(a=>a.tipo==='pdf'&&a.paginas?.length)||originales.find(a=>a.tipo==='imagen')||originales.find(a=>a.tipo==='pdf')||originales[0];
  if(!archivo)throw Error('Esta canción no tiene un original guardado. Podés corregirla en la hoja de texto.');
  const clave=archivo.url;let paginas;
  if(!cache)paginas=await leerPaginasArchivo(archivo,progreso);
  else if(cache.has(clave))paginas=await cache.get(clave);
  else{const {paginas:hojas,...completo}=archivo;cache.set(clave,leerPaginasArchivo(completo,progreso).catch(e=>{cache.delete(clave);throw e;}));paginas=await cache.get(clave);}
  let elegidas=archivo.paginas?.length?paginas.filter(p=>archivo.paginas.includes(p.pagina)):paginas;
  if(elegidas.length>1&&!archivo.paginas?.length){
    const mismo=p=>normalizar(p.titulo)===normalizar(tituloVisible(c));const encontrada=elegidas.filter(mismo);
    if(encontrada.length===1)elegidas=encontrada;
    else throw Error('El original contiene varias canciones. Usá «Preparar canciones» para separarlas por hoja; esta ficha se conserva.');
  }
  if(!elegidas.length)throw Error('No encontré la hoja original de esta canción.');
  const modelo=unirModelos(elegidas.map(p=>p.clasificacionLetra||modeloDesdeTexto(p.letra,catalogos)));return {titulo:elegidas[0].titulo,letra:letraDesdeModelo(modelo,catalogos),clasificacionLetra:modelo,tituloSeparado:true,lecturaLimpia:10};
}
async function guardarCatalogo(rama,tipo){
  if(!admin())throw Error('Solo el administrador puede administrar clasificaciones.');
  const actuales=catalogosCancionero(catalogoConfig||{});actuales[rama][tipo.id]={...(actuales[rama][tipo.id]||{}),...tipo};
  const datos=await guardarRegistro('can_config_clasificaciones',{tipo:'cancionero-config',rama:'cancionero',catalogos:actuales},catalogoConfig?Number(catalogoConfig.actualizado||catalogoConfig.ts):null);
  catalogoConfig={...datos,id:'can_config_clasificaciones'};catalogos=catalogosCancionero(datos);document.querySelectorAll('.can-selector-categoria').forEach(select=>{const valor=select.value,tmp=document.createElement('div');tmp.innerHTML=selectorCategoriaHTML(valor,catalogos);select.innerHTML=tmp.querySelector('select').innerHTML;select.value=valor;});pintarCatalogo();pintarLetra();return datos;
}
function claveLectura(c){return [window.__UID||'',c.id||'',c.actualizado||c.ts||0].join('_');}
async function prepararModeloOriginal(c){
  if(c.clasificacionLetra)return {};const clave=claveLectura(c);if(lecturasPreparadas.has(clave))return lecturasPreparadas.get(clave);
  try{const guardado=JSON.parse(localStorage.getItem('va_can_marcas_'+clave)||'null');if(guardado?.clasificacionLetra?.texto){lecturasPreparadas.set(clave,guardado);return guardado;}}catch{}
  if(!archivosDe(c).length)return {};
  if(sinRed())return {clasificacionLetra:modeloDeCancion(c,catalogos)};
  const uid=window.__UID,original=await prepararCorreccion(c,()=>{},archivosPreparados);if(window.__UID!==uid||!puedeLeer())return {};
  const modelo=trasladarComentarios(modeloDeCancion(c,catalogos),original.clasificacionLetra,catalogos),datos={clasificacionLetra:modelo};lecturasPreparadas.set(clave,datos);try{localStorage.setItem('va_can_marcas_'+clave,JSON.stringify(datos));}catch{}return datos;
}
async function abrirEditor(c=null,textoInicial='',opciones={}){
  if(!admin())return;editando=true;const existente=c?.id&&canciones.find(n=>n.id===c.id);if(c&&!c.actualizado&&!c.ts&&existente)c={...existente,...c,actualizado:existente.actualizado,ts:existente.ts};
  if(c&&!c.clasificacionLetra){try{c={...c,...await prepararModeloOriginal(c)};}catch{}}
  abrirEditorClasificado(c,{textoInicial,dialogo,obtenerCatalogos:()=>catalogos,guardarCatalogo,
    guardar:async datos=>{const guardadaAntes=c&&Number.isFinite(Number(c.actualizado||c.ts)),respaldo=guardadaAntes?await preguntarRespaldo(c):false;if(respaldo===null)return null;const id=c?.id||'can_'+crypto.randomUUID().replace(/-/g,'');const protegerProyeccion=!!c?.clasificacionProyeccion&&datos.proyeccionPersonalizada===false&&(JSON.stringify(c.clasificacionProyeccion)!==JSON.stringify(datos.clasificacionProyeccion)||!!c.proyeccionPersonalizada);const guardada=await guardarRegistro(id,datosConRespaldo(c,{...datos,tipo:'cancionero',rama:'cancionero',archivos:archivosDe(c),archivada:!!c?.archivada,archivoOrigen:c?.archivoOrigen||''},respaldo||protegerProyeccion),guardadaAntes?Number(c.actualizado||c.ts):null);ordenLocal.delete(id);return {...guardada,id};},
    respaldos:usar=>abrirRespaldos(c,usar),archivar:async()=>{if(!confirm(c.archivada?'¿Restaurar esta canción?':'¿Mover esta canción a Papelera?'))return false;await guardarRegistro(c.id,{archivada:!c.archivada},Number(c.actualizado||c.ts));return true;},
    alCerrar:()=>{editando=false;},alGuardar:guardada=>{if(opciones.alGuardar)opciones.alGuardar(guardada);else abrirCancion(guardada);toast('Letra guardada.');},descargar:guardada=>abrirDescargas([guardada])});
}
function abrirCorreccionImportadas(){
  const lista=canciones.filter(c=>!c.archivada&&archivosDe(c).length&&(!seleccion.size||seleccion.has(c.id)));let preparados=[],enCurso=false;
  const d=dialogo('canCorreccionLetras','Corregir letras importadas',`<p class="can-ayuda">Vuelve a leer las hojas guardadas para separar el título y omitir los comentarios impresos más pequeños. Revisá cada propuesta antes de guardarla. Cada cambio conserva un respaldo.</p><button class="can-btn can-principal" id="canPrepararCorrecciones">Preparar ${lista.length} canciones${seleccion.size?' marcadas':''}</button><div id="canCorreccionEstado" class="can-estado" role="status"></div><div id="canCorreccionLista"></div>`,`<button class="can-btn can-principal" id="canGuardarCorrecciones" hidden>Guardar seleccionadas con respaldo</button>`);
  const estado=t=>aviso(t,false,$('canCorreccionEstado'));
  $('canPrepararCorrecciones').onclick=async()=>{if(enCurso)return;enCurso=true;$('canPrepararCorrecciones').disabled=true;const cache=new Map();preparados=[];
    for(const c of lista){try{estado('Preparando '+c.titulo+'…');const datos=await prepararCorreccion(c,estado,cache);preparados.push({c,datos});}catch(e){preparados.push({c,error:e.message});}}
    $('canCorreccionLista').innerHTML=preparados.map((p,i)=>`<article class="can-archivo-item"><label class="can-ajuste"><input type="checkbox" data-corregir="${i}" ${p.error?'disabled':'checked'}><strong>${h(p.datos?.titulo||p.c.titulo)}</strong></label>${p.error?`<p>${h(p.error)}</p>`:`<details><summary>Revisar letra propuesta</summary><pre class="can-correccion-preview">${h(p.datos.letra)}</pre></details>`}</article>`).join('');$('canGuardarCorrecciones').hidden=!preparados.some(p=>p.datos);estado('Revisá las letras y desmarcá las que quieras conservar como están.');enCurso=false;
  };
  $('canGuardarCorrecciones').onclick=async()=>{if(enCurso)return;const elegidas=[...d.querySelectorAll('[data-corregir]:checked')].map(n=>preparados[Number(n.dataset.corregir)]).filter(p=>p.datos);if(!elegidas.length||!confirm('¿Guardar '+elegidas.length+' letras corregidas y conservar un respaldo de cada versión actual?'))return;enCurso=true;d.querySelectorAll('button,input').forEach(n=>n.disabled=true);let hechas=0;
    for(const p of elegidas){try{await guardarRegistro(p.c.id,datosConRespaldo(p.c,p.datos,true),Number(p.c.actualizado||p.c.ts));ordenLocal.delete(p.c.id);hechas++;}catch(e){p.error=e.message;}}
    if(hechas===elegidas.length){d.close();toast(hechas+' letras corregidas con respaldo.');}else aviso('Se guardaron '+hechas+' de '+elegidas.length+'. '+elegidas.filter(p=>p.error).map(p=>p.c.titulo+': '+p.error).join(' · '),true,$('canCorreccionEstado'));enCurso=false;d.querySelectorAll('button,input').forEach(n=>n.disabled=false);
  };
  d.addEventListener('cancel',e=>{if(enCurso)e.preventDefault();});d.querySelector('[data-cerrar]').onclick=()=>{if(!enCurso)d.close();};d.showModal();
}
async function guardarOriginales(archivos,progreso){
  const {subirArchivoR2}=await archivosApp(),lista=[];
  for(const a of archivos){
    if(!a.url){progreso('Guardando original '+a.nombre+'…');const r=await subirArchivoR2(a.file,'cancionero',Date.now()+'_'+nombreArchivo(a.nombre));a.url=r.url;}
    const {file,...meta}=a;lista.push(meta);guardarReciboLocal(meta);
  }return lista;
}
function abrirImportacion(recuperar=null){
  if(!admin())return;
  let archivos=recuperar?.archivos?.map(a=>({...a}))||[],filas=[],recibo=recuperar?.recibo||null,enCurso=false,guardadas=0;
  const d=dialogo('canImportarDialogo',recuperar?'Preparar canciones del archivo':'Agregar letra',`<div class="can-fila"><button class="can-btn can-principal" id="canElegirArchivos">${icono('file-arrow-up')} Subir PDF o imágenes</button><button class="can-btn" id="canPegarLetra">${icono('file-lines')} Pegar texto en hoja blanca</button><input id="canFiles" type="file" accept="application/pdf,image/png,image/jpeg,image/webp,text/plain,.pdf,.png,.txt" multiple hidden></div><div id="canNombresArchivos" class="can-nota"></div><label class="can-campo">Clasificación inicial de las canciones${selectorCategoriaHTML('',catalogos,{id:'canImportarCategoria'})}</label><fieldset style="border:0;padding:0;margin:12px 0"><legend><strong>¿Cómo están organizadas las canciones?</strong></legend><label class="can-opcion"><input type="radio" name="canOrganizacion" value="hoja" checked><span>Una página o imagen por canción<small>Un PDF de 29 hojas genera 29 canciones separadas.</small></span></label><label class="can-opcion"><input type="radio" name="canOrganizacion" value="varias"><span>Una sola canción con varias páginas o imágenes<small>Las páginas se reúnen, en el orden del archivo, dentro de una sola letra.</small></span></label></fieldset><div class="can-fila"><button class="can-btn can-principal" id="canLeerImportacion">${icono('wand-magic-sparkles')} Leer y preparar canciones</button></div><div id="canImportacionEstado" class="can-estado" role="status"></div><div id="canImportacionFilas"></div>`,`<span class="can-ayuda" style="margin-right:auto">Los originales se conservan en Archivos originales.</span><button class="can-btn can-principal" id="canGuardarImportacion" hidden>${icono('check')} Guardar canciones</button>`);
  const pintarNombres=()=>{$('canNombresArchivos').textContent=archivos.length?archivos.map(a=>a.nombre).join(' · '):'Elegí el archivo o pegá una letra.';};pintarNombres();
  const categoriaImportada=vincularSelectorCategoria($('canImportarCategoria'),{dialogo,obtenerCatalogos:()=>catalogos,guardarCatalogo});
  const bloquear=v=>{enCurso=v;d.querySelectorAll('button,input,select').forEach(n=>n.disabled=v);};
  $('canElegirArchivos').onclick=()=>$('canFiles').click();$('canPegarLetra').onclick=()=>{d.close();abrirEditor();};
  $('canFiles').onchange=e=>{
    try{const files=[...e.target.files];if(files.length>80||files.reduce((n,f)=>n+f.size,0)>150*1024*1024)throw Error('Elegí hasta 80 archivos o 150 MB por tanda.');if(files.some(f=>f.size>35*1024*1024))throw Error('Cada archivo puede pesar hasta 35 MB.');
      archivos=files.map((file,i)=>({nombre:file.name,bytes:file.size,tipo:tipoArchivo(file),file,origenLectura:String(i)}));recibo=null;filas=[];$('canImportacionFilas').replaceChildren();$('canGuardarImportacion').hidden=true;pintarNombres();
    }catch(e){aviso(e.message,true,$('canImportacionEstado'));}e.target.value='';
  };
  $('canLeerImportacion').onclick=async()=>{
    if(enCurso)return;if(!archivos.length)return aviso('Elegí un PDF o una imagen.',true,$('canImportacionEstado'));
    const unaPorHoja=d.querySelector('[name=canOrganizacion]:checked').value==='hoja',progreso=t=>aviso(t,false,$('canImportacionEstado'));
    bloquear(true);
    try{
      archivos.forEach((a,i)=>{a.origenLectura=String(i);});const originales=await guardarOriginales(archivos,progreso);archivos=originales;
      if(!recibo){const id='can_archivo_'+crypto.randomUUID().replace(/-/g,'');const datos=await guardarRegistro(id,{tipo:'cancionero-archivo',rama:'cancionero',titulo:archivos[0].nombre,archivos,organizacion:unaPorHoja?'hoja':'varias',estado:'pendiente',hijos:{}});recibo={...datos,id};}
      // PDF y PNG con el mismo nombre son dos presentaciones de la misma letra.
      const grupos=agruparArchivosCanciones(archivos.map(a=>({...a,name:a.nombre}))),paginas=[];
      for(const g of grupos){const elegido=g.archivos.find(a=>a.tipo==='pdf')||g.archivos.find(a=>a.tipo==='txt')||g.archivos[0];
        const leidas=await leerPaginasArchivo(elegido,progreso);for(const p of leidas){p.origenLectura=elegido.origenLectura;paginas.push(p);}
        if(g.archivos.length>1&&leidas.length===1){for(const a of archivos)if(g.archivos.some(f=>f.nombre===a.nombre))a.origenLectura=elegido.origenLectura;}
      }
      filas=cancionesPorPaginas(paginas,archivos,unaPorHoja).map((f,i)=>({...f,categoriaCancion:categoriaImportada.valor(),categoriaNombre:catalogos.canciones[categoriaImportada.valor()]?.nombre||'',archivoOrigen:recibo.id,id:'can_hoja_'+recibo.id.replace(/^can_archivo_/,'')+'_'+(unaPorHoja?'hoja':'varias')+'_'+i}));
      if(!filas.length)throw Error('No se encontraron páginas para importar. Los originales quedaron guardados.');
      $('canImportacionFilas').innerHTML=`<p class="can-nota"><strong>${filas.length} canciones preparadas.</strong> El título no forma parte de la letra. Revisá los nombres antes de guardar.</p><table class="can-tablas"><thead><tr><th>Canción</th><th>Hoja</th><th>Clasificación</th><th>Letra</th></tr></thead><tbody>${filas.map((f,i)=>`<tr><td><input type="text" data-titulo-importado="${i}" value="${h(f.titulo)}" aria-label="Título de la canción ${i+1}"></td><td>${f.archivos[0]?.paginas?.join(', ')||'—'}</td><td>${selectorCategoriaHTML(f.categoriaCancion,catalogos,{id:'canCategoriaFila'+i})}</td><td><button class="can-btn" data-editar-importado="${i}">${icono('pen')} Revisar y clasificar</button><details><summary>${estrofasCancion(f.letra).length} bloques</summary><div style="white-space:pre-wrap;max-height:220px;overflow:auto">${h(f.letra)}</div></details></td></tr>`).join('')}</tbody></table>`;
      filas.forEach((f,i)=>vincularSelectorCategoria($('canCategoriaFila'+i),{dialogo,obtenerCatalogos:()=>catalogos,guardarCatalogo},id=>{f.categoriaCancion=id;f.categoriaNombre=catalogos.canciones[id]?.nombre||'';}));
      d.querySelectorAll('[data-editar-importado]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.editarImportado);abrirEditor(filas[i],'',{alGuardar:nueva=>{filas[i]={...filas[i],...nueva};d.querySelector('[data-titulo-importado="'+i+'"]').value=nueva.titulo;$('canCategoriaFila'+i).value=nueva.categoriaCancion;}});});
      $('canGuardarImportacion').hidden=false;aviso('Listo para guardar '+filas.length+' canciones separadas.',false,$('canImportacionEstado'));
    }catch(e){aviso(e.message+' Los originales que ya se guardaron están en Archivos originales.',true,$('canImportacionEstado'));}
    finally{bloquear(false);}
  };
  $('canGuardarImportacion').onclick=async()=>{
    if(enCurso||!filas.length)return;bloquear(true);let errores=0;
    try{
      const hijos={...(recibo.hijos||{})};
      for(let i=0;i<filas.length;i++){
        const f=filas[i];f.titulo=d.querySelector(`[data-titulo-importado="${i}"]`).value.trim();if(!f.titulo){errores++;continue;}
        if(hijos[f.id])continue;
        try{aviso('Guardando '+(i+1)+' de '+filas.length+' · '+f.titulo,false,$('canImportacionEstado'));
          const api=window.__FB_API,snap=await api.get(api.ref(window.__FB.db,'ediciones/'+f.id));
          if(!snap.exists()){const {id,...datos}=f;await guardarRegistro(id,{...datos,tipo:'cancionero',rama:'cancionero',clasificar:true,archivada:false,archivoOrigen:recibo.id,lecturaLimpia:10});}
          hijos[f.id]=true;guardadas++;
        }catch(e){errores++;aviso(e.message,true,$('canImportacionEstado'));}
      }
      const actualizada=await guardarRegistro(recibo.id,{hijos,estado:errores?'pendiente':'completo',organizacion:d.querySelector('[name=canOrganizacion]:checked').value},Number(recibo.actualizado||recibo.ts));recibo={...actualizada,id:recibo.id};
      if(!errores&&recuperar?.origenCancion){const c=recuperar.origenCancion;await guardarRegistro(c.id,{archivada:true,divididaEn:recibo.id},Number(c.actualizado||c.ts));}
      if(!errores){d.close();toast(filas.length+' canciones guardadas por separado.');const c=canciones.find(c=>c.id===filas[0].id);if(c)abrirCancion(c);}
      else aviso('Se conservaron las canciones guardadas. Revisá los títulos y reintentá las pendientes.',true,$('canImportacionEstado'));
    }catch(e){aviso(e.message,true,$('canImportacionEstado'));}finally{bloquear(false);}
  };
  d.addEventListener('cancel',e=>{if(enCurso)e.preventDefault();});d.querySelector('[data-cerrar]').onclick=()=>{if(!enCurso)d.close();};d.showModal();
}
function guardarReciboLocal(archivo){try{const k='va_can_originales_'+window.__UID,lista=JSON.parse(localStorage.getItem(k)||'[]');if(!lista.some(a=>a.url===archivo.url))lista.push(archivo);localStorage.setItem(k,JSON.stringify(lista.slice(-150)));}catch{}}
function originalesGuardados(){
  const mapa=new Map();
  for(const c of [...importados,...canciones])for(const a of archivosDe(c)){
    const clave=urlSegura(a.url);const {paginas,...original}=a;if(!mapa.has(clave))mapa.set(clave,{archivo:original,registro:c});
  }
  try{for(const a of JSON.parse(localStorage.getItem('va_can_originales_'+window.__UID)||'[]')){const clave=urlSegura(a.url);if(clave&&!mapa.has(clave))mapa.set(clave,{archivo:a,registro:{tipo:'local',titulo:'Original pendiente de preparar'}});}}catch{}
  return [...mapa.values()].sort((a,b)=>String(a.archivo.nombre).localeCompare(String(b.archivo.nombre),'es'));
}
function abrirArchivos(){
  const lista=originalesGuardados();const d=dialogo('canOriginalesDialogo','Archivos originales',`${admin()?'<button class="can-btn can-principal" id="canCorregirImportadas">'+icono('wand-magic-sparkles')+' Corregir letras desde originales</button>':''}<p class="can-ayuda">Los PDF completos siguen acá aunque sus canciones estén divididas o archivadas. Desde Preparar canciones podés separar las hojas de un PDF que antes quedó como una sola ficha.</p><div>${lista.map((it,i)=>`<article class="can-archivo-item"><strong>${h(it.archivo.nombre)}</strong><small>${h(it.registro.titulo)}${it.registro.estado==='pendiente'?' · Lectura pendiente':''}</small><div class="can-fila"><button class="can-btn" data-ver-original="${i}">${icono('eye')} Ver archivo</button><button class="can-btn" data-descargar-original="${i}">${icono('download')} Descargar original</button>${admin()?`<button class="can-btn" data-recuperar-original="${i}">${icono('wand-magic-sparkles')} Preparar canciones</button>`:''}</div></article>`).join('')||'<div class="can-vacio"><p>No hay originales guardados en esta cuenta.</p></div>'}</div>`);
  $('canCorregirImportadas')?.addEventListener('click',()=>{d.close();abrirCorreccionImportadas();});
  d.querySelectorAll('[data-ver-original]').forEach(b=>b.onclick=()=>verOriginal(lista[Number(b.dataset.verOriginal)].archivo));
  d.querySelectorAll('[data-descargar-original]').forEach(b=>b.onclick=async()=>{const a=lista[Number(b.dataset.descargarOriginal)].archivo;try{await descargarBlob(await blobArchivo(a),a.nombre);}catch(e){toast(e.message);}});
  d.querySelectorAll('[data-recuperar-original]').forEach(b=>b.onclick=()=>{const it=lista[Number(b.dataset.recuperarOriginal)];d.close();abrirImportacion({archivos:[it.archivo],recibo:it.registro.tipo==='cancionero-archivo'?it.registro:null,origenCancion:it.registro.tipo==='cancionero'?it.registro:null});});d.showModal();
}

async function descargarBlob(blob,nombre) {
  if(window.AndroidVida?.descargarArchivoBase64){await window.AndroidVida.descargarArchivoBase64(await aBase64(blob),nombre,blob.type || 'application/octet-stream');return;}
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=nombre;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),45000);
}
export function opcionesDescarga(p='seguidos'){
  return typeof p==='object'?{comentarios:!!p.comentarios,clasificacion:p.clasificacion!==false,acordes:!!p.acordes,renglones:!!p.renglones,unaPagina:!!p.unaPagina,tamano:p.tamano==null?null:limitar(p.tamano,8,28)}:{comentarios:false,clasificacion:true,acordes:p==='acordes',renglones:p==='renglones',unaPagina:p==='una-pagina'};
}
export function lineasPDFCancion(cancion,tamano,ancho,medir,presentacion){
  const op=opcionesDescarga(presentacion),lineas=[],bloques=bloquesDeCancion(cancion,catalogos,{comentarios:op.comentarios});
  bloques.forEach((b,i)=>{
    const filas=String(b.texto??'').split('\n');
    if(!filas.some(l=>l.trim()))return;
    if(op.clasificacion&&b.tipoId)lineas.push({texto:b.rotulo,tamano:tamano*.76,alto:tamano*1.08,rotulo:true,bloque:i});
    let espacio=false,hayLetra=false;
    for(const linea of filas){
      if(!linea.trim()){espacio=hayLetra;continue;}
      if(espacio)lineas.push({texto:'',alto:tamano*.4,bloque:i,separador:true});
      espacio=false;hayLetra=true;
      lineas.push({texto:linea,tamano,alto:tamano*((op.acordes||op.renglones)?2.7:1.35),renglon:op.renglones,comentario:!!b.comentario,original:true,bloque:i});
    }
  });return lineas;
}
export function planearPDFCancion(cancion,presentacion,medir){
  const op=opcionesDescarga(presentacion);cancion=cancionParaLeer(cancion);
  const margen=28,gap=16,categoria=op.clasificacion?(catalogos.canciones[cancion.categoriaCancion]?.nombre||cancion.categoriaNombre||''):'';
  const crear=(tamano,columnas,horizontal=false)=>{
    const ancho=horizontal?841.89:595.28,alto=horizontal?595.28:841.89,
      titulo=lineasProyeccion(cancion.titulo,ancho-2*margen,t=>medir(t,12,true)),arriba=margen+titulo.length*16+12+(categoria?15:0),abajo=alto-margen,
      anchoCol=(ancho-2*margen-gap*(columnas-1))/columnas,lineas=lineasPDFCancion(cancion,tamano,anchoCol,medir,op),paginas=[[]];
    if(lineas.some(l=>l.texto&&medir(l.texto,l.tamano,!!l.rotulo,!!l.comentario)+(l.rotulo?l.tamano:0)>anchoCol-1))return null;
    const grupos=[];
    for(const l of lineas){
      if(!grupos.length||grupos.at(-1).id!==l.bloque)grupos.push({id:l.bloque,lineas:[],alto:0});
      const g=grupos.at(-1);g.lineas.push(l);g.alto+=l.alto;
    }
    if(grupos.some(g=>g.alto>abajo-arriba+1e-7))return null;
    let col=0,y=arriba;
    const pasar=()=>{col++;y=arriba;if(col===columnas){col=0;paginas.push([]);}};
    for(const g of grupos){
      let espacio=y>arriba?tamano*.45:0;
      if(y+espacio+g.alto>abajo+1e-7){pasar();espacio=0;}
      y+=espacio;
      for(const l of g.lineas){paginas.at(-1).push({...l,x:margen+col*(anchoCol+gap),y});y+=l.alto;}
    }
    return {ancho,alto,tamano,columnas,anchoCol,titulo,categoria,arriba,paginas};
  };
  for(let tamano=op.tamano??16;tamano>=(op.tamano??8);tamano-=.5){
    for(const horizontal of [false,true]){
      for(const columnas of (op.unaPagina?[1,2,3]:[1])){
        const plan=crear(tamano,columnas,horizontal);
        if(plan&&(!op.unaPagina||plan.paginas.length===1))return plan;
      }
    }
  }
  throw Error(op.unaPagina?'No entra en una hoja manteniendo todos los bloques y renglones completos. Desmarcá «Una página por canción».':'Un bloque o renglón es demasiado extenso para A4 sin dividirlo.');
}
async function* paginasRasterCanciones(lista,progreso,presentacion){
  const factor=3,c=document.createElement('canvas');c.width=Math.round(595.28*factor);c.height=Math.round(841.89*factor);const ctx=c.getContext('2d'),medir=(texto,tamano,bold,italic=false)=>{ctx.font=(italic?'italic ':'')+(bold?'700 ':'400 ')+tamano+'px Arial';return ctx.measureText(texto).width;};
  try{for(let i=0;i<lista.length;i++){
    const cancion=cancionParaLeer(lista[i]);if(!cancion.letra?.trim()&&!cancion.clasificacionLetra?.texto?.trim())throw Error('Prepará primero la letra de «'+cancion.titulo+'».');
    progreso('Preparando '+(i+1)+'/'+lista.length+' · '+cancion.titulo);const plan=planearPDFCancion(cancion,presentacion,medir);
    c.width=Math.round(plan.ancho*factor);c.height=Math.round(plan.alto*factor);
    for(let numero=0;numero<plan.paginas.length;numero++){
      ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#ffffff';ctx.fillRect(0,0,c.width,c.height);ctx.setTransform(factor,0,0,factor,0,0);ctx.textBaseline='top';ctx.fillStyle='#111';ctx.font='700 12px Arial';ctx.textAlign='center';plan.titulo.forEach((l,n)=>ctx.fillText(l,plan.ancho/2,28+n*16));ctx.textAlign='left';
      if(plan.categoria){ctx.font='400 11px Arial';ctx.fillStyle='#53657a';ctx.textAlign='center';ctx.fillText(plan.categoria,plan.ancho/2,28+plan.titulo.length*16);ctx.textAlign='left';}
      ctx.strokeStyle='#d4dce3';ctx.lineWidth=.5;ctx.beginPath();ctx.moveTo(28,plan.arriba-8);ctx.lineTo(plan.ancho-28,plan.arriba-8);ctx.stroke();
      for(const l of plan.paginas[numero]){
        if(l.renglon&&!l.rotulo){
          ctx.strokeStyle='#b4b8bd';ctx.lineWidth=.45;ctx.beginPath();
          for(const y of [l.y+1.17*l.tamano,l.y+l.alto-.18*l.tamano]){ctx.moveTo(l.x,y);ctx.lineTo(l.x+plan.anchoCol,y);}
          ctx.stroke();
        }
        if(!l.texto)continue;ctx.font=(l.comentario?'italic ':'')+(l.rotulo?'700 ':'400 ')+l.tamano+'px Arial';ctx.fillStyle=l.rotulo?'#4c5b68':l.comentario?'#6d6270':'#000';if(l.rotulo){ctx.beginPath();ctx.arc(l.x+l.tamano*.25,l.y+l.tamano*.58,l.tamano*.17,0,Math.PI*2);ctx.fill();}ctx.fillText(l.texto,l.x+(l.rotulo?l.tamano:0),l.y);
      }
      const blob=await new Promise(r=>c.toBlob(r,'image/png'));if(!blob)throw Error('No se pudo generar esta imagen.');yield {blob,ancho:plan.ancho,alto:plan.alto,cancion,indice:i,pagina:numero+1,paginas:plan.paginas.length};await new Promise(requestAnimationFrame);
    }
  }}finally{c.width=c.height=1;}
}
// Impresión rápida: texto y líneas vectoriales, no una imagen de toda la página.
export async function crearPDFCanciones(lista,progreso=()=>{},presentacion='seguidos'){
  await bibliotecasArchivos();
  const {PDFDocument,StandardFonts,rgb}=window.PDFLib,doc=await PDFDocument.create();
  doc.setTitle(lista.length===1?tituloVisible(lista[0]):'Cancionero · Vida Abundante');
  const normal=await doc.embedFont(StandardFonts.Helvetica),negrita=await doc.embedFont(StandardFonts.HelveticaBold),cursiva=await doc.embedFont(StandardFonts.HelveticaOblique);
  const fuente=(bold,italic)=>bold?negrita:italic?cursiva:normal;
  const medir=(t,n,bold,italic=false)=>fuente(bold,italic).widthOfTextAtSize(t,n);
  const negro=rgb(0,0,0),rotulo=rgb(.30,.36,.41),comentario=rgb(.42,.38,.44),guia=rgb(.70,.72,.74);
  for(let i=0;i<lista.length;i++){
    const cancion=cancionParaLeer(lista[i]);
    if(!cancion.letra?.trim()&&!cancion.clasificacionLetra?.texto?.trim())throw Error('Prepará primero la letra de «'+cancion.titulo+'».');
    progreso('Preparando '+(i+1)+'/'+lista.length+' · '+cancion.titulo);
    const op=opcionesDescarga(presentacion);
    const textos=[cancion.titulo,cancion.categoriaNombre||'',catalogos.canciones[cancion.categoriaCancion]?.nombre||'',...lineasPDFCancion(cancion,12,500,medir,op).map(l=>l.texto)];
    let compatible=true;
    try{for(const t of textos)normal.encodeText(t||'');}catch{compatible=false;}
    if(!compatible){
      for await(const p of paginasRasterCanciones([cancion],()=>{},presentacion)){
        const imagen=await doc.embedPng(new Uint8Array(await p.blob.arrayBuffer())),pagina=doc.addPage([p.ancho,p.alto]);pagina.drawImage(imagen,{x:0,y:0,width:p.ancho,height:p.alto});
      }
      continue;
    }
    const plan=planearPDFCancion(cancion,op,medir);
    for(const filas of plan.paginas){
      const pagina=doc.addPage([plan.ancho,plan.alto]);
      const dibujar=(texto,x,y,size,font,color)=>{if(texto)pagina.drawText(texto,{x,y:plan.alto-y-size*.85,size,font,color});};
      const centro=(texto,y,size,font,color)=>dibujar(texto,(plan.ancho-font.widthOfTextAtSize(texto,size))/2,y,size,font,color);
      const linea=(x1,x2,y,color=guia)=>pagina.drawLine({start:{x:x1,y:plan.alto-y},end:{x:x2,y:plan.alto-y},thickness:.45,color});
      plan.titulo.forEach((l,n)=>centro(l,28+n*16,12,negrita,negro));
      if(plan.categoria)centro(plan.categoria,28+plan.titulo.length*16,11,normal,rotulo);
      linea(28,plan.ancho-28,plan.arriba-8,rgb(.83,.86,.89));
      for(const l of filas){
        if(l.renglon&&!l.rotulo)for(const y of [l.y+1.17*l.tamano,l.y+l.alto-.18*l.tamano])linea(l.x,l.x+plan.anchoCol,y);
        if(!l.texto)continue;
        if(l.rotulo)pagina.drawCircle({x:l.x+l.tamano*.25,y:plan.alto-l.y-l.tamano*.55,size:l.tamano*.17,color:rotulo});
        dibujar(l.texto,l.x+(l.rotulo?l.tamano:0),l.y,l.tamano,fuente(l.rotulo,l.comentario),l.rotulo?rotulo:l.comentario?comentario:negro);
      }
    }
    await new Promise(requestAnimationFrame);
  }
  return new Blob([await doc.save({useObjectStreams:true})],{type:'application/pdf'});
}
export async function crearPNGCanciones(lista,progreso=()=>{},presentacion='seguidos'){
  const paginas=[];for await(const p of paginasRasterCanciones(lista,progreso,presentacion))paginas.push(p);return paginas;
}
async function bibliotecaZIP(){
  if(!tareas.has('zip'))tareas.set('zip',new Promise((resolve,reject)=>{if(window.CanZip)return resolve();const s=document.createElement('script');s.src=new URL('vendor/fflate.min.js',RAIZ);s.onload=()=>resolve();s.onerror=()=>{tareas.delete('zip');reject(Error('No se pudo cargar la descarga de varias imágenes.'));};document.head.appendChild(s);}));return tareas.get('zip');
}
async function exportar(formato,lista,presentacion='seguidos'){
  if(enviando)return;if(!lista.length)return toast('Elegí una canción para descargar.');enviando=true;
  try{lista=await Promise.all(lista.map(async c=>c.clasificacionLetra?c:{...c,...await prepararModeloOriginal(c).catch(()=>({}))}));const nombre=lista.length===1?nombreArchivo(tituloVisible(lista[0])):'Cancionero-Vida-Abundante';let blob,extension=formato;
    if(formato==='pdf')blob=await crearPDFCanciones(lista,t=>aviso(t),presentacion);
    else if(formato==='png'){
      const paginas=await crearPNGCanciones(lista,t=>aviso(t),presentacion);
      if(paginas.length===1)blob=paginas[0].blob;
      else{await bibliotecaZIP();const archivos={};for(const p of paginas){const archivo=String(p.indice+1).padStart(2,'0')+'-'+nombreArchivo(p.cancion.titulo)+(p.paginas>1?'-'+p.pagina:'')+'.png';archivos[archivo]=new Uint8Array(await p.blob.arrayBuffer());}blob=new Blob([window.CanZip.zipSync(archivos,{level:0})],{type:'application/zip'});extension='zip';}
    }else blob=crearTXTCanciones(lista,presentacion);
    await descargarBlob(blob,nombre+'.'+extension);aviso('Descarga preparada.');
  }catch(e){aviso(e.message,true);toast(e.message);}finally{enviando=false;}
}
export function crearTXTCanciones(lista,presentacion='seguidos'){
  const op=opcionesDescarga(presentacion),partes=lista.map(c=>{const bloques=bloquesDeCancion(c,catalogos,{comentarios:op.comentarios});if(!bloques.length)throw Error('Prepará primero la letra de «'+tituloVisible(c)+'».');const categoria=op.clasificacion?(catalogos.canciones[c.categoriaCancion]?.nombre||c.categoriaNombre||''):'';return tituloVisible(c)+(categoria?'\nClasificación: '+categoria:'')+'\n\n'+bloques.map(b=>(op.clasificacion&&b.tipoId?'['+b.rotulo+']\n':'')+b.texto.split('\n').map(l=>l+(op.acordes?'\n':'')).join('\n')).join('\n\n');});
  return new Blob(['\ufeff'+partes.join('\n\n────────────────────\n\n')],{type:'text/plain;charset=utf-8'});
}
function abrirDescargas(fijas=null){
  const predeterminado=seleccion.size?'marcadas':cancionAbierta?'actual':'todas';
  const d=dialogo('canDescargarDialogo',fijas?.length===1?'Descargar «'+tituloVisible(fijas[0])+'»':'Descargar canciones',`${fijas?'':`<label class="can-campo">Canciones<select id="canAlcanceDescarga">${seleccion.size?'<option value="marcadas">'+seleccion.size+' canciones marcadas</option>':''}${cancionAbierta?'<option value="actual">Canción abierta: '+h(cancionAbierta.titulo)+'</option>':''}${consulta?'<option value="busqueda">Todas las coincidencias de la búsqueda</option>':''}<option value="todas">Todo el cancionero</option></select></label>`}<strong>Formato</strong><div class="can-descarga-formatos">${[['pdf','PDF'],['png','PNG'],['txt','TXT']].map(([valor,nombre])=>`<label class="can-opcion"><input type="radio" name="canFormato" value="${valor}" ${valor==='pdf'?'checked':''}><span>${nombre}</span></label>`).join('')}</div><div class="can-opciones-descarga"><label class="can-ajuste"><input id="canDescComentarios" type="checkbox"> Incluir comentarios del cantante</label><label class="can-ajuste"><input id="canDescClasificacion" type="checkbox"> Mostrar clasificaciones</label><label class="can-ajuste"><input id="canDescAcordes" type="checkbox"> Dejar espacio para acordes</label><label class="can-ajuste" id="canDescRenglonesLabel"><input id="canDescRenglones" type="checkbox"> Imprimir con renglones para anotaciones</label><label class="can-ajuste" id="canDescUnaPaginaLabel"><input id="canDescUnaPagina" type="checkbox"> Una página por canción</label></div><div id="canTamanoImpresion" class="can-fila"><label>Tamaño de letra (pt) <input id="canDescTamano" type="number" min="8" max="28" step="1" value="14"></label></div><div id="canVistaEstado" role="status"></div><div id="canVistaPDF" style="max-height:45vh;overflow:auto;display:flex;flex-direction:column;align-items:center;gap:12px;background:#e1e5eb;padding:8px"></div><p class="can-ayuda">PDF optimizado para impresión rápida; PNG conserva el mismo diseño. Se mantienen completos los bloques y los renglones originales; se ajustan las columnas, el tamaño y la orientación A4. Si hay varias imágenes, se descargan juntas en un ZIP.</p>`,`<button class="can-btn can-principal" id="canConfirmarDescarga">${icono('download')} Descargar</button>`);
  if($('canAlcanceDescarga'))$('canAlcanceDescarga').value=predeterminado;
  const boton=$('canConfirmarDescarga'),host=$('canVistaPDF'),estado=$('canVistaEstado');let revision=0,temporizador,actual=null,pdf=null;
  const parametros=()=>{const a=$('canAlcanceDescarga')?.value,lista=fijas||(a==='actual'?[cancionAbierta]:a==='marcadas'?canciones.filter(c=>seleccion.has(c.id)):a==='busqueda'?cancionesVisibles():canciones.filter(c=>!c.archivada)),formato=d.querySelector('[name=canFormato]:checked').value;return {lista:lista.filter(Boolean),formato,op:{comentarios:$('canDescComentarios').checked,clasificacion:$('canDescClasificacion').checked,acordes:$('canDescAcordes').checked,renglones:formato!=='txt'&&$('canDescRenglones').checked,unaPagina:$('canDescUnaPagina').checked,tamano:limitar($('canDescTamano').value,8,28)}};};
  async function vista(turno){let local=null;try{const {lista,formato,op}=parametros();if(!lista.length)throw Error('Elegí una canción.');if(formato==='txt'){actual={lista,formato,op};boton.disabled=false;estado.textContent='TXT sin distribución de páginas.';return;}const preparadas=await Promise.all(lista.map(async c=>c.clasificacionLetra?c:{...c,...await prepararModeloOriginal(c).catch(()=>({}))}));const blob=await crearPDFCanciones(preparadas,()=>{},op);if(turno!==revision||!d.open)return;local=await window.pdfjsLib.getDocument({data:new Uint8Array(await blob.arrayBuffer()),isEvalSupported:false}).promise;if(turno!==revision||!d.open)return;pdf=local;estado.textContent=local.numPages+' hoja'+(local.numPages===1?'':'s')+' A4';for(let n=1;n<=local.numPages;n++){if(turno!==revision||!d.open)return;const p=await local.getPage(n);if(turno!==revision||!d.open)return;const vp=p.getViewport({scale:Math.min(1.3,Math.max(260,host.clientWidth-24)/p.getViewport({scale:1}).width)}),canvas=document.createElement('canvas');canvas.width=Math.ceil(vp.width);canvas.height=Math.ceil(vp.height);canvas.style.cssText='max-width:100%;height:auto;background:white;box-shadow:0 1px 4px #0003';canvas.setAttribute('aria-label','Hoja '+n);host.append(canvas);await p.render({canvasContext:canvas.getContext('2d'),viewport:vp}).promise;}if(turno===revision&&d.open){actual={lista:preparadas,formato,op,blob};boton.disabled=false;}}catch(e){if(turno===revision&&d.open)estado.textContent=e.message;}finally{if(local&&local!==pdf)await local.destroy().catch(()=>{});}}
  function actualizar(){const turno=++revision;clearTimeout(temporizador);actual=null;boton.disabled=true;const txt=parametros().formato==='txt';$('canDescUnaPaginaLabel').hidden=txt;$('canDescRenglonesLabel').hidden=txt;$('canTamanoImpresion').hidden=txt;host.hidden=txt;host.replaceChildren();if(pdf){pdf.destroy().catch(()=>{});pdf=null;}estado.textContent='Preparando vista previa…';temporizador=setTimeout(()=>vista(turno),180);}
  d.querySelectorAll('input,select').forEach(n=>n.addEventListener(n.type==='number'?'input':'change',actualizar));
  boton.onclick=async()=>{if(!actual)return;const {lista,formato,op,blob}=actual;d.close();if(formato==='pdf'&&blob){try{await descargarBlob(blob,(lista.length===1?nombreArchivo(tituloVisible(lista[0])):'Cancionero-Vida-Abundante')+'.pdf');}catch(e){toast(e.message);}}else exportar(formato,lista,op);};
  d.addEventListener('close',()=>{revision++;clearTimeout(temporizador);pdf?.destroy().catch(()=>{});},{once:true});d.showModal();actualizar();
}
export function datosConRespaldo(cancion,datos,guardar,key='respaldo_'+Date.now()+'_'+crypto.randomUUID().slice(0,8)){
  if(!cancion||!guardar)return datos;
  const copia={clasificacionLetra:cancion.clasificacionLetra||null,clasificacionProyeccion:cancion.clasificacionProyeccion||null,proyeccionPersonalizada:cancion.proyeccionPersonalizada??null,repeticionesProyeccion:cancion.repeticionesProyeccion||[],ordenProyeccion:cancion.ordenProyeccion||[],categoriaCancion:cancion.categoriaCancion||'',categoriaNombre:cancion.categoriaNombre||'',ordenBloques:cancion.ordenBloques||[],titulo:cancion.titulo||'',letra:cancion.letra||'',tituloSeparado:!!cancion.tituloSeparado,clasificar:cancion.clasificar!==false,archivos:archivosDe(cancion),fecha:Date.now()};
  return {...datos,respaldos:{...(cancion.respaldos||{}),[key]:copia}};
}
function preguntarRespaldo(c){return new Promise(resolve=>{const d=dialogo('canPreguntaRespaldo','Guardar edición',`<p>¿Querés conservar la versión actual de «${h(c.titulo)}» en <strong>Respaldos</strong> antes de guardar los cambios?</p>`,`<button class="can-btn" data-decision="volver">Volver</button><button class="can-btn" data-decision="sin">Guardar sin respaldo</button><button class="can-btn can-principal" data-decision="con">Guardar con respaldo</button>`);d.querySelectorAll('[data-decision]').forEach(b=>b.onclick=()=>{resolve(b.dataset.decision==='volver'?null:b.dataset.decision==='con');d.close();});d.addEventListener('close',()=>resolve(null),{once:true});d.showModal();});}
function abrirRespaldos(c,usar){
  const lista=Object.entries(c.respaldos||{}).sort((a,b)=>(a[1].fecha||0)-(b[1].fecha||0));
  const d=dialogo('canRespaldosDialogo','Respaldos de «'+c.titulo+'»',lista.map(([id,r],i)=>`<article class="can-archivo-item"><strong>${h(r.titulo)}</strong><div class="can-respaldo-fecha">${i===0?'Primer respaldo · ':''}${h(new Date(r.fecha).toLocaleString('es-AR'))}</div><details><summary>Ver letra</summary><div style="white-space:pre-wrap;max-height:300px;overflow:auto">${h(r.letra)}</div></details><button class="can-btn" data-usar-respaldo="${h(id)}">Abrir esta versión en el editor</button></article>`).join('')||'<p>No hay respaldos guardados.</p>');
  d.querySelectorAll('[data-usar-respaldo]').forEach(b=>b.onclick=()=>{if(confirm('¿Abrir este respaldo en el editor? Se guardará recién cuando confirmes la edición.')){usar(c.respaldos[b.dataset.usarRespaldo]);d.close();}});d.showModal();
}

async function verOriginal(archivo){
  const d=dialogo('canOriginalDialogo',archivo.nombre,`<div class="can-fila"><span class="can-paso"><button id="canOriginalMenos" aria-label="Achicar original">−</button><input id="canOriginalZoom" value="100" type="number" min="50" max="300" aria-label="Zoom del archivo original"><button id="canOriginalMas" aria-label="Agrandar original">+</button></span><button class="can-btn" id="canDescargarOriginal">${icono('download')} Descargar original</button></div><div id="canOriginalContenido" class="can-original"></div><div id="canOriginalEstado" class="can-estado" role="status"></div>`);
  let escala=1,revision=0,pdf=null;const urls=[];
  async function pintar(){const turno=++revision,host=$('canOriginalContenido');host.replaceChildren();$('canOriginalZoom').value=Math.round(escala*100);
    try{if(archivo.tipo==='imagen'){const img=new Image();img.alt=archivo.nombre;img.src=urlSegura(archivo.url);img.style.width=(Math.max(250,host.clientWidth)*escala)+'px';host.appendChild(img);return;}
      if(archivo.tipo==='txt'){const p=document.createElement('pre');p.style.fontSize=20*escala+'px';p.style.whiteSpace='pre-wrap';p.textContent=await(await blobArchivo(archivo)).text();host.appendChild(p);return;}
      aviso('Abriendo PDF…',false,$('canOriginalEstado'));await bibliotecasArchivos();pdf||=await window.pdfjsLib.getDocument({data:new Uint8Array(await(await blobArchivo(archivo)).arrayBuffer()),isEvalSupported:false}).promise;
      const hojas=Array.isArray(archivo.paginas)?archivo.paginas:Array.from({length:pdf.numPages},(_,i)=>i+1);
      for(const n of hojas){if(turno!==revision)break;const p=await pdf.getPage(Number(n)),base=p.getViewport({scale:1}),vp=p.getViewport({scale:Math.max(280,host.clientWidth)*escala/base.width}),c=document.createElement('canvas');c.width=Math.ceil(vp.width);c.height=Math.ceil(vp.height);host.appendChild(c);await p.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;}
      aviso(pdf.numPages+' hojas en el archivo original.',false,$('canOriginalEstado'));
    }catch(e){aviso(e.message,true,$('canOriginalEstado'));}
  }
  $('canOriginalMenos').onclick=()=>{escala=limitar(escala-.15,.5,3);pintar();};$('canOriginalMas').onclick=()=>{escala=limitar(escala+.15,.5,3);pintar();};$('canOriginalZoom').onchange=e=>{escala=limitar(Number(e.target.value)/100,.5,3);pintar();};
  $('canDescargarOriginal').onclick=async()=>{try{await descargarBlob(await blobArchivo(archivo),archivo.nombre);}catch(e){toast(e.message);}};
  d.addEventListener('close',()=>{revision++;pdf?.destroy();urls.forEach(URL.revokeObjectURL);},{once:true});d.showModal();pintar();
}
async function asegurarMesa(){
  if(root?.getClientRects().length)return;
  if(puedeLeer()&&window.irA&&window.mostrarIglesiaSub&&window.mostrarRecursosSub){window.__IGLESIA_SUB_ACTIVA='recursos';window.__RECURSOS_SUB_ACTIVA='cancionero';window.irA('iglesia');window.mostrarIglesiaSub('recursos');await window.mostrarRecursosSub('cancionero');return;}
  // La entrada pública de Biblia usa la misma mesa sin consultar el catálogo restringido.
  let nodo=$('cancioneroApp'),nuevo=false;if(!nodo){nodo=document.createElement('div');nodo.id='cancioneroApp';nuevo=true;}
  const sitio=document.createComment('posición del cancionero');if(!nuevo)nodo.before(sitio);
  const d=dialogo('canMesaBiblia','Proyección bíblica','');d.classList.add('can-mesa-dialogo');d.querySelector('.can-modal-body').appendChild(nodo);root=nodo;construirMesa();root.dataset.soloBiblia=String(!puedeLeer());
  d.addEventListener('close',()=>{if(nuevo)nodo.remove();else sitio.replaceWith(nodo);document.documentElement.classList.remove('can-trabajo');},{once:true});d.showModal();medirMesa();
}
async function abrirBiblia(){try{await asegurarMesa();await cambiarVistaMesa('biblia');}catch(e){aviso(e.message,true);}}
function estadoRemoto(){return {...estadoSalida(),documento:proyeccion.documento||documentoAbierto,unidadesElegidas:[...unidadesElegidas],modo:proyeccion.tipo==='biblia'?'parrafo':modo,emisor:clienteRemoto,cambio:crypto.randomUUID(),fecha:Date.now()};}
function programarRemoto(){
  if(!remoto||remotoAplicando||!proyeccion?.pantallas.length)return;clearTimeout(remotoEnvio);const actual=remoto;
  remotoEnvio=setTimeout(async()=>{if(remoto!==actual||!puedeControlar())return;try{await window.__FB_API.set(window.__FB_API.ref(window.__FB.db,actual.ruta+'/estado'),estadoRemoto());}catch(e){aviso('No pude enviar el cambio a la PC. Revisá la conexión.',true);}},140);
}
function desconectarRemoto(){clearTimeout(remotoEnvio);remotoEnvio=null;if(!remoto)return;clearInterval(remoto.latido);clearInterval(remoto.vigilarSalida);remoto.dejar?.();remoto=null;}
async function cerrarSesionRemota(){const actual=remoto;if(!actual)return;try{await window.__FB_API.set(window.__FB_API.ref(window.__FB.db,actual.ruta+'/activa'),false);}catch{}desconectarRemoto();}
function pintarRemoto(){
  if(!$('canRemotoEstado'))return;
  const phone=remoto&&!remoto.host;
  for(const id of ['canAbrirSalida'])if($(id))$(id).hidden=!!phone;
  if($('canActivarRemoto'))$('canActivarRemoto').hidden=!!remoto||!puedeControlar();
  $('canRemotoEstado').innerHTML=remoto?(remoto.host?`Control por QR activo <button class="can-btn" id="canMostrarQR">Ver QR</button>`:`Controlando PC · ${h(remoto.id.slice(0,8).toUpperCase())}. <button class="can-btn" id="canDesconectarCel">Desconectar este celular</button>`):'';
  $('canMostrarQR')?.addEventListener('click',mostrarQRControl);
  $('canDesconectarCel')?.addEventListener('click',()=>{desconectarRemoto();pintarControles();toast('La PC conserva su proyección.');});
}
async function activarSesionRemota(){
  if(!puedeControlar())throw Error('Necesitás una cuenta administradora o colaboradora.');if(remoto?.host)return remoto;if(!proyeccion?.pantallas.length)return toast('Elegí primero el texto que vas a proyectar.');
  try{const id=crypto.randomUUID().replace(/-/g,''),ruta='proyeccionSesiones/'+window.__UID+'/'+id,api=window.__FB_API;
    await api.set(api.ref(window.__FB.db,ruta),{activa:true,creado:Date.now(),pcActivo:Date.now(),estado:estadoRemoto()});await conectarSesionRemota(id,true);pintarControles();return remoto;
  }catch(e){throw Error('No pude activar el control por QR. Revisá la conexión y las reglas de Firebase. La proyección de la PC sigue disponible.');}
}
async function conectarSesionRemota(id,host=false){
  if(!puedeControlar())throw Error('El control está disponible para administradores y colaboradores.');if(!/^[a-f0-9]{32}$/.test(id))throw Error('La sesión no es válida.');
  const api=window.__FB_API,ruta='proyeccionSesiones/'+window.__UID+'/'+id,snap=await api.get(api.ref(window.__FB.db,ruta));if(!snap.exists()||!snap.val().activa)throw Error('La PC ya no tiene esa proyección activa.');
  desconectarRemoto();const conexion={id,host,ruta,ultimo:'',revision:0,comando:snap.val().comando?.id||''};remoto=conexion;
  conexion.dejar=api.onValue(api.ref(window.__FB.db,ruta),async s=>{
    if(remoto!==conexion)return;const data=s.val();
    if(!data?.activa){desconectarRemoto();if(proyeccion){proyeccion.negro=true;enviarSalida();pintarEscena($('canEscenaPreview'),proyeccion);}try{ventanaSalida?.close();}catch{}ventanaSalida=null;pintarControles();toast('La proyección terminó.');return;}
    if(host&&data.comando?.id&&data.comando.id!==conexion.comando){conexion.comando=data.comando.id;if(['anterior','siguiente'].includes(data.comando.accion))accionProyector(data.comando.accion);}
    const estado=data.estado;if(!estado||estado.emisor===clienteRemoto||estado.cambio===conexion.ultimo)return;conexion.ultimo=estado.cambio;
    remotoAplicando=true;
    try{proyeccion=JSON.parse(JSON.stringify(estado));modo=estado.modo||'parrafo';documentoAbierto=estado.documento||null;cancionAbierta=canciones.find(c=>c.id===estado.cancionId)||null;unidadActual=Number.isInteger(estado.unidad)?estado.unidad:-1;unidadesElegidas=new Set(estado.unidadesElegidas||[]);pintarCatalogo();pintarLetra();pintarEscena($('canEscenaPreview'),proyeccion);pintarControles();enviarSalida();}
    finally{remotoAplicando=false;}
  },()=>aviso('Se perdió la conexión. La PC conserva el último texto.',true));
  if(host){conexion.vigilarSalida=setInterval(()=>{if(ventanaSalida?.closed)cerrarSesionRemota().then(pintarRemoto);},2500);conexion.latido=setInterval(()=>{if(remoto===conexion&&puedeControlar())api.set(api.ref(window.__FB.db,ruta+'/pcActivo'),Date.now()).catch(()=>{});},25000);await api.onDisconnect(api.ref(window.__FB.db,ruta+'/activa')).set(false);}
}
async function elegirPC(){
  if(!puedeControlar())return;
  const d=dialogo('canElegirPCDialogo','Controlar PC','<p class="can-ayuda">Iniciá la proyección en la PC con esta misma cuenta administradora o colaboradora.</p><div id="canListaPC" class="can-lista"></div><div id="canPCsEstado" class="can-estado" role="status"></div>');d.showModal();
  const api=window.__FB_API,dejar=api.onValue(api.ref(window.__FB.db,'proyeccionSesiones/'+window.__UID),s=>{const lista=Object.entries(s.val()||{}).filter(([,v])=>v.activa);$('canListaPC').innerHTML=lista.map(([id,v])=>`<button class="can-item" data-pc="${h(id)}">${h(v.estado?.titulo||'Pantalla de PC')}<small>${h(id.slice(0,8).toUpperCase())}</small></button>`).join('')||'<p>No hay pantallas activas.</p>';$('canListaPC').querySelectorAll('[data-pc]').forEach(b=>b.onclick=async()=>{try{await conectarSesionRemota(b.dataset.pc);d.close();}catch(e){aviso(e.message,true,$('canPCsEstado'));}});},e=>aviso('No pude consultar las pantallas. Revisá la conexión.',true,$('canPCsEstado')));d.addEventListener('close',dejar,{once:true});
}
function instalarAccesoBiblia(){const barra=$('accionesBiblia');if(!barra||$('canProyectarBiblia'))return;const b=document.createElement('button');b.id='canProyectarBiblia';b.type='button';b.className='accion-normal';b.title='Proyectar texto bíblico';b.setAttribute('aria-label',b.title);b.innerHTML=icono('display');b.onclick=abrirBiblia;barra.querySelector('.spacer')?.before(b);}
const salida=new URLSearchParams(location.search).get('salida');
if(salida&&document.documentElement.dataset.canSalida==='1')iniciarSalida(salida);
else if(document.documentElement.dataset.canControl!=='1'){
  window.vaProyectarBiblia=abrirBiblia;window.vaProyectarCancion=async id=>{await asegurarMesa();const c=canciones.find(c=>c.id===id);if(c)abrirCancion(c);};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',instalarAccesoBiblia,{once:true});else instalarAccesoBiblia();
  let abierto=false;window.addEventListener('va-permisos-actualizados',async()=>{
    const cambioCuenta=!!escuchaUid&&escuchaUid!==(window.__UID||'');
    if(escuchaUid&&(cambioCuenta||!puedeLeer())){
      document.querySelectorAll('.can-dialog[open]').forEach(d=>d.close());
      cancionAbierta=null;documentoAbierto=null;seleccion.clear();unidadesElegidas.clear();ordenLocal.clear();
      if(proyeccion){proyeccion.negro=true;enviarSalida();}try{ventanaSalida?.close();}catch{}ventanaSalida=null;
    }
    if(!puedeControlar()&&remoto){desconectarRemoto();if(proyeccion){proyeccion.negro=true;enviarSalida();}try{ventanaSalida?.close();}catch{}ventanaSalida=null;}
    if(puedeLeer())escuchar().catch(avisarAlmacenLocal);
    if(!puedeLeer()){dejarEscucha?.();dejarEscucha=null;escuchaUid='';canciones=[];videos=[];importados=[];contenidoLista=[];contenidoActual=null;contenidoConfig=null;contenidoLocales.clear();seleccion.clear();if(root){root.replaceChildren();delete root.dataset.rol;}document.documentElement.classList.remove('can-trabajo');}
    else if(cambioCuenta&&root?.getClientRects().length)await mostrarCancionero();
    if(controlSolicitado&&puedeControlar()&&!abierto){abierto=true;try{await asegurarMesa();await escuchar();await conectarSesionRemota(controlSolicitado);}catch(e){toast(e.message);abierto=false;}}
  });
  window.matchMedia?.('(max-width:800px)')?.addEventListener?.('change',()=>{if(root)pintarLetra();});
  document.addEventListener('keydown',e=>{const abierto=[...document.querySelectorAll('dialog[open]')].at(-1);if(root?.getClientRects().length&&(!abierto||abierto.contains(root))&&(root.contains(e.target)||e.target===document.body||e.target===document.documentElement))tecladoMesa(e);});
  window.addEventListener('beforeunload',()=>{if(remoto?.host)cerrarSesionRemota();if(proyeccion){proyeccion.negro=true;enviarSalida();}});
}

async function prepararCancioneroLocal({originales=false,progreso=()=>{}}={}){
  if(!puedeLeer())return;await escuchar();let reloj;try{await Promise.race([primeraLectura,new Promise((_,reject)=>{reloj=setTimeout(()=>reject(Error('No se completó la copia del catálogo. Revisá la conexión.')),12000);})]);}finally{clearTimeout(reloj);}
  if(originales){const archivos=new Map();for(const c of canciones)for(const a of archivosDe(c))archivos.set(a.url,a);for(const a of archivos.values())await guardarRecursoLocal({url:a.url,nombre:a.nombre,titulo:a.nombre,tipo:'archivo',uso:'cancionero-original'},progreso);}
  await cancioneroLocal.sincronizar();
}
async function revisarPendientesLocales(){
  const pendientes=await cancioneroLocal.pendientes(),filas=Object.entries(pendientes);
  const d=dialogo('canPendientesLocales','Ediciones de este dispositivo',filas.map(([id,p])=>`<article class="can-archivo-item"><strong>${h(p.valor.titulo||'Clasificaciones')}</strong><p>${p.estado==='conflicto'?'La ficha cambió en otra pantalla. Tu copia local se conserva.':p.estado==='sin-permiso'?'No se pudo guardar con los permisos actuales. Tu copia se conserva.':p.estado==='revision'?'Revisión pendiente de guardar.':'Esperando conexión para sincronizar.'}</p><details><summary>Ver copia local</summary><pre style="white-space:pre-wrap">${h(p.valor.clasificacionLetra?.texto||p.valor.letra||'Configuración de clasificaciones')}</pre></details><button class="can-btn" data-descargar-local="${h(id)}">Descargar copia TXT</button>${p.valor.tipo==='cancionero'?`<button class="can-btn" data-revisar-local="${h(id)}">Revisar edición</button>`:''}</article>`).join('')||'<p>No hay cambios pendientes.</p>');
  d.querySelectorAll('[data-descargar-local]').forEach(b=>b.onclick=()=>descargarBlob(new Blob([pendientes[b.dataset.descargarLocal].valor.clasificacionLetra?.texto||pendientes[b.dataset.descargarLocal].valor.letra||JSON.stringify(pendientes[b.dataset.descargarLocal].valor,null,2)],{type:'text/plain;charset=utf-8'}),'Copia-local-'+nombreArchivo(pendientes[b.dataset.descargarLocal].valor.titulo||'Clasificaciones')+'.txt'));
  d.querySelectorAll('[data-revisar-local]').forEach(b=>b.onclick=async()=>{try{const c=await cancioneroLocal.prepararRevision(b.dataset.revisarLocal);d.close();abrirEditor(c);}catch(e){toast(e.message);}});d.showModal();
}
window.vaOfflineCancionero={preparar:prepararCancioneroLocal,estado:()=>cancioneroLocal.estado(),sincronizar:()=>cancioneroLocal.sincronizar(),revisar:revisarPendientesLocales};
window.addEventListener('va-conexion-firebase',()=>{if(window.__VA_DB_CONECTADA__&&puedeLeer())cancioneroLocal.sincronizar().catch(avisarAlmacenLocal);});
if(puedeLeer())escuchar().catch(avisarAlmacenLocal);
