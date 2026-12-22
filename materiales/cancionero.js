import {fuentesEditorImagen} from '../imagen-editor.js?v=20261207-1';
import {montarPixabay} from './cancionero-pixabay.js?v=20261221-8';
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
const puedeLeer=()=>admin()||colaborador();
const urlSegura=v=>{if(!v)return '';try{const u=new URL(v,APP);return /^(https?:|blob:)$/.test(u.protocol)?u.href:'';}catch{return '';}};
const archivosDe=c=>Array.isArray(c?.archivos)?c.archivos.filter(a=>a&&urlSegura(a.url)):[];
const tareas=new Map(),clienteRemoto=crypto.randomUUID();
let canciones=[],videos=[],importados=[],dejarEscucha=null,escuchaUid='',root=null;
let consulta='',cancionAbierta=null,documentoAbierto=null,seleccion=new Set(),modo='parrafo',unidades=[],unidadActual=-1;
let unidadesElegidas=new Set(),anclaUnidad=-1,ordenLocal=new Map(),archivadas=false;
let proyeccion=null,datosBiblia=null,ventanaSalida=null,canal=null,canalToken='',seq=0,enviando=false;
let remoto=null,remotoEnvio=null,remotoAplicando=false,alturaObserver=null,editando=false;
const controlSolicitado=new URLSearchParams(location.search).get('controlProyector')||'';
function estilos(){if($('can-estilos'))return;const l=document.createElement('link');l.id='can-estilos';l.rel='stylesheet';l.href=new URL('cancionero.css?v=20261221-8',RAIZ);document.head.appendChild(l);}
function aviso(t,error=false,host=$('canEstado')){if(host){host.textContent=t;host.dataset.error=String(error);}}
function toast(t){document.querySelector('.can-toast')?.remove();const n=document.createElement('div');n.className='can-toast';n.role='status';n.textContent=t;document.body.appendChild(n);setTimeout(()=>n.remove(),4500);}
function dialogo(id,titulo,cuerpo,pie=''){estilos();$(id)?.remove();const d=document.createElement('dialog');d.id=id;d.className='can-dialog';d.setAttribute('aria-labelledby',id+'Encabezado');d.innerHTML=`<header class="can-modal-head"><h2 id="${id}Encabezado">${h(titulo)}</h2><button class="can-btn can-icono" type="button" data-cerrar aria-label="Cerrar">${icono('xmark')}</button></header><div class="can-modal-body">${cuerpo}</div>${pie?`<footer class="can-modal-foot">${pie}</footer>`:''}`;document.body.appendChild(d);d.querySelector('[data-cerrar]').onclick=()=>d.close();d.addEventListener('close',()=>d.remove(),{once:true});return d;}
function cerrarConCuidado(d,cambios,limpiar){d.addEventListener('cancel',e=>{if(cambios()&&!confirm('¿Cerrar y descartar los cambios sin guardar?'))e.preventDefault();});d.querySelector('[data-cerrar]').onclick=()=>{const e=new Event('cancel',{cancelable:true});d.dispatchEvent(e);if(!e.defaultPrevented)d.close();};d.addEventListener('close',limpiar,{once:true});}

export function encabezadoCancion(linea) {
  const entreCorchetes=/^\s*\[([^\]]+)\]\s*$/.exec(linea);
  if(entreCorchetes)return entreCorchetes[1].trim();
  const t=String(linea || '').trim().replace(/\s*:\s*$/,'');
  return /^(?:introducci[oó]n|intro|estrofa(?:\s+\d+)?|verso(?:\s+\d+)?|coro|estribillo|pre[ -]?coro|puente|adoraci[oó]n(?:\s+espont[aá]nea)?|cierre)(?:\s*[·:–—-]\s*(?:repetici[oó]n|continuaci[oó]n))?$/i.test(t)?t:'';
}
export function estrofasCancion(letra = '', clasificar = true, titulo = '') {
  letra=quitarTituloRepetido(letra,titulo);
  const lineas=textoLimpio(letra).split('\n'),conEncabezados=lineas.some(encabezadoCancion),resultado=[];
  let rotulo='',texto=[];
  const guardar=()=>{const contenido=textoLimpio(texto.join('\n'));if(contenido)resultado.push({rotulo:clasificar?(rotulo || `Estrofa ${resultado.length+1}`):`Bloque ${resultado.length+1}`,texto:contenido});texto=[];};
  for(const linea of lineas){
    const encabezado=encabezadoCancion(linea);
    if(encabezado){guardar();rotulo=encabezado;continue;}
    if(!conEncabezados&&!linea.trim()){guardar();rotulo='';continue;}
    texto.push(linea);
  }
  guardar();return resultado;
}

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
async function reconocerImagen(blob) {
  // Se utiliza el mismo OCR de Devocionales; no se agregan claves ni servicios.
  const respuesta=await fetch(WORKER,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'ocr',imageBase64:await aBase64(blob)})});
  const datos=await respuesta.json().catch(()=>({}));
  if(!respuesta.ok)throw new Error(datos.error || 'No se pudo reconocer la letra. Podés pegarla o escribirla.');
  return textoLimpio(datos.text);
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
export function quitarTituloRepetido(letra,titulo=''){
  const lineas=textoLimpio(letra).split('\n');
  if(titulo&&normalizar(lineas[0])===normalizar(titulo)&&lineas.slice(1).some(encabezadoCancion)){
    lineas.shift();while(!lineas[0]?.trim()&&lineas.length)lineas.shift();
  }
  return lineas.join('\n');
}
export function separarTituloLetra(texto,sugerido='',detectado=''){
  let lineas=textoLimpio(texto).split('\n');
  const primero=lineas.findIndex(l=>l.trim()),candidato=detectado.trim();
  let titulo=candidato&&!encabezadoCancion(candidato)?candidato:sugerido;
  if(!titulo&&primero>=0&&!encabezadoCancion(lineas[primero]))titulo=lineas[primero].trim();
  if(primero>=0&&normalizar(lineas[primero])===normalizar(titulo))lineas.splice(primero,1);
  return {titulo:titulo||'Canción sin título',letra:textoLimpio(lineas.join('\n'))};
}
export function textoDesdePDF(items){
  const filas=[];
  for(const item of items.filter(i=>typeof i.str==='string'&&i.str.trim())){
    const y=item.transform?.[5]||0,x=item.transform?.[4]||0,alto=Math.abs(item.height||item.transform?.[3]||12);
    let fila=filas.find(f=>Math.abs(f.y-y)<Math.max(2,Math.min(f.alto,alto)*.3));
    if(!fila){fila={y,alto,items:[]};filas.push(fila);}fila.items.push({x,str:item.str});fila.alto=Math.max(fila.alto,alto);
  }
  filas.sort((a,b)=>b.y-a.y);
  const gaps=filas.slice(1).map((f,i)=>Math.abs(filas[i].y-f.y)).filter(n=>n>2).sort((a,b)=>a-b);
  const normal=gaps[Math.floor(gaps.length/2)]||16;
  return filas.map((f,i)=>(i&&Math.abs(filas[i-1].y-f.y)>normal*1.6?'\n':'')+f.items.sort((a,b)=>a.x-b.x).map(i=>i.str).join(' ')).join('\n').trim();
}
async function leerPaginasArchivo(archivo,progreso=()=>{}){
  const blob=await blobArchivo(archivo),tipo=archivo.tipo||tipoArchivo(archivo.file||archivo),nombre=archivo.nombre||archivo.file?.name||'Letra';
  const sugerido=nombre.replace(/\.[^.]+$/,'').replace(/[-_]/g,' '),resultados=[];
  if(tipo==='txt'){const bruto=await blob.text();return [{...separarTituloLetra(bruto,sugerido),bruto,pagina:1,total:1}];}
  async function leerCanvas(c,items=null,vp=null){
    const layout=distribucionLetra(c.getContext('2d').getImageData(0,0,c.width,c.height));
    const partes=[];
    if(items){
      const ubicados=items.filter(i=>i.str?.trim()).map(item=>{const [x,y]=vp.convertToViewportPoint(item.transform[4],item.transform[5]);return {...item,height:item.height*vp.scale,transform:[1,0,0,item.height*vp.scale,x,-y],cx:x+item.width*vp.scale/2,cy:y-item.height*vp.scale/2};});
      for(const r of layout.regiones)partes.push(textoDesdePDF(ubicados.filter(i=>i.cx>=r.x&&i.cx<r.x+r.w&&i.cy>=r.y&&i.cy<r.y+r.h)));
    }else{
      for(const r of layout.regiones){const recorte=document.createElement('canvas');recorte.width=r.w;recorte.height=r.h;recorte.getContext('2d').drawImage(c,r.x,r.y,r.w,r.h,0,0,r.w,r.h);
        try{partes.push(await reconocerImagen(await new Promise(resolve=>recorte.toBlob(resolve,'image/png'))));}finally{recorte.width=recorte.height=1;}}
    }
    const bruto=partes.filter(Boolean).join('\n\n');
    // El encabezado de la hoja es independiente de la primera estrofa.
    let detectado='';
    if(layout.regiones[0]?.encabezado)detectado=partes[0]?.split('\n').find(l=>l.trim())||'';
    else if(items){
      const orden=items.filter(i=>i.str?.trim()).map(i=>({...i,pt:vp.convertToViewportPoint(i.transform[4],i.transform[5])})).sort((a,b)=>a.pt[1]-b.pt[1]||a.pt[0]-b.pt[0]);
      const primero=orden[0];
      if(primero&&primero.pt[1]<c.height*.16){
        const fila=orden.filter(i=>Math.abs(i.pt[1]-primero.pt[1])<3).sort((a,b)=>a.pt[0]-b.pt[0]);detectado=fila.map(i=>i.str).join(' ');
      }
    }else detectado=bruto.split('\n').find(l=>l.trim())||'';
    if(encabezadoCancion(detectado))detectado='';
    return {...separarTituloLetra(bruto,sugerido,detectado),bruto,detectado};
  }
  if(tipo==='imagen'){
    progreso('Leyendo '+nombre+'…');const c=await canvasImagen(blob);
    try{return [{...await leerCanvas(c),pagina:1,total:1}];}finally{c.width=c.height=1;}
  }
  await bibliotecasArchivos();const pdf=await window.pdfjsLib.getDocument({data:new Uint8Array(await blob.arrayBuffer()),isEvalSupported:false}).promise;
  try{for(let n=1;n<=pdf.numPages;n++){
    progreso('Leyendo '+nombre+' · hoja '+n+' de '+pdf.numPages+'…');
    const pagina=await pdf.getPage(n),contenido=await pagina.getTextContent(),base=pagina.getViewport({scale:1}),tiene=contenido.items.map(i=>i.str||'').join('').trim().length>15;
    const vp=pagina.getViewport({scale:Math.min(tiene?1.6:2.5,(tiene?1300:2200)/Math.max(base.width,base.height))}),c=document.createElement('canvas');c.width=Math.ceil(vp.width);c.height=Math.ceil(vp.height);
    try{await pagina.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;resultados.push({...await leerCanvas(c,tiene?contenido.items:null,vp),pagina:n,total:pdf.numPages});}
    finally{c.width=c.height=1;pagina.cleanup();}
  }}finally{await pdf.destroy();}
  return resultados;
}
export function cancionesPorPaginas(paginas,archivos,unaPorHoja=true){
  if(unaPorHoja)return paginas.map(p=>({titulo:p.titulo,letra:p.letra,tituloSeparado:true,archivos:archivos.filter(a=>a.origenLectura===p.origenLectura).map(a=>a.tipo==='pdf'?{...a,paginas:[p.pagina],totalPaginas:p.total}:a)}));
  if(!paginas.length)return [];
  const primero=paginas[0],letras=paginas.map((p,i)=>i?separarTituloLetra(p.bruto,'',primero.titulo).letra:p.letra);
  return [{titulo:primero.titulo,letra:letras.join('\n\n'),tituloSeparado:true,archivos:archivos.map(a=>{const {paginas,...resto}=a;return resto;})}];
}
function bloquesCancion(c){return ordenLocal.get(c.id)||estrofasCancion(c.letra,c.clasificar!==false,c.tituloSeparado?'':c.titulo);}
function textoConBloques(bloques){return bloques.map(b=>`[${b.rotulo}]\n${b.texto}`).join('\n\n');}

async function escuchar(){
  const uid=window.__UID||'';if(dejarEscucha&&escuchaUid===uid)return;
  dejarEscucha?.();dejarEscucha=null;escuchaUid=uid;
  if(!window.__FB?.db)throw new Error('Esperá a que se cargue la sesión y volvé a entrar.');
  const {escucharPublicaciones}=await import('../visibilidad-publicaciones.js');
  dejarEscucha=escucharPublicaciones(window.__FB.db,'ediciones',(datos,listo)=>{
    if(listo===false)return;
    const items=Object.entries(datos||{}).map(([id,d])=>({...d,id}));
    canciones=items.filter(c=>c.tipo==='cancionero').sort((a,b)=>String(a.titulo).localeCompare(String(b.titulo),'es',{sensitivity:'base',numeric:true}));
    videos=items.filter(c=>c.tipo==='cancionero-fondo'&&!c.archivada);importados=items.filter(c=>c.tipo==='cancionero-archivo');
    const abierto=canciones.find(c=>c.id===cancionAbierta?.id);
    if(abierto)cancionAbierta=abierto;
    pintarCatalogo();if(documentoAbierto?.tipo==='cancion')pintarLetra();aviso('');
  },error=>aviso('No pude cargar las canciones. Revisá la conexión. '+(error?.message||''),true));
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
function construirMesa(){
  root.innerHTML=`<div class="can-barra can-barra-general"><h1 class="can-marca">${icono('music')} Cancionero</h1><label class="can-buscar">${icono('magnifying-glass')}<input id="canBuscar" type="search" value="${h(consulta)}" placeholder="Buscar título, letra o archivo…" aria-label="Buscar canciones"></label>${admin()?`<button class="can-btn can-principal" id="canAgregarLetra">${icono('plus')} Agregar letra</button>`:''}<button class="can-btn" id="canAbrirFondos">${icono('panorama')} Fondos</button><button class="can-btn" id="canAbrirBiblia">${icono('book-bible')} Biblia</button><button class="can-btn" id="canArchivos">${icono('folder-open')} Archivos originales</button><button class="can-btn" id="canDescargas">${icono('download')} Descargar</button>${colaborador()?`<button class="can-btn" id="canControlarPC">${icono('mobile-screen-button')} Controlar PC</button>`:''}</div>
    <div class="can-barra can-controles"><div class="can-modos" role="group" aria-label="Seleccionar texto por"><button data-modo="palabra">Palabra</button><button data-modo="renglon">Renglón</button><button data-modo="parrafo">Párrafo</button><button data-modo="libre">Libre</button></div><span class="can-separador"></span><button class="can-btn can-icono" id="canAnterior" aria-label="Anterior">${icono('chevron-left')}</button><span class="can-contador" id="canUnidadEstado">Elegí un bloque</span><button class="can-btn can-icono" id="canSiguiente" aria-label="Siguiente">${icono('chevron-right')}</button><label class="can-ajuste">Letra <span class="can-paso"><button id="canMenos" aria-label="Achicar letra">−</button><input id="canTamano" type="number" min="18" max="160" aria-label="Tamaño de letra"><button id="canMas" aria-label="Agrandar letra">+</button></span></label><button class="can-btn" id="canFuentes">${icono('font')} Fuentes</button><button class="can-btn can-icono" id="canNegrita" aria-label="Negrita">B</button><button class="can-btn can-icono" id="canCursiva" aria-label="Cursiva"><i>I</i></button><button class="can-btn can-icono" id="canSubrayado" aria-label="Subrayar"><u>U</u></button><label class="can-ajuste" title="Color de la letra"><input id="canColor" type="color" value="#ffffff" aria-label="Color de la letra"></label><label class="can-ajuste">Renglones <span class="can-paso"><button id="canLineaMenos" aria-label="Menos separación entre renglones">−</button><input id="canInterlinea" type="number" min="0.9" max="2.4" step="0.05" aria-label="Separación entre renglones"><button id="canLineaMas" aria-label="Más separación entre renglones">+</button></span></label><label class="can-ajuste">Palabras <span class="can-paso"><button id="canPalabraMenos" aria-label="Menos separación entre palabras">−</button><input id="canEspacio" type="number" min="0" max="35" aria-label="Separación entre palabras"><button id="canPalabraMas" aria-label="Más separación entre palabras">+</button></span></label></div>
    <div class="can-mesa"><section class="can-panel can-catalogo"><header class="can-panel-cabecera"><h2>Canciones</h2><small id="canCoincidencias"></small><button class="can-btn can-icono" id="canArchivo" aria-label="Ver archivadas" title="Ver archivadas">${icono('box-archive')}</button></header><div class="can-scroll"><div id="canLista" class="can-lista"></div></div><div class="can-panel-acciones"><label class="can-ajuste"><input id="canTodas" type="checkbox"> Todas</label><small id="canElegidas"></small></div></section>
    <section class="can-panel can-previa"><header class="can-panel-cabecera"><h2>Vista previa</h2><span class="can-spacer"></span><small id="canEstadoSalida">Salida cerrada</small></header><div class="can-preview-cuerpo">${escenaHTML('canEscenaPreview')}<div class="can-previa-info"><strong id="canPreviewTitulo">Seleccioná texto de la derecha</strong><span id="canPantallaValor"></span></div><div id="canPartes" class="can-pantallas"></div><div class="can-fila"><button class="can-btn can-principal" id="canAbrirSalida">${icono('display')} Proyectar</button><button class="can-btn can-icono" id="canCompleta" aria-label="Pantalla completa de la salida" title="Pantalla completa de la salida">${icono('expand')}</button><button class="can-btn" id="canNegro">${icono('moon')} Negro</button><button class="can-btn can-icono" id="canCerrarSalida" aria-label="Cerrar proyección" title="Cerrar proyección">${icono('stop')}</button></div><label class="can-ajuste">Oscurecer fondo <input id="canVelo" type="range" min="0" max="90" value="50" aria-label="Oscurecer fondo"></label><div id="canRemotoEstado" class="can-remoto"></div>${colaborador()?`<button class="can-btn" id="canActivarRemoto">${icono('mobile-screen-button')} Controlar desde el celular</button>`:''}</div></section>
    <section class="can-panel can-letras"><header class="can-panel-cabecera can-letra-cabecera"><h2 id="canLetraTitulo">Letra completa</h2><div class="can-acciones"><button class="can-btn can-icono" id="canLecturaMenos" aria-label="Achicar letra de lectura">A−</button><button class="can-btn can-icono" id="canLecturaMas" aria-label="Agrandar letra de lectura">A+</button><button class="can-btn" id="canEditar" ${admin()?'':'hidden'}>${icono('pen')} Editar</button><button class="can-btn" id="canGuardarOrden" hidden>${icono('check')} Guardar orden</button></div></header><div class="can-scroll can-hoja" id="canLetra"><div class="can-vacio"><strong>Elegí una canción</strong><p>La letra se abre completa acá. Tocá una palabra, un renglón o un párrafo para verlo en la vista previa.</p></div></div><div class="can-panel-acciones"><span class="can-ayuda" id="canLetraAyuda">Podés revisar canciones sin cambiar lo que está proyectado.</span></div></section></div>
    <div class="can-barra-estado"><div id="canEstado" class="can-estado" role="status" aria-live="polite"></div></div>`;
  $('canBuscar').oninput=e=>{consulta=normalizar(e.target.value);pintarCatalogo();};
  $('canAgregarLetra')?.addEventListener('click',()=>abrirImportacion());$('canAbrirFondos').onclick=abrirFondos;$('canArchivos').onclick=abrirArchivos;$('canDescargas').onclick=()=>abrirDescargas();
  $('canAbrirBiblia').onclick=abrirBiblia;$('canControlarPC')?.addEventListener('click',elegirPC);
  $('canArchivo').onclick=()=>{archivadas=!archivadas;$('canArchivo').setAttribute('aria-pressed',String(archivadas));pintarCatalogo();};
  $('canTodas').onchange=e=>{for(const c of cancionesVisibles())e.target.checked?seleccion.add(c.id):seleccion.delete(c.id);pintarCatalogo();};
  root.querySelectorAll('[data-modo]').forEach(b=>b.onclick=()=>{modo=b.dataset.modo;unidadActual=-1;unidadesElegidas.clear();pintarLetra();pintarControles();});
  $('canAnterior').onclick=()=>accionProyector('anterior');$('canSiguiente').onclick=()=>accionProyector('siguiente');
  for(const [id,campo,delta] of [['canMenos','tamano',-4],['canMas','tamano',4],['canLineaMenos','interlinea',-.05],['canLineaMas','interlinea',.05],['canPalabraMenos','espacio',-1],['canPalabraMas','espacio',1]])$(id).onclick=()=>cambiarEstilo(campo,(proyeccion?.[campo]??preferencias()[campo])+delta);
  for(const [id,campo]of [['canTamano','tamano'],['canInterlinea','interlinea'],['canEspacio','espacio'],['canColor','color']])$(id).onchange=e=>cambiarEstilo(campo,e.target.value);
  for(const [id,campo]of [['canNegrita','bold'],['canCursiva','italic'],['canSubrayado','under']])$(id).onclick=()=>cambiarEstilo(campo,!(proyeccion?.[campo]??preferencias()[campo]));
  $('canFuentes').onclick=abrirFuentes;$('canAbrirSalida').onclick=abrirSalida;$('canCompleta').onclick=()=>{if(ventanaSalida&&!ventanaSalida.closed){try{ventanaSalida.document.documentElement.requestFullscreen().catch(()=>toast('Usá F11 en la ventana de salida para pantalla completa.'));}catch{toast('Usá F11 en la ventana de salida para pantalla completa.');}}else toast('Abrí primero la pantalla de proyección.');};
  $('canNegro').onclick=()=>accionProyector('negro');$('canCerrarSalida').onclick=terminarProyeccion;$('canVelo').oninput=e=>cambiarEstilo('velo',Number(e.target.value)/100);
  $('canEditar').onclick=()=>{if(cancionAbierta&&documentoAbierto?.tipo==='cancion')solicitarEdicion(cancionAbierta);};$('canGuardarOrden').onclick=guardarOrdenCancion;
  let lectura=21;for(const [id,d]of [['canLecturaMenos',-2],['canLecturaMas',2]])$(id).onclick=()=>{lectura=limitar(lectura+d,12,42);$('canLetra').style.setProperty('--can-lectura',lectura+'px');};
  $('canActivarRemoto')?.addEventListener('click',activarSesionRemota);
  root.onkeydown=tecladoMesa;new ResizeObserver(()=>{if(proyeccion)ajustarEscena($('canEscenaPreview'),proyeccion);}).observe($('canEscenaPreview'));
  if(!proyeccion)nuevaProyeccion('cancion','',[]);pintarCatalogo();pintarLetra();pintarControles();
}
function cancionesVisibles(){return canciones.filter(c=>!!c.archivada===archivadas&&(!consulta||consulta.split(/\s+/).every(p=>normalizar(c.titulo+' '+c.letra+' '+archivosDe(c).map(a=>a.nombre).join(' ')).includes(p))));}
function pintarCatalogo(){
  if(!$('canLista'))return;
  const lista=cancionesVisibles();$('canCoincidencias').textContent=lista.length+' coincidencias';$('canElegidas').textContent=seleccion.size?seleccion.size+' marcadas':'';
  $('canTodas').checked=!!lista.length&&lista.every(c=>seleccion.has(c.id));$('canTodas').indeterminate=seleccion.size>0&&!$('canTodas').checked;
  $('canLista').innerHTML=lista.map(c=>{
    const primero=bloquesCancion(c)[0]?.texto.split('\n').find(l=>l.trim())||'';
    return `<article class="can-catalogo-item"><div class="can-fila-item"><input type="checkbox" data-elegir="${h(c.id)}" aria-label="Marcar ${h(c.titulo)}" ${seleccion.has(c.id)?'checked':''}><button class="can-item" data-cancion="${h(c.id)}" aria-current="${c.id===cancionAbierta?.id}"><strong>${h(c.titulo)}</strong><small>${h(primero)}</small></button></div><div class="can-mini-acciones"><button data-descargar="${h(c.id)}" aria-label="Descargar ${h(c.titulo)}" title="Descargar">${icono('download')}</button>${admin()?`<button data-editar="${h(c.id)}" aria-label="Editar ${h(c.titulo)}" title="Editar">${icono('pen')}</button><button data-borrar="${h(c.id)}" aria-label="${c.archivada?'Restaurar':'Borrar'} ${h(c.titulo)}" title="${c.archivada?'Restaurar':'Borrar'}">${icono(c.archivada?'rotate-left':'trash-can')}</button>`:''}</div></article>`;
  }).join('')||'<div class="can-vacio"><p>'+ (consulta?'No hay coincidencias.':'Todavía no hay canciones. Usá Agregar letra.')+'</p></div>';
  $('canLista').querySelectorAll('[data-cancion]').forEach(b=>b.onclick=()=>abrirCancion(canciones.find(c=>c.id===b.dataset.cancion)));
  $('canLista').querySelectorAll('[data-descargar]').forEach(b=>b.onclick=()=>abrirDescargas([canciones.find(c=>c.id===b.dataset.descargar)]));
  $('canLista').querySelectorAll('[data-editar]').forEach(b=>b.onclick=()=>solicitarEdicion(canciones.find(c=>c.id===b.dataset.editar)));
  $('canLista').querySelectorAll('[data-borrar]').forEach(b=>b.onclick=()=>borrarCancion(canciones.find(c=>c.id===b.dataset.borrar)));
  $('canLista').querySelectorAll('[data-elegir]').forEach(b=>b.onchange=()=>{b.checked?seleccion.add(b.dataset.elegir):seleccion.delete(b.dataset.elegir);$('canElegidas').textContent=seleccion.size?seleccion.size+' marcadas':'';$('canTodas').checked=!!lista.length&&lista.every(c=>seleccion.has(c.id));$('canTodas').indeterminate=seleccion.size>0&&!$('canTodas').checked;});
}
function solicitarEdicion(c){if(c&&admin()&&confirm('¿Querés editar «'+c.titulo+'»?'))abrirEditor(c);}
async function borrarCancion(c){
  if(!c||!admin())return;const restaurar=!!c.archivada;
  if(!confirm(restaurar?'¿Restaurar «'+c.titulo+'»?':'¿Borrar «'+c.titulo+'» del cancionero? Podés recuperarla desde la papelera.'))return;
  try{await guardarRegistro(c.id,{archivada:!restaurar},Number(c.actualizado||c.ts));seleccion.delete(c.id);if(!restaurar&&cancionAbierta?.id===c.id){cancionAbierta=null;documentoAbierto=null;pintarLetra();}pintarCatalogo();toast(restaurar?'Canción restaurada.':'Canción enviada a la papelera.');}catch(e){aviso(e.message,true);}
}

async function abrirCancion(c){
  if(!c)return;cancionAbierta=c;documentoAbierto={tipo:'cancion',titulo:c.titulo,bloques:bloquesCancion(c).map(b=>({...b,columnas:[{etiqueta:'',texto:b.texto}]}))};
  unidadActual=-1;unidadesElegidas.clear();pintarCatalogo();pintarLetra();pintarControles();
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
function pintarLetra(){
  const host=$('canLetra');if(!host)return;
  if(!documentoAbierto){$('canEditar').disabled=true;$('canLetraTitulo').textContent='Letra completa';$('canGuardarOrden').hidden=true;host.innerHTML='<div class="can-vacio"><strong>Elegí una canción</strong><p>La letra se abre completa acá.</p></div>';return;}
  $('canLetraTitulo').textContent=documentoAbierto.titulo;$('canEditar').hidden=!admin()||documentoAbierto.tipo!=='cancion';
  $('canEditar').disabled=!cancionAbierta;$('canGuardarOrden').hidden=!admin()||!cancionAbierta||!ordenLocal.has(cancionAbierta.id)||documentoAbierto.tipo!=='cancion';
  if(documentoAbierto.tipo==='cancion'&&cancionAbierta)documentoAbierto.bloques=bloquesCancion(cancionAbierta).map(b=>({...b,columnas:[{etiqueta:'',texto:b.texto}]}));
  const bloques=documentoAbierto.bloques;unidades=construirUnidades(bloques,modo==='libre'?'renglon':modo);
  $('canLetraAyuda').textContent=modo==='libre'?'Seleccioná texto con el mouse o el dedo. Lo elegido aparece en la vista previa.':'Tocá para previsualizar. Ctrl suma selecciones; Shift marca un tramo. Las flechas recorren lo elegido.';
  if(!bloques.length){host.innerHTML='<div class="can-vacio"><strong>La letra todavía no está preparada</strong><p>El archivo original está disponible en Archivos originales. Podés leer sus hojas o editar la letra.</p></div>';return;}
  host.innerHTML=bloques.map((b,bi)=>{
    const indices=unidades.map((u,i)=>u.bloque===bi?i:-1).filter(i=>i>=0);
    const mover=admin()&&documentoAbierto.tipo==='cancion';
    const cabecera=`<header class="can-bloque-head"><span>${h(b.rotulo)}</span>${mover?`<span title="Arrastrar bloque">${icono('grip-vertical')}</span><button data-mover="${bi}" data-delta="-1" aria-label="Subir ${h(b.rotulo)}">${icono('chevron-up')}</button><button data-mover="${bi}" data-delta="1" aria-label="Bajar ${h(b.rotulo)}">${icono('chevron-down')}</button>`:''}</header>`;
    let cuerpo='';
    if(modo==='libre')cuerpo=b.columnas.map((c,ci)=>`${c.etiqueta?`<div class="can-rotulo-version">${h(c.etiqueta)}</div>`:''}<div class="can-libres" data-libre-bloque="${bi}" data-libre-col="${ci}">${h(c.texto)}</div>`).join('');
    else if(modo==='parrafo'){const i=indices[0];cuerpo=`<button type="button" class="can-unidad can-parrafo" data-unidad="${i}" aria-pressed="${unidadesElegidas.has(i)}">${b.columnas.map(c=>(c.etiqueta?`<span class="can-rotulo-version">${h(c.etiqueta)}</span><br>`:'')+h(c.texto)).join('<br><br>')}</button>`;}
    else cuerpo=b.columnas.map((c,ci)=>`${c.etiqueta?`<div class="can-rotulo-version">${h(c.etiqueta)}</div>`:''}<div class="${modo==='palabra'?'can-palabras':''}">${indices.filter(i=>unidades[i].columna===ci).map((i,n,delCol)=>`${modo==='palabra'&&n&&unidades[i].linea!==unidades[delCol[n-1]].linea?'<br>':''}<button type="button" class="can-unidad ${modo==='renglon'?'can-renglon':''}" data-unidad="${i}" aria-pressed="${unidadesElegidas.has(i)}">${h(unidades[i].columnas[0].texto)}</button>`).join(modo==='palabra'?' ':'')}</div>`).join('');
    return `<section class="can-bloque" data-bloque="${bi}" ${mover?'draggable="true"':''}>${cabecera}${cuerpo}</section>`;
  }).join('');
  host.querySelectorAll('[data-unidad]').forEach(b=>b.onclick=e=>elegirUnidad(Number(b.dataset.unidad),e));
  host.querySelectorAll('[data-mover]').forEach(b=>b.onclick=()=>moverBloque(Number(b.dataset.mover),Number(b.dataset.delta)));
  host.querySelectorAll('[draggable=true]').forEach(b=>{
    b.ondragstart=e=>{if(e.target.closest('button')||modo==='libre'){e.preventDefault();return;}e.dataTransfer.setData('text/can-bloque',b.dataset.bloque);e.dataTransfer.effectAllowed='move';b.classList.add('can-arrastrando');};
    b.ondragend=()=>host.querySelectorAll('.can-arrastrando,.can-destino').forEach(n=>n.classList.remove('can-arrastrando','can-destino'));
    b.ondragover=e=>{if(!e.dataTransfer.types.includes('text/can-bloque'))return;e.preventDefault();b.classList.add('can-destino');};
    b.ondragleave=()=>b.classList.remove('can-destino');
    b.ondrop=e=>{e.preventDefault();const i=Number(e.dataTransfer.getData('text/can-bloque')),j=Number(b.dataset.bloque);if(Number.isInteger(i)&&i!==j)moverBloque(i,j-i);};
  });
  host.onpointerup=()=>{if(modo!=='libre')return;requestAnimationFrame(()=>{
    const seleccionDOM=window.getSelection();if(!seleccionDOM?.rangeCount||!seleccionDOM.toString().trim())return;
    const rango=seleccionDOM.getRangeAt(0),columnas=new Map();let primero=null;
    host.querySelectorAll('[data-libre-bloque]').forEach(n=>{
      n.classList.remove('can-libre-elegido');if(!rango.intersectsNode(n))return;
      const parcial=rango.cloneRange();if(!n.contains(rango.startContainer))parcial.setStart(n,0);if(!n.contains(rango.endContainer))parcial.setEnd(n,n.childNodes.length);
      const texto=parcial.toString().trim();if(!texto)return;
      const bi=Number(n.dataset.libreBloque),ci=Number(n.dataset.libreCol),b=bloques[bi],etiqueta=b.columnas[ci].etiqueta;
      primero??={bi,ci,b};n.classList.add('can-libre-elegido');if(!columnas.has(etiqueta))columnas.set(etiqueta,[]);columnas.get(etiqueta).push(texto);
    });
    if(!primero)return;unidadesElegidas.clear();unidadActual=unidades.findIndex(u=>u.bloque===primero.bi&&u.columna===primero.ci);
    mostrarSeleccion([{rotulo:primero.b.rotulo,columnas:[...columnas].map(([etiqueta,textos])=>({etiqueta,texto:textos.join('\n\n')}))}]);
  });};
}
function moverBloque(i,delta){
  if(!admin()||!cancionAbierta)return;
  const bloques=bloquesCancion(cancionAbierta).map(b=>({...b})),j=i+delta;if(j<0||j>=bloques.length)return;
  const [b]=bloques.splice(i,1);bloques.splice(j,0,b);ordenLocal.set(cancionAbierta.id,bloques);unidadActual=-1;unidadesElegidas.clear();pintarLetra();
}
async function guardarOrdenCancion(){
  const c=cancionAbierta;if(!c||!admin()||!ordenLocal.has(c.id))return;
  const bloques=ordenLocal.get(c.id).map(b=>({...b}));
  try{const respaldo=await preguntarRespaldo(c);if(respaldo===null)return;await guardarRegistro(c.id,datosConRespaldo(c,{letra:textoConBloques(bloques),tituloSeparado:true},respaldo),Number(c.actualizado||c.ts));ordenLocal.delete(c.id);pintarLetra();toast('Orden de bloques guardado.');}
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
  const unidor=modo==='palabra'?' ':modo==='renglon'?'\n':'\n\n';
  mostrarSeleccion([{rotulo:elegidas[0].rotulo,columnas:[...columnas].map(([etiqueta,textos])=>({etiqueta,texto:textos.join(unidor)}))}]);pintarMarca();
}
function pintarMarca(){
  $('canLetra')?.querySelectorAll('[data-unidad]').forEach(b=>b.setAttribute('aria-pressed',String(unidadesElegidas.has(Number(b.dataset.unidad)))));
  if($('canUnidadEstado'))$('canUnidadEstado').textContent=unidadActual>=0?`${unidadActual+1} / ${unidades.length}`:'Elegí un bloque';
}
function mostrarSeleccion(bloques){
  const d=documentoAbierto;if(!d)return;
  nuevaProyeccion(d.tipo,d.titulo,bloques);proyeccion.cancionId=d.tipo==='cancion'?cancionAbierta?.id||'':'';
  proyeccion.documento=JSON.parse(JSON.stringify(d));proyeccion.version=d.version||'';proyeccion.biblia=d.biblia||null;proyeccion.unidad=unidadActual;proyeccion.modo=modo;
  actualizarProyeccion();
}
function tecladoMesa(e){
  if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest('input,textarea,select,[contenteditable=true]'))return;
  if(['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].includes(e.key)){e.preventDefault();accionProyector(e.key==='ArrowRight'||e.key==='ArrowDown'?'siguiente':'anterior');}
}
export function lineasProyeccion(texto,ancho,medir){
  const resultado=[];
  for(const original of String(texto||'').split('\n')){
    if(!original.trim()){resultado.push('');continue;}
    let linea='';for(const palabra of original.trim().split(/\s+/)){
      if(medir(linea?linea+' '+palabra:palabra)<=ancho){linea=linea?linea+' '+palabra:palabra;continue;}
      if(linea){resultado.push(linea);linea='';}
      if(medir(palabra)<=ancho){linea=palabra;continue;}
      for(const letra of palabra){if(linea&&medir(linea+letra)>ancho){resultado.push(linea);linea='';}linea+=letra;}
    }if(linea)resultado.push(linea);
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
    const ancho=b.columnas.length>1?650:1400;
    const columnas=b.columnas.map(c=>({...c,lineas:lineasProyeccion(c.texto,ancho,t=>medir(t)+(t.split(' ').length-1)*(opciones.espacio||0))}));
    const total=Math.max(1,...columnas.map(c=>Math.ceil(c.lineas.length/renglones)));
    for(let p=0;p<total;p++)pantallas.push({origen,fragmento:p,paginas:total,rotulo:b.rotulo,columnas:columnas.map(c=>({etiqueta:c.etiqueta,texto:c.lineas.slice(p*renglones,(p+1)*renglones).join('\n')}))});
  });return pantallas;
}
function preferencias(){
  let p={};try{p=JSON.parse(localStorage.getItem('va_can_proyeccion_v8')||'{}');}catch{}
  return {tamano:72,fuente:fuentesEditorImagen[0].css,interlinea:1.2,espacio:0,bold:true,italic:false,under:false,color:'#ffffff',velo:.5,fondo:null,...p};
}
function nuevaProyeccion(tipo,titulo,bloques){
  const previa=proyeccion||preferencias();
  proyeccion={...previa,token:previa.token||crypto.randomUUID(),tipo,titulo,bloques,pantallas:[],indice:0,negro:previa.negro||false};
  conectarCanalSalida();
  repaginar();
}
function conectarCanalSalida(){
  if(!proyeccion||canalToken===proyeccion.token)return;
  canal?.close();canal=null;canalToken=proyeccion.token;
  if(typeof BroadcastChannel==='function'){canal=new BroadcastChannel('va-proyeccion-'+canalToken);canal.onmessage=e=>recibirControl(e.data);}
}
function repaginar(conservar=false){
  if(!proyeccion)return;const anterior=proyeccion.pantallas[proyeccion.indice];
  const c=document.createElement('canvas'),ctx=c.getContext('2d');ctx.font=`${proyeccion.italic?'italic ':''}${proyeccion.bold?700:400} ${proyeccion.tamano}px ${proyeccion.fuente}`;
  proyeccion.pantallas=paginarPantallas(proyeccion.bloques,proyeccion.tamano,t=>ctx.measureText(t).width,proyeccion);
  proyeccion.indice=conservar&&anterior?Math.min(anterior.fragmento,Math.max(0,proyeccion.pantallas.length-1)):0;
}
function escenaHTML(id){return `<div id="${id}" class="can-escena"><video class="can-fondo-video" muted loop playsinline preload="metadata" aria-hidden="true"></video><img class="can-fondo-imagen" alt="" hidden><div class="can-velo"></div><div class="can-contenido"><header class="can-cita"></header><div class="can-columnas"></div><footer class="can-pie"></footer></div></div>`;}
function pintarEscena(escena,estado){
  if(!escena||!estado)return;
  const p=estado.pantallas?.[estado.indice],f=estado.fondo||{},video=escena.querySelector('video'),img=escena.querySelector('img');
  const esVideo=f.tipo==='video'||(!f.tipo&&/\.mp4(?:\?|$)/i.test(f.url||'')),url=urlSegura(f.url);
  escena.dataset.negro=String(!!estado.negro);escena.dataset.indice=String(estado.indice||0);
  if(esVideo&&url){
    img.hidden=true;video.hidden=false;if(video.dataset.url!==url){video.src=url;video.poster=urlSegura(f.poster);video.dataset.url=url;video.load();}
    video.muted=true;if(!estado.negro)video.play().catch(()=>{});else video.pause();
  }else{video.pause();video.hidden=true;if(video.dataset.url){video.removeAttribute('src');video.load();delete video.dataset.url;}img.hidden=!url;if(url&&img.getAttribute('src')!==url)img.src=url;}
  escena.querySelector('.can-velo').style.opacity=String(estado.velo);
  escena.querySelector('.can-cita').textContent=estado.tipo==='biblia'?p?.rotulo||'':'';
  const columnas=escena.querySelector('.can-columnas');columnas.style.setProperty('--can-cols',String(p?.columnas?.length||1));
  columnas.innerHTML=(p?.columnas||[]).map(c=>`<section class="can-columna"><p>${h(c.texto||'')}</p>${c.etiqueta?`<footer class="can-version">${h(c.etiqueta)}</footer>`:''}</section>`).join('');
  const contenido=escena.querySelector('.can-contenido');Object.assign(contenido.style,{fontFamily:estado.fuente,color:estado.color,fontWeight:estado.bold?'700':'400',fontStyle:estado.italic?'italic':'normal',textDecoration:estado.under?'underline':'none'});
  columnas.querySelectorAll('p').forEach(n=>{n.style.lineHeight=estado.interlinea;n.style.wordSpacing=((estado.espacio||0)/(estado.tamano||72))+'em';n.style.textShadow='0 .025em .06em #000c';});
  escena.querySelector('.can-pie').textContent=estado.tipo==='biblia'?'':estado.titulo||'';ajustarEscena(escena,estado);
}
function ajustarEscena(escena,estado){if(!escena)return;const r=escena.getBoundingClientRect();escena.querySelector('.can-contenido').style.fontSize=(estado.tamano*Math.min(r.width/1600,r.height/900))+'px';}
function pintarControles(){
  if(!root||!proyeccion||!$('canVelo'))return;
  root.querySelectorAll('[data-modo]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.modo===modo)));
  for(const [id,campo]of [['canTamano','tamano'],['canInterlinea','interlinea'],['canEspacio','espacio'],['canColor','color']])if($(id))$(id).value=proyeccion[campo];
  for(const [id,campo]of [['canNegrita','bold'],['canCursiva','italic'],['canSubrayado','under'],['canNegro','negro']])$(id)?.setAttribute('aria-pressed',String(!!proyeccion[campo]));
  $('canVelo').value=Math.round(proyeccion.velo*100);$('canPreviewTitulo').textContent=proyeccion.titulo||'Seleccioná texto de la derecha';
  $('canPantallaValor').textContent=proyeccion.pantallas.length?`${proyeccion.indice+1} / ${proyeccion.pantallas.length}`:'';
  $('canEstadoSalida').textContent=remoto&&!remoto.host?'Controlando PC':ventanaSalida&&!ventanaSalida.closed?'Proyectando':'Salida cerrada';
  $('canPartes').innerHTML=proyeccion.pantallas.length>1?proyeccion.pantallas.map((p,i)=>`<button data-parte="${i}" aria-current="${i===proyeccion.indice}">Parte ${i+1}</button>`).join(''):'';
  $('canPartes').querySelectorAll('[data-parte]').forEach(b=>b.onclick=()=>{proyeccion.indice=Number(b.dataset.parte);actualizarProyeccion();});
  pintarMarca();pintarRemoto();
}
function cambiarEstilo(campo,valor){
  if(!proyeccion)nuevaProyeccion('cancion','',[]);
  const rangos={tamano:[18,160],interlinea:[.9,2.4],espacio:[0,35],velo:[0,.9]};
  if(rangos[campo])valor=limitar(valor,...rangos[campo]);
  proyeccion[campo]=valor;repaginar(true);actualizarProyeccion();
  if(['fuente','bold','italic'].includes(campo)&&document.fonts){
    const fuente=`${proyeccion.italic?'italic ':''}${proyeccion.bold?700:400} ${proyeccion.tamano}px ${proyeccion.fuente}`;
    document.fonts.load(fuente).then(()=>{if(proyeccion&&`${proyeccion.italic?'italic ':''}${proyeccion.bold?700:400} ${proyeccion.tamano}px ${proyeccion.fuente}`===fuente){repaginar(true);actualizarProyeccion();}}).catch(()=>{});
  }
}
function actualizarProyeccion(){
  if(!proyeccion)return;pintarEscena($('canEscenaPreview'),proyeccion);pintarControles();enviarSalida();programarRemoto();
  try{const p={};for(const k of ['tamano','fuente','interlinea','espacio','bold','italic','under','color','velo','fondo'])p[k]=proyeccion[k];localStorage.setItem('va_can_proyeccion_v8',JSON.stringify(p));}catch{}
}
function accionProyector(accion){
  if(!proyeccion)return;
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
  enviarSalida();pintarControles();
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
  const d=dialogo('canFuentesDialogo','Fuentes',`<div class="can-fonts">${fuentesEditorImagen.map((f,i)=>`<button class="can-btn" data-fuente="${i}" style="font-family:${h(f.css)}" aria-pressed="${proyeccion?.fuente===f.css}">${h(f.nombre)}</button>`).join('')}</div>`);
  d.querySelectorAll('[data-fuente]').forEach(b=>b.onclick=async()=>{
    const f=fuentesEditorImagen[Number(b.dataset.fuente)];try{await document.fonts.load(`${proyeccion?.bold?700:400} 72px ${f.css}`);}catch{}
    cambiarEstilo('fuente',f.css);d.querySelectorAll('[data-fuente]').forEach(n=>n.setAttribute('aria-pressed',String(n===b)));
  });d.showModal();
}
async function abrirFondos(){
  const {urlMiniaturaImagen}=await archivosApp();
  const d=dialogo('canFondosDialogo','Fondos para proyectar',`<div class="can-fila"><button class="can-btn" data-categoria="pixabay">Videos de Pixabay</button><button class="can-btn" data-categoria="videos">Mis videos y subidos</button><button class="can-btn" data-categoria="paisajes">Paisajes</button><button class="can-btn" data-categoria="acuarelas">Acuarelas</button><button class="can-btn" data-categoria="tarjetas">Tarjetas</button>${admin()?`<button class="can-btn can-principal" id="canSubirFondo">${icono('plus')} Agregar video o imagen</button><input id="canArchivoFondo" type="file" accept="video/mp4,video/webm,image/png,image/jpeg,image/webp,.mp4,.webm" hidden>`:''}<button class="can-btn" id="canFondoLiso">Sin fondo</button></div><div id="canGaleriaFondos" class="can-biblioteca"></div><div id="canFondosEstado" class="can-estado" role="status"></div><p class="can-ayuda">Paisajes, Acuarelas y Tarjetas son las mismas galerías de Biblia y Devocionales.</p>`);
  let categoria='pixabay',cerrarPixabay=null;
  const aplicarFondo=f=>{if(!proyeccion)nuevaProyeccion('cancion','',[]);proyeccion.fondo=f;actualizarProyeccion();};
  function pintar(){
    cerrarPixabay?.();cerrarPixabay=null;
    d.querySelectorAll('[data-categoria]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.categoria===categoria)));
    if(categoria==='pixabay'){
      cerrarPixabay=montarPixabay($('canGaleriaFondos'),{worker:WORKER,usar:aplicarFondo,cuenta:{uid:window.__UID||'',api:window.__FB_API,db:window.__FB?.db,uidActual:()=>window.__UID},descartado:item=>{if(proyeccion?.fondo?.pixabayId===item.id)aplicarFondo(null);}});return;
    }
    const lista=categoria==='videos'?videos.map(v=>({id:v.id,titulo:v.titulo,url:urlSegura(v.url),tipo:v.medio||'video',poster:v.poster})):
      (window.vaFondosObtenerItems?.(categoria)||window.__VA_FONDOS_BASE_PENDIENTE?.[categoria]?.map(url=>({url}))||[]).map((f,i)=>({id:'galeria-'+categoria+'-'+i,titulo:f.nombre||'Fondo '+(i+1),url:urlSegura(f.url),tipo:'imagen',poster:urlSegura(urlMiniaturaImagen(f.url,f.miniaturaUrl||''))}));
    $('canGaleriaFondos').innerHTML=lista.map((f,i)=>`<button class="can-fondo" data-fondo="${i}" aria-pressed="${proyeccion?.fondo?.url===f.url}">${f.poster?`<img src="${h(f.poster)}" alt="" loading="lazy">`:f.tipo==='imagen'?`<img src="${h(f.url)}" alt="" loading="lazy">`:`<div class="can-fondo-mini">${icono('film')}</div>`}<span>${h(f.titulo)}</span></button>`).join('')||'<p class="can-ayuda">La galería todavía se está cargando. Volvé a tocar la categoría.</p>';
    $('canGaleriaFondos').querySelectorAll('[data-fondo]').forEach(b=>b.onclick=()=>{aplicarFondo(lista[Number(b.dataset.fondo)]);pintar();});
  }
  d.querySelectorAll('[data-categoria]').forEach(b=>b.onclick=()=>{categoria=b.dataset.categoria;pintar();});
  $('canFondoLiso').onclick=()=>{if(!proyeccion)nuevaProyeccion('cancion','',[]);proyeccion.fondo=null;actualizarProyeccion();pintar();};
  $('canSubirFondo')?.addEventListener('click',()=>$('canArchivoFondo').click());
  $('canArchivoFondo')?.addEventListener('change',async e=>{
    const file=e.target.files[0];if(!file)return;const tipo=/^video\//.test(file.type)||/\.(mp4|webm)$/i.test(file.name)?'video':'imagen';
    if(file.size>100*1024*1024)return aviso('Elegí un fondo de hasta 100 MB.',true,$('canFondosEstado'));
    const boton=$('canSubirFondo');boton.disabled=true;
    try{aviso('Guardando fondo…',false,$('canFondosEstado'));const {subirArchivoR2}=await archivosApp(),r=await subirArchivoR2(file,'cancionero/fondos',Date.now()+'_'+nombreArchivo(file.name));
      const id='can_fondo_'+crypto.randomUUID().replace(/-/g,'');await guardarRegistro(id,{tipo:'cancionero-fondo',rama:'cancionero',titulo:file.name.replace(/\.[^.]+$/,''),url:r.url,medio:tipo,archivada:false});
      categoria='videos';pintar();aviso('Fondo guardado.',false,$('canFondosEstado'));
    }catch(error){aviso(error.message,true,$('canFondosEstado'));}finally{boton.disabled=false;e.target.value='';}
  });
  const cambios=()=>{if(categoria!=='videos'&&categoria!=='pixabay')pintar();};window.addEventListener('va-fondos-actualizados',cambios);d.addEventListener('close',()=>{cerrarPixabay?.();window.removeEventListener('va-fondos-actualizados',cambios);},{once:true});d.showModal();pintar();
}
async function abrirEditor(c=null,textoInicial=''){
  if(!admin())return;
  let cambio=false,enCurso=false;editando=true;
  const inicial=c?(ordenLocal.has(c.id)?textoConBloques(ordenLocal.get(c.id)):c.tituloSeparado?textoLimpio(c.letra):quitarTituloRepetido(c.letra,c.titulo)):textoInicial;
  const d=dialogo('canEditor',c?'Editar letra':'Pegar una letra',`<label class="can-campo">Título<input id="canEditorNombre" type="text" maxlength="160" value="${h(c?.titulo||'')}"></label><label class="can-campo can-editor-texto">Letra<textarea id="canEditorLetra" spellcheck="true" placeholder="Pegá la letra acá. Uní o separá los renglones con Enter.">${h(inicial||'')}</textarea></label><label class="can-ajuste"><input id="canEditorClasificar" type="checkbox" ${c?.clasificar!==false?'checked':''}> Mostrar nombres de estrofa, coro y puente</label><p class="can-ayuda">Usá [Estrofa], [Coro] o [Puente] para conservar los bloques. Podés unir renglones borrando el salto de línea.</p><div id="canEditorEstado" class="can-estado" role="status"></div>`,`${c&&Object.keys(c.respaldos||{}).length?`<button class="can-btn" id="canVerRespaldos">${icono('clock-rotate-left')} Respaldos</button>`:''}${c?`<button class="can-btn" id="canArchivar" style="margin-right:auto">${icono(c.archivada?'rotate-left':'box-archive')} ${c.archivada?'Restaurar':'Archivar'}</button>`:''}<button class="can-btn" id="canCancelarEditor">Cancelar</button><button class="can-btn can-principal" id="canGuardarEditor">${icono('check')} Guardar letra</button>`);d.classList.add('can-editor');
  d.querySelectorAll('input,textarea').forEach(n=>n.oninput=()=>{cambio=true;});
  $('canGuardarEditor').onclick=async()=>{
    if(enCurso)return;const titulo=$('canEditorNombre').value.trim(),letra=textoLimpio($('canEditorLetra').value);
    if(!titulo||!letra)return aviso('Completá el título y la letra.',true,$('canEditorEstado'));
    enCurso=true;d.querySelectorAll('button,input,textarea').forEach(n=>n.disabled=true);
    try{const conRespaldo=c?await preguntarRespaldo(c):false;if(conRespaldo===null)return;const id=c?.id||'can_'+crypto.randomUUID().replace(/-/g,''),datos={tipo:'cancionero',rama:'cancionero',titulo,letra,tituloSeparado:true,clasificar:$('canEditorClasificar').checked,archivos:archivosDe(c),archivada:!!c?.archivada};
      const guardada=await guardarRegistro(id,datosConRespaldo(c,datos,conRespaldo),c?Number(c.actualizado||c.ts):null);cambio=false;ordenLocal.delete(id);d.close();abrirCancion({...guardada,id});toast('Letra guardada.');
    }catch(e){aviso(e.message,true,$('canEditorEstado'));}finally{enCurso=false;d.querySelectorAll('button,input,textarea').forEach(n=>n.disabled=false);}
  };
  $('canVerRespaldos')?.addEventListener('click',()=>abrirRespaldos(c,r=>{$('canEditorNombre').value=r.titulo;$('canEditorLetra').value=r.letra;$('canEditorClasificar').checked=r.clasificar!==false;cambio=true;}));
  $('canCancelarEditor').onclick=()=>d.querySelector('[data-cerrar]').click();
  $('canArchivar')?.addEventListener('click',async()=>{
    if(!c.archivada&&!confirm('¿Archivar esta canción? Podés restaurarla desde Archivadas.'))return;
    try{await guardarRegistro(c.id,{archivada:!c.archivada},Number(c.actualizado||c.ts));cambio=false;d.close();toast(c.archivada?'Canción restaurada.':'Canción archivada.');}catch(e){aviso(e.message,true,$('canEditorEstado'));}
  });
  cerrarConCuidado(d,()=>cambio,()=>{editando=false;});d.addEventListener('cancel',e=>{if(enCurso)e.preventDefault();});d.showModal();(c?$('canEditorLetra'):$('canEditorNombre')).focus();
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
  const d=dialogo('canImportarDialogo',recuperar?'Preparar canciones del archivo':'Agregar letra',`<div class="can-fila"><button class="can-btn can-principal" id="canElegirArchivos">${icono('file-arrow-up')} Subir PDF o imágenes</button><button class="can-btn" id="canPegarLetra">${icono('file-lines')} Pegar texto en hoja blanca</button><input id="canFiles" type="file" accept="application/pdf,image/png,image/jpeg,image/webp,text/plain,.pdf,.png,.txt" multiple hidden></div><div id="canNombresArchivos" class="can-nota"></div><fieldset style="border:0;padding:0;margin:12px 0"><legend><strong>¿Cómo están organizadas las canciones?</strong></legend><label class="can-opcion"><input type="radio" name="canOrganizacion" value="hoja" checked><span>Una página o imagen por canción<small>Un PDF de 29 hojas genera 29 canciones separadas.</small></span></label><label class="can-opcion"><input type="radio" name="canOrganizacion" value="varias"><span>Una sola canción con varias páginas o imágenes<small>Las páginas se reúnen, en el orden del archivo, dentro de una sola letra.</small></span></label></fieldset><div class="can-fila"><button class="can-btn can-principal" id="canLeerImportacion">${icono('wand-magic-sparkles')} Leer y preparar canciones</button></div><div id="canImportacionEstado" class="can-estado" role="status"></div><div id="canImportacionFilas"></div>`,`<span class="can-ayuda" style="margin-right:auto">Los originales se conservan en Archivos originales.</span><button class="can-btn can-principal" id="canGuardarImportacion" hidden>${icono('check')} Guardar canciones</button>`);
  const pintarNombres=()=>{$('canNombresArchivos').textContent=archivos.length?archivos.map(a=>a.nombre).join(' · '):'Elegí el archivo o pegá una letra.';};pintarNombres();
  const bloquear=v=>{enCurso=v;d.querySelectorAll('button,input').forEach(n=>n.disabled=v);};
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
      filas=cancionesPorPaginas(paginas,archivos,unaPorHoja).map((f,i)=>({...f,id:'can_hoja_'+recibo.id.replace(/^can_archivo_/,'')+'_'+(unaPorHoja?'hoja':'varias')+'_'+i}));
      if(!filas.length)throw Error('No se encontraron páginas para importar. Los originales quedaron guardados.');
      $('canImportacionFilas').innerHTML=`<p class="can-nota"><strong>${filas.length} canciones preparadas.</strong> El título no forma parte de la letra. Revisá los nombres antes de guardar.</p><table class="can-tablas"><thead><tr><th>Canción</th><th>Hoja</th><th>Letra</th></tr></thead><tbody>${filas.map((f,i)=>`<tr><td><input type="text" data-titulo-importado="${i}" value="${h(f.titulo)}" aria-label="Título de la canción ${i+1}"></td><td>${f.archivos[0]?.paginas?.join(', ')||'—'}</td><td><details><summary>${estrofasCancion(f.letra).length} bloques</summary><div style="white-space:pre-wrap;max-height:220px;overflow:auto">${h(f.letra)}</div></details></td></tr>`).join('')}</tbody></table>`;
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
          if(!snap.exists()){const {id,...datos}=f;await guardarRegistro(id,{...datos,tipo:'cancionero',rama:'cancionero',clasificar:true,archivada:false,archivoOrigen:recibo.id});}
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
  const lista=originalesGuardados();const d=dialogo('canOriginalesDialogo','Archivos originales',`<p class="can-ayuda">Los PDF completos siguen acá aunque sus canciones estén divididas o archivadas. Desde Preparar canciones podés separar las hojas de un PDF que antes quedó como una sola ficha.</p><div>${lista.map((it,i)=>`<article class="can-archivo-item"><strong>${h(it.archivo.nombre)}</strong><small>${h(it.registro.titulo)}${it.registro.estado==='pendiente'?' · Lectura pendiente':''}</small><div class="can-fila"><button class="can-btn" data-ver-original="${i}">${icono('eye')} Ver archivo</button><button class="can-btn" data-descargar-original="${i}">${icono('download')} Descargar original</button>${admin()?`<button class="can-btn" data-recuperar-original="${i}">${icono('wand-magic-sparkles')} Preparar canciones</button>`:''}</div></article>`).join('')||'<div class="can-vacio"><p>No hay originales guardados en esta cuenta.</p></div>'}</div>`);
  d.querySelectorAll('[data-ver-original]').forEach(b=>b.onclick=()=>verOriginal(lista[Number(b.dataset.verOriginal)].archivo));
  d.querySelectorAll('[data-descargar-original]').forEach(b=>b.onclick=async()=>{const a=lista[Number(b.dataset.descargarOriginal)].archivo;try{await descargarBlob(await blobArchivo(a),a.nombre);}catch(e){toast(e.message);}});
  d.querySelectorAll('[data-recuperar-original]').forEach(b=>b.onclick=()=>{const it=lista[Number(b.dataset.recuperarOriginal)];d.close();abrirImportacion({archivos:[it.archivo],recibo:it.registro.tipo==='cancionero-archivo'?it.registro:null,origenCancion:it.registro.tipo==='cancionero'?it.registro:null});});d.showModal();
}

async function descargarBlob(blob,nombre) {
  if(window.AndroidVida?.descargarArchivoBase64){await window.AndroidVida.descargarArchivoBase64(await aBase64(blob),nombre,blob.type || 'application/octet-stream');return;}
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=nombre;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),45000);
}
export function lineasPDFCancion(cancion,tamano,ancho,medir,presentacion){
  const lineas=[],bloques=estrofasCancion(cancion.letra,cancion.clasificar!==false,cancion.tituloSeparado?'':cancion.titulo);
  bloques.forEach((b,i)=>{
    if(i)lineas.push({texto:'',alto:tamano*.6});
    if(cancion.clasificar!==false)lineas.push({texto:b.rotulo,tamano:tamano*.76,alto:tamano*1.08,rotulo:true});
    for(const linea of lineasProyeccion(b.texto,ancho,t=>medir(t,tamano,false)))lineas.push({texto:linea,tamano,alto:tamano*(presentacion==='acordes'?2.7:1.35)});
  });return lineas;
}
export function planearPDFCancion(cancion,presentacion,medir){
  const ancho=595.28,alto=841.89,margen=28,gap=16,titulo=lineasProyeccion(cancion.titulo,ancho-2*margen,t=>medir(t,16,true)),arriba=margen+titulo.length*21+16,abajo=alto-margen;
  const crear=(tamano,columnas)=>{
    const anchoCol=(ancho-2*margen-gap*(columnas-1))/columnas,lineas=lineasPDFCancion(cancion,tamano,anchoCol,medir,presentacion),paginas=[[]];let col=0,y=arriba;
    const pasar=()=>{col++;y=arriba;if(col===columnas){col=0;paginas.push([]);}};
    lineas.forEach((l,i)=>{if(!l.texto&&y+l.alto>abajo)return;const reserva=l.rotulo?l.alto+(lineas[i+1]?.alto||0):l.alto;if(y+reserva>abajo&&y>arriba)pasar();if(!l.texto&&y===arriba)return;paginas.at(-1).push({...l,x:margen+col*(anchoCol+gap),y});y+=l.alto;});
    return {ancho,alto,tamano,columnas,titulo,arriba,paginas};
  };
  let plan=crear(16,1);if(presentacion!=='una-pagina'||plan.paginas.length===1)return plan;
  plan=crear(16,3);if(plan.paginas.length===1)return plan;
  for(let tamano=15.5;tamano>=3;tamano-=.5){plan=crear(tamano,3);if(plan.paginas.length===1)return plan;}
  throw Error('La letra es demasiado larga para una hoja legible. Elegí renglones seguidos.');
}
export async function crearPDFCanciones(lista,progreso=()=>{},presentacion='seguidos'){
  await bibliotecasArchivos();const {PDFDocument}=window.PDFLib,doc=await PDFDocument.create();doc.setTitle(lista.length===1?lista[0].titulo:'Cancionero · Vida Abundante');
  const factor=3,c=document.createElement('canvas');c.width=Math.round(595.28*factor);c.height=Math.round(841.89*factor);const ctx=c.getContext('2d');
  const medir=(texto,tamano,bold)=>{ctx.font=(bold?'700 ':'400 ')+tamano+'px Arial';return ctx.measureText(texto).width;};
  try{for(let i=0;i<lista.length;i++){
    const cancion=lista[i];if(!cancion.letra?.trim())throw Error('Prepará primero la letra de «'+cancion.titulo+'». El original sigue en Archivos originales.');
    progreso('Preparando PDF · '+(i+1)+'/'+lista.length+' · '+cancion.titulo);
    const plan=planearPDFCancion(cancion,presentacion,medir);
    for(const lineas of plan.paginas){
      ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#ffffff';ctx.fillRect(0,0,c.width,c.height);ctx.setTransform(factor,0,0,factor,0,0);ctx.textBaseline='top';ctx.fillStyle='#111';ctx.font='700 16px Arial';plan.titulo.forEach((l,n)=>ctx.fillText(l,28,28+n*21));
      ctx.strokeStyle='#d4dce3';ctx.lineWidth=.5;ctx.beginPath();ctx.moveTo(28,plan.arriba-8);ctx.lineTo(567.28,plan.arriba-8);ctx.stroke();
      for(const l of lineas){if(!l.texto)continue;ctx.font=(l.rotulo?'700 ':'400 ')+l.tamano+'px Arial';ctx.fillStyle=l.rotulo?'#4c5b68':'#000';ctx.fillText(l.texto,l.x,l.y);}
      const blob=await new Promise(r=>c.toBlob(r,'image/png')),imagen=await doc.embedPng(new Uint8Array(await blob.arrayBuffer())),pagina=doc.addPage([plan.ancho,plan.alto]);pagina.drawImage(imagen,{x:0,y:0,width:plan.ancho,height:plan.alto});
      await new Promise(requestAnimationFrame);
    }
  }}finally{c.width=c.height=1;}
  return new Blob([await doc.save()],{type:'application/pdf'});
}
async function exportar(formato,lista,presentacion='seguidos'){
  if(enviando)return;if(!lista.length)return toast('Elegí una canción para descargar.');enviando=true;
  try{const nombre=lista.length===1?nombreArchivo(lista[0].titulo):'Cancionero-Vida-Abundante';let blob;
    if(formato==='pdf')blob=await crearPDFCanciones(lista,t=>aviso(t),presentacion);
    else blob=crearTXTCanciones(lista,presentacion);
    await descargarBlob(blob,nombre+'.'+formato);aviso('Descarga preparada.');
  }catch(e){aviso(e.message,true);}finally{enviando=false;}
}
export function crearTXTCanciones(lista,presentacion='seguidos'){
  const partes=lista.map(c=>{if(!c.letra?.trim())throw Error('Prepará primero la letra de «'+c.titulo+'».');const letra=c.tituloSeparado?textoLimpio(c.letra):quitarTituloRepetido(c.letra,c.titulo);return c.titulo+'\n\n'+(presentacion==='acordes'?letra.split('\n').map(l=>l.trim()?l+'\n':l).join('\n'):letra);});
  return new Blob(['\ufeff'+partes.join('\n\n────────────────────\n\n')],{type:'text/plain;charset=utf-8'});
}
function abrirDescargas(fijas=null){
  const predeterminado=seleccion.size?'marcadas':cancionAbierta?'actual':'todas';
  const d=dialogo('canDescargarDialogo',fijas?.length===1?'Descargar «'+fijas[0].titulo+'»':'Descargar canciones',`${fijas?'':`<label class="can-campo">Canciones<select id="canAlcanceDescarga">${seleccion.size?'<option value="marcadas">'+seleccion.size+' canciones marcadas</option>':''}${cancionAbierta?'<option value="actual">Canción abierta: '+h(cancionAbierta.titulo)+'</option>':''}${consulta?'<option value="busqueda">Todas las coincidencias de la búsqueda</option>':''}<option value="todas">Todo el cancionero</option></select></label>`}<strong>¿En qué formato querés descargar?</strong><div class="can-descarga-formatos"><label class="can-opcion"><input type="radio" name="canFormato" value="pdf" checked><span>PDF</span></label><label class="can-opcion"><input type="radio" name="canFormato" value="txt"><span>TXT</span></label></div><label class="can-campo">Presentación<select id="canPresentacion"><option value="seguidos">Renglones seguidos, uno debajo del otro</option><option value="acordes">Con espacio para agregar acordes</option><option value="una-pagina">Una sola página por canción · máximo 16 puntos</option></select></label><p id="canDescargaAyuda" class="can-ayuda">En una sola página, las letras largas pasan a tres columnas y reducen el tamaño para entrar completas.</p>`,`<button class="can-btn can-principal" id="canConfirmarDescarga">${icono('download')} Descargar</button>`);
  if($('canAlcanceDescarga'))$('canAlcanceDescarga').value=predeterminado;
  d.querySelectorAll('[name=canFormato]').forEach(n=>n.onchange=()=>{const txt=d.querySelector('[name=canFormato]:checked').value==='txt',op=$('canPresentacion').querySelector('[value="una-pagina"]');op.hidden=txt;op.disabled=txt;if(txt&&$('canPresentacion').value==='una-pagina')$('canPresentacion').value='seguidos';$('canDescargaAyuda').textContent=txt?'TXT conserva la letra editable con la separación elegida.':'En una sola página, las letras largas pasan a tres columnas y reducen el tamaño para entrar completas.';});
  $('canConfirmarDescarga').onclick=()=>{const a=$('canAlcanceDescarga')?.value,lista=fijas||(a==='actual'?[cancionAbierta]:a==='marcadas'?canciones.filter(c=>seleccion.has(c.id)):a==='busqueda'?cancionesVisibles():canciones.filter(c=>!c.archivada)),formato=d.querySelector('[name=canFormato]:checked').value,presentacion=$('canPresentacion').value;d.close();exportar(formato,lista,presentacion);};d.showModal();
}
export function datosConRespaldo(cancion,datos,guardar,key='respaldo_'+Date.now()+'_'+crypto.randomUUID().slice(0,8)){
  if(!cancion||!guardar)return datos;
  const copia={titulo:cancion.titulo||'',letra:cancion.letra||'',tituloSeparado:!!cancion.tituloSeparado,clasificar:cancion.clasificar!==false,archivos:archivosDe(cancion),fecha:Date.now()};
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
async function abrirBiblia(){
  if(typeof window.vaDatosBibliaProyeccion!=='function')return toast('La Biblia todavía se está cargando.');
  try{datosBiblia=await window.vaDatosBibliaProyeccion();await asegurarMesa();
    const d=dialogo('canBibliaDialogo','Elegir pasaje bíblico',`<div class="can-fila"><label class="can-campo">Libro<select id="canLibro">${datosBiblia.libros.map(l=>`<option ${l.nombre===datosBiblia.libro?'selected':''}>${h(l.nombre)}</option>`).join('')}</select></label><label class="can-campo">Capítulo<input id="canCapitulo" type="number" min="1" max="${datosBiblia.libros.find(l=>l.nombre===datosBiblia.libro)?.capitulos||150}" value="${datosBiblia.capitulo}"></label><label class="can-campo">Desde<input id="canDesde" type="number" min="1" value="${datosBiblia.seleccion?.length?Math.min(...datosBiblia.seleccion):1}"></label><label class="can-campo">Hasta<input id="canHasta" type="number" min="1" value="${datosBiblia.seleccion?.length?Math.max(...datosBiblia.seleccion):Math.max(...datosBiblia.filas.map(v=>v.numero))}"></label></div><div class="can-fila" id="canVersiones"><button class="can-btn" data-version="RV1960">RV1960</button><button class="can-btn" data-version="NTV">NTV</button><button class="can-btn" data-version="ambas">Ambas versiones</button></div><div id="canBibliaEstado" class="can-estado" role="status"></div>`,`<button class="can-btn can-principal" id="canAbrirPasaje">Abrir pasaje</button>`);
    let version=documentoAbierto?.tipo==='biblia'?documentoAbierto.version:datosBiblia.version||'RV1960';const pintar=()=>d.querySelectorAll('[data-version]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.version===version)));pintar();
    d.querySelectorAll('[data-version]').forEach(b=>b.onclick=()=>{version=b.dataset.version;pintar();});
    $('canLibro').onchange=e=>{$('canCapitulo').max=datosBiblia.libros.find(l=>l.nombre===e.target.value)?.capitulos||150;$('canCapitulo').value=1;$('canDesde').value=1;$('canHasta').value=1;};
    $('canAbrirPasaje').onclick=async()=>{
      try{const desde=Number($('canDesde').value),hasta=Number($('canHasta').value);if(!Number.isInteger(desde)||!Number.isInteger(hasta)||desde<1||hasta<desde)throw Error('Revisá el rango de versículos.');
        const datos=await window.vaDatosBibliaProyeccion({libro:$('canLibro').value,capitulo:Number($('canCapitulo').value)}),max=Math.max(...datos.filas.map(v=>v.numero));if(hasta>max)throw Error('Este capítulo llega hasta el versículo '+max+'.');
        datosBiblia=datos;const versiones=version==='ambas'?['RV1960','NTV']:[version];documentoAbierto={tipo:'biblia',titulo:datos.libro+' '+datos.capitulo,version,biblia:{libro:datos.libro,capitulo:datos.capitulo},bloques:datos.filas.filter(v=>v.numero>=desde&&v.numero<=hasta).map(v=>({rotulo:datos.libro+' '+datos.capitulo+':'+v.numero,columnas:versiones.map(etiqueta=>({etiqueta,texto:v[etiqueta]||''}))}))};
        unidadActual=-1;unidadesElegidas.clear();pintarLetra();pintarControles();d.close();
      }catch(e){aviso(e.message,true,$('canBibliaEstado'));}
    };d.showModal();
  }catch(e){toast(e.message);}
}
function estadoRemoto(){return {...estadoSalida(),documento:proyeccion.documento||documentoAbierto,unidadesElegidas:[...unidadesElegidas],modo,emisor:clienteRemoto,cambio:crypto.randomUUID(),fecha:Date.now()};}
function programarRemoto(){
  if(!remoto||remotoAplicando||!proyeccion?.pantallas.length)return;clearTimeout(remotoEnvio);const actual=remoto;
  remotoEnvio=setTimeout(async()=>{if(remoto!==actual||!colaborador())return;try{await window.__FB_API.set(window.__FB_API.ref(window.__FB.db,actual.ruta+'/estado'),estadoRemoto());}catch(e){aviso('No pude enviar el cambio a la PC. Revisá la conexión.',true);}},140);
}
function desconectarRemoto(){clearTimeout(remotoEnvio);remotoEnvio=null;if(!remoto)return;clearInterval(remoto.latido);remoto.dejar?.();remoto=null;}
async function cerrarSesionRemota(){const actual=remoto;if(!actual)return;try{await window.__FB_API.set(window.__FB_API.ref(window.__FB.db,actual.ruta+'/activa'),false);}catch{}desconectarRemoto();}
function pintarRemoto(){
  if(!$('canRemotoEstado'))return;
  const phone=remoto&&!remoto.host;
  for(const id of ['canAbrirSalida','canCompleta'])if($(id))$(id).hidden=!!phone;
  if($('canActivarRemoto'))$('canActivarRemoto').hidden=!!remoto||!colaborador();
  $('canRemotoEstado').innerHTML=remoto?(remoto.host?`PC vinculada · ${h(remoto.id.slice(0,8).toUpperCase())}. En el celular abrí Controlar PC con esta misma cuenta.`:`Controlando PC · ${h(remoto.id.slice(0,8).toUpperCase())}. <button class="can-btn" id="canDesconectarCel">Desconectar este celular</button>`):'';
  $('canDesconectarCel')?.addEventListener('click',()=>{desconectarRemoto();pintarControles();toast('La PC conserva su proyección.');});
}
async function activarSesionRemota(){
  if(!colaborador()||remoto)return;if(!proyeccion?.pantallas.length)return toast('Elegí primero el texto que vas a proyectar.');
  try{const id=crypto.randomUUID().replace(/-/g,''),ruta='proyeccionSesiones/'+window.__UID+'/'+id,api=window.__FB_API;
    await api.set(api.ref(window.__FB.db,ruta),{activa:true,creado:Date.now(),pcActivo:Date.now(),estado:estadoRemoto()});await conectarSesionRemota(id,true);pintarControles();toast('PC lista para controlar desde el celular.');
  }catch(e){aviso('No pude activar el control PC/celular. Revisá la conexión y las reglas de Firebase.',true);}
}
async function conectarSesionRemota(id,host=false){
  if(!colaborador())throw Error('El control remoto está disponible solo para colaboradores.');if(!/^[a-f0-9]{32}$/.test(id))throw Error('La sesión no es válida.');
  const api=window.__FB_API,ruta='proyeccionSesiones/'+window.__UID+'/'+id,snap=await api.get(api.ref(window.__FB.db,ruta));if(!snap.exists()||!snap.val().activa)throw Error('La PC ya no tiene esa proyección activa.');
  desconectarRemoto();const conexion={id,host,ruta,ultimo:'',revision:0};remoto=conexion;
  conexion.dejar=api.onValue(api.ref(window.__FB.db,ruta),async s=>{
    if(remoto!==conexion)return;const data=s.val();
    if(!data?.activa){desconectarRemoto();if(proyeccion){proyeccion.negro=true;enviarSalida();pintarEscena($('canEscenaPreview'),proyeccion);}try{ventanaSalida?.close();}catch{}ventanaSalida=null;pintarControles();toast('La proyección terminó.');return;}
    const estado=data.estado;if(!estado||estado.emisor===clienteRemoto||estado.cambio===conexion.ultimo)return;conexion.ultimo=estado.cambio;
    remotoAplicando=true;
    try{proyeccion=JSON.parse(JSON.stringify(estado));modo=estado.modo||'parrafo';documentoAbierto=estado.documento||null;cancionAbierta=canciones.find(c=>c.id===estado.cancionId)||null;unidadActual=Number.isInteger(estado.unidad)?estado.unidad:-1;unidadesElegidas=new Set(estado.unidadesElegidas||[]);pintarCatalogo();pintarLetra();pintarEscena($('canEscenaPreview'),proyeccion);pintarControles();enviarSalida();}
    finally{remotoAplicando=false;}
  },()=>aviso('Se perdió la conexión. La PC conserva el último texto.',true));
  if(host){conexion.latido=setInterval(()=>{if(remoto===conexion&&colaborador())api.set(api.ref(window.__FB.db,ruta+'/pcActivo'),Date.now()).catch(()=>{});},25000);await api.onDisconnect(api.ref(window.__FB.db,ruta+'/activa')).set(false);}
}
async function elegirPC(){
  if(!colaborador())return;
  const d=dialogo('canElegirPCDialogo','Controlar PC','<p class="can-ayuda">Iniciá la proyección en la PC con esta misma cuenta colaboradora.</p><div id="canListaPC" class="can-lista"></div><div id="canPCsEstado" class="can-estado" role="status"></div>');d.showModal();
  const api=window.__FB_API,dejar=api.onValue(api.ref(window.__FB.db,'proyeccionSesiones/'+window.__UID),s=>{const lista=Object.entries(s.val()||{}).filter(([,v])=>v.activa);$('canListaPC').innerHTML=lista.map(([id,v])=>`<button class="can-item" data-pc="${h(id)}">${h(v.estado?.titulo||'Pantalla de PC')}<small>${h(id.slice(0,8).toUpperCase())}</small></button>`).join('')||'<p>No hay pantallas activas.</p>';$('canListaPC').querySelectorAll('[data-pc]').forEach(b=>b.onclick=async()=>{try{await conectarSesionRemota(b.dataset.pc);d.close();}catch(e){aviso(e.message,true,$('canPCsEstado'));}});},e=>aviso('No pude consultar las pantallas. Revisá la conexión.',true,$('canPCsEstado')));d.addEventListener('close',dejar,{once:true});
}
function instalarAccesoBiblia(){const barra=$('accionesBiblia');if(!barra||$('canProyectarBiblia'))return;const b=document.createElement('button');b.id='canProyectarBiblia';b.type='button';b.className='accion-normal';b.title='Proyectar texto bíblico';b.setAttribute('aria-label',b.title);b.innerHTML=icono('display');b.onclick=abrirBiblia;barra.querySelector('.spacer')?.before(b);}
const salida=new URLSearchParams(location.search).get('salida');
if(salida&&document.documentElement.dataset.canSalida==='1')iniciarSalida(salida);
else{
  window.vaProyectarBiblia=abrirBiblia;window.vaProyectarCancion=async id=>{await asegurarMesa();const c=canciones.find(c=>c.id===id);if(c)abrirCancion(c);};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',instalarAccesoBiblia,{once:true});else instalarAccesoBiblia();
  let abierto=false;window.addEventListener('va-permisos-actualizados',async()=>{
    const cambioCuenta=!!escuchaUid&&escuchaUid!==(window.__UID||'');
    if(escuchaUid&&(cambioCuenta||!puedeLeer())){
      document.querySelectorAll('.can-dialog[open]').forEach(d=>d.close());
      cancionAbierta=null;documentoAbierto=null;seleccion.clear();unidadesElegidas.clear();ordenLocal.clear();
      if(proyeccion){proyeccion.negro=true;enviarSalida();}try{ventanaSalida?.close();}catch{}ventanaSalida=null;
    }
    if(!colaborador()&&remoto){desconectarRemoto();if(proyeccion){proyeccion.negro=true;enviarSalida();}try{ventanaSalida?.close();}catch{}ventanaSalida=null;}
    if(!puedeLeer()){dejarEscucha?.();dejarEscucha=null;escuchaUid='';canciones=[];videos=[];importados=[];seleccion.clear();if(root){root.replaceChildren();delete root.dataset.rol;}document.documentElement.classList.remove('can-trabajo');}
    else if(cambioCuenta&&root?.getClientRects().length)await mostrarCancionero();
    if(controlSolicitado&&colaborador()&&!abierto){abierto=true;try{await asegurarMesa();await escuchar();await conectarSesionRemota(controlSolicitado);}catch(e){toast(e.message);abierto=false;}}
  });
  window.addEventListener('beforeunload',()=>{if(remoto?.host)cerrarSesionRemota();if(proyeccion){proyeccion.negro=true;enviarSalida();}});
}
