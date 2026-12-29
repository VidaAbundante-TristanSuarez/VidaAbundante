import {urlMedioR2} from './medios-reproduccion.js?v=20261222-9';
import {escucharPublicaciones, puedeVerPublicacion} from "./visibilidad-publicaciones.js?v=20261222-11";
import { botonAdjuntosHTML } from './documentos-adjuntos.js?v=20261102-colectas-11';
import { ordenarArchivosPorPortada } from './agenda-archivos.js?v=20261109-medios-1';
import { referenciasHTML, referenciasDePublicacion, carruselImagenHTML } from "./publicaciones-imagen.js?v=20261109-medios-1";
import { normalizarUrlImagen, prepararCargaImagenes, urlMiniaturaImagen } from './carga-imagenes.js?v=20261109-medios-1';
import {
  ref,
  set,
  remove,
  onValue as onValueRed
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";
import {onAuthStateChanged} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import {leerLocal,guardarLocal,borrarLocal,sinRed} from "./sin-conexion-almacen.js?v=20261222-11";
import {snapshotLocal} from "./sin-conexion-lecturas.js?v=20261222-11";
import {onValue} from "./firebase-lecturas.js?v=20261222-11";

/* ================= COMPARTIDOS - FEED ================= */

let compartidosIniciado = false;
let compartidosEscuchaActiva = false;
let compartidosStatsEscuchaActiva = false;
let compartidosGuardadosEscuchaActiva = false;
let compartidosGuardadosUid = null;

let compartidosCache = [];
let compartidosStatsCache = {};
let compartidosGuardadosCache = {};

let compartidosImagenesGuardadasCache = {};
let compartidosImagenesGuardadasEscuchaActiva = false;
let compartidosImagenesGuardadasUid = null;

let compartidosDescargadosCache = {};
let compartidosDescargadosEscuchaActiva = false;
let compartidosDescargadosUid = null;

let compartidosDevocionalesCache = [];
let compartidosDevocionalesEscuchaActiva = false;
const compErroresFeed=new Map();

let compartidosSubidosCache = [];
let compartidosSubidosEscuchaActiva = false;

let compartidosOracionesCache = {};
let compartidosOracionesEscuchaActiva = false;

/* ================= ORACIONES GENERALES DE PUBLICACIONES ================= */
/* Devocionales mantienen su sistema actual; esto es para notas, imágenes,
   ediciones, RH y subidos/prédicas. */

let compartidosOracionesPublicacionesCache = {};
let compartidosOracionesPublicacionesEscuchaActiva = false;

let compOraListaActual = {};
let compOraEdicionActual = {
  key: "",
  id: "",
  data: null
};

let compartidosOcultosCache = {};
let compartidosOcultosEscuchaActiva = false;
let compPromosTimer = null;

let compartidosEdicionesCache = [];
let compartidosEdicionesEscuchaActiva = false;

let compFiltroActual = (() => {
  try {
    const params = new URLSearchParams(location.search);
    if (params.get("ver") === "compartidos" && params.get("filtro") === "todo") return "todo";
    return localStorage.getItem("vaCompFiltroActual") || "todo";
  } catch (e) {
    return "todo";
  }
})();

let compEdicionesExpandidas = false;
let compSubFiltroEdicionesActual = (() => {
  try {
    return localStorage.getItem("vaCompSubFiltroEdiciones") || "todo";
  } catch (e) {
    return "todo";
  }
})();

const COMP_AGENDA_FILTROS=[{id:'todo',label:'Todo'},{id:'predicas',label:'Prédicas'},{id:'eventos',label:'Eventos'},{id:'archivos',label:'Archivos'}];
let compSubFiltroAgendaActual='todo',compAgendaVista='todos',compAgendaAlbumActual='';
try{
  const filtro=localStorage.getItem('vaCompAgendaFiltro');
  if(COMP_AGENDA_FILTROS.some(f=>f.id===filtro))compSubFiltroAgendaActual=filtro;
  if(localStorage.getItem('vaCompAgendaVista')==='albumes')compAgendaVista='albumes';
}catch{}
let compAgendaArchivosVisibles=[],compAgendaAlbumesVisibles=[];
let compAgendaFecha='',compAgendaMesCalendario=new Date();

function compAgendaEsPredica(item){
  return item?.esPredica===true||compNormalizarEtiqueta(item?.etiqueta)==='predica'||!!compEsPredica(item);
}

function compArchivosAgenda(item={}){
  const raw=Array.isArray(item.archivos)?item.archivos:Object.values(item.archivos||{});
  const archivos=raw.length?raw:(item.url?[item]:[]);
  const vistos=new Set();
  return ordenarArchivosPorPortada(archivos.filter(a=>{
    const url=normalizarUrlImagen(a?.url);if(!url||vistos.has(url))return false;
    vistos.add(url);return true;
  }).map(a=>({...a,url:normalizarUrlImagen(a.url)})),item.portadaUrl||'');
}

function compTituloAlbumAgenda(item={}){
  return String(item.titulo||item.predicaTitulo||item.tituloPredica||item.descripcion||item.etiqueta||'Archivos de Agenda').trim();
}

function compFechaAlbumAgenda(fecha=''){
  const d=new Date(fecha+'T12:00:00');
  return Number.isNaN(d.getTime())?String(fecha||'Sin fecha'):d.toLocaleDateString('es-AR',{day:'numeric',month:'short',year:'numeric'});
}

function compAlbumesAgenda(items=[]){
  const grupos=new Map();
  for(const item of [...items].sort((a,b)=>compTs(a)-compTs(b))){
    const archivos=compArchivosAgenda(item);if(!archivos.length)continue;
    const titulo=compTituloAlbumAgenda(item),fecha=String(item.fechaEvento||'');
    const nombreReal=item.titulo||item.predicaTitulo||item.tituloPredica||item.descripcion;
    const key=JSON.stringify([fecha,nombreReal?compNormalizarEtiqueta(titulo):String(item._subidoId||item.id)]);
    if(!grupos.has(key))grupos.set(key,{key,titulo,fecha,archivos:[],portadaUrl:'',portadaActualizadaEn:0});
    const album=grupos.get(key);
    for(const archivo of archivos)album.archivos.push({archivo,item,albumKey:key});
    if(item.portadaUrl&&Number(item.portadaActualizadaEn||0)>album.portadaActualizadaEn){
      album.portadaUrl=item.portadaUrl;album.portadaActualizadaEn=Number(item.portadaActualizadaEn);
    }
  }
  return [...grupos.values()].map(album=>({...album,archivos:ordenarArchivosPorPortada(album.archivos,album.portadaUrl)})).sort((a,b)=>b.fecha.localeCompare(a.fecha));
}

function compTipoArchivoAgenda(archivo={}){
  const mime=String(archivo.mimeType||archivo.contentType||'').toLowerCase();
  const path=new URL(archivo.url,location.href).pathname;
  if(mime.startsWith('image/')||/\.(png|jpe?g|webp|gif|avif)$/i.test(path))return 'imagen';
  if(mime.startsWith('video/')||/\.(mp4|webm|mov)$/i.test(path))return 'video';
  if(mime.startsWith('audio/')||/\.(mp3|m4a|wav|ogg)$/i.test(path))return 'audio';
  if(mime.split(';')[0].trim()==='application/pdf'||/\.pdf$/i.test(path)||/\.pdf$/i.test(archivo.fileName||''))return 'pdf';
  return 'archivo';
}

function compPuedeEditarAgenda(){
  return !!compUidActual()&&!!(compEsAdmin()||window.__ES_COLABORADOR);
}

function compBotonEditarAgenda(item={}){
  if(!compPuedeEditarAgenda())return '';
  const id=item._subidoId||String(item.id||'').replace(/^sub_/, '');
  return `<button type="button" class="comp-agenda-editar" data-subido-id="${compEscape(id)}" onclick="compEditarAgenda(this.dataset.subidoId)" title="Editar y agregar imágenes" aria-label="Editar y agregar imágenes"><i class="fa-solid fa-pen" aria-hidden="true"></i></button>`;
}

window.compEditarAgenda=function(id){
  if(!compPuedeEditarAgenda()||!id)return;
  window.abrirEditarSubido?.(id);
};

function compAgendaCoincideCategoria(item,filtro=compSubFiltroAgendaActual){
  if(item?.tipo!=='subido')return false;
  if(filtro==='predicas')return compAgendaEsPredica(item);
  if(filtro==='eventos')return !compAgendaEsPredica(item)&&!['archivo','archivos'].includes(compNormalizarEtiqueta(item.etiqueta));
  if(filtro==='archivos')return compArchivosAgenda(item).length>0;
  return true;
}

function compFechaAgendaValida(fecha){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(fecha||''))return false;
  const d=new Date(fecha+'T12:00:00');
  return !Number.isNaN(d.getTime())&&compFechaAgendaClave(d)===fecha;
}

function compFechaAgendaClave(d){
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

function compFechasCalendarioAgenda(){
  const fechas=new Map();
  for(const item of compUnificarItems()){
    if(!compAgendaCoincideCategoria(item)||!compFechaAgendaValida(item.fechaEvento))continue;
    fechas.set(item.fechaEvento,(fechas.get(item.fechaEvento)||0)+1);
  }
  return fechas;
}

function compAsegurarCalendarioAgenda(){
  let modal=document.getElementById('compCalendarioAgenda');if(modal)return modal;
  modal=document.createElement('div');modal.id='compCalendarioAgenda';modal.className='comp-calendario-overlay';
  modal.hidden=true;modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');
  modal.setAttribute('aria-labelledby','compCalendarioTitulo');
  modal.addEventListener('click',e=>{if(e.target===modal)window.compCerrarCalendarioAgenda();});
  document.addEventListener('keydown',e=>{
    if(modal.hidden)return;
    if(e.key==='Escape'){e.preventDefault();window.compCerrarCalendarioAgenda();}
    if(e.key==='Tab'){
      const controles=[...modal.querySelectorAll('button:not(:disabled),select')];
      const primero=controles[0],ultimo=controles.at(-1);
      if(!modal.contains(document.activeElement)){e.preventDefault();primero?.focus();}
      else if(e.shiftKey&&document.activeElement===primero){e.preventDefault();ultimo?.focus();}
      else if(!e.shiftKey&&document.activeElement===ultimo){e.preventDefault();primero?.focus();}
    }
  });
  document.body.appendChild(modal);return modal;
}

function compPintarCalendarioAgenda(){
  const modal=compAsegurarCalendarioAgenda(),fechas=compFechasCalendarioAgenda();
  const foco=modal.contains(document.activeElement)?document.activeElement.getAttribute('aria-label'):'';
  const anio=compAgendaMesCalendario.getFullYear(),mes=compAgendaMesCalendario.getMonth();
  const inicio=(new Date(anio,mes,1,12).getDay()+6)%7,total=new Date(anio,mes+1,0,12).getDate();
  const hoy=compFechaAgendaClave(new Date()),esPredica=compSubFiltroAgendaActual==='predicas';
  const nombre=esPredica?'Prédicas':'Eventos',tipo=esPredica?'prédica':'evento';
  const anios=[new Date().getFullYear(),anio,...[...fechas.keys()].map(f=>Number(f.slice(0,4)))];
  const min=Math.min(...anios)-1,max=Math.max(...anios)+1;
  const meses=Array.from({length:12},(_,m)=>new Date(2026,m,1).toLocaleDateString('es-AR',{month:'long'}));
  const dias=Array.from({length:inicio},()=>'<span aria-hidden="true"></span>');
  for(let dia=1;dia<=total;dia++){
    const clave=compFechaAgendaClave(new Date(anio,mes,dia,12)),cantidad=fechas.get(clave)||0;
    const descripcion=`${compFechaAlbumAgenda(clave)} · ${cantidad} ${tipo}${cantidad===1?'':'s'}`;
    dias.push(`<button type="button" data-fecha="${clave}" class="comp-calendario-dia${cantidad?' con-evento':''}${clave===compAgendaFecha?' seleccionado':''}" aria-label="${compEscape(descripcion)}" aria-pressed="${clave===compAgendaFecha}" ${clave===hoy?'aria-current="date"':''} onclick="compSeleccionarFechaAgenda(this.dataset.fecha)"><span>${dia}</span>${cantidad?'<i aria-hidden="true"></i>':''}</button>`);
  }
  modal.innerHTML=`<div class="comp-calendario-card"><div class="comp-calendario-head"><h3 id="compCalendarioTitulo">${nombre} por fecha</h3><button type="button" onclick="compCerrarCalendarioAgenda()" aria-label="Cerrar calendario">×</button></div><div class="comp-calendario-mes"><button type="button" onclick="compMoverMesAgenda(-1)" aria-label="Mes anterior">‹</button><select aria-label="Mes" onchange="compElegirMesAgenda(this.value)">${meses.map((m,i)=>`<option value="${i}" ${i===mes?'selected':''}>${m}</option>`).join('')}</select><select aria-label="Año" onchange="compElegirAnioAgenda(this.value)">${Array.from({length:max-min+1},(_,i)=>min+i).map(a=>`<option ${a===anio?'selected':''}>${a}</option>`).join('')}</select><button type="button" onclick="compMoverMesAgenda(1)" aria-label="Mes siguiente">›</button></div><div class="comp-calendario-semana" aria-hidden="true">${['L','M','M','J','V','S','D'].map(d=>`<span>${d}</span>`).join('')}</div><div class="comp-calendario-dias">${dias.join('')}</div><p class="comp-calendario-leyenda"><i aria-hidden="true"></i> Fechas con ${nombre.toLowerCase()}</p><div class="comp-calendario-footer"><button type="button" onclick="compCalendarioHoy()">Hoy</button><button type="button" onclick="compSeleccionarFechaAgenda('')">Ver todas las fechas</button></div></div>`;
  if(foco)[...modal.querySelectorAll('[aria-label]')].find(el=>el.getAttribute('aria-label')===foco)?.focus();
}

window.compAbrirCalendarioAgenda=function(btn){
  if(!['predicas','eventos'].includes(compSubFiltroAgendaActual))return;
  const modal=compAsegurarCalendarioAgenda();modal.__compFocus=btn||document.activeElement;
  compAgendaMesCalendario=compAgendaFecha?new Date(compAgendaFecha+'T12:00:00'):new Date();
  compAgendaMesCalendario=new Date(compAgendaMesCalendario.getFullYear(),compAgendaMesCalendario.getMonth(),1,12);
  compPintarCalendarioAgenda();modal.hidden=false;document.body.classList.add('comp-calendario-abierto');
  (modal.querySelector('.seleccionado')||modal.querySelector('[aria-current="date"]')||modal.querySelector('select'))?.focus();
};
window.compCerrarCalendarioAgenda=function(){
  const modal=document.getElementById('compCalendarioAgenda');if(!modal)return;
  modal.hidden=true;document.body.classList.remove('comp-calendario-abierto');modal.__compFocus?.focus();
};
window.compMoverMesAgenda=function(paso){
  compAgendaMesCalendario=new Date(compAgendaMesCalendario.getFullYear(),compAgendaMesCalendario.getMonth()+paso,1,12);
  compPintarCalendarioAgenda();
};
window.compElegirMesAgenda=function(mes){compAgendaMesCalendario.setMonth(Number(mes));compPintarCalendarioAgenda();};
window.compElegirAnioAgenda=function(anio){compAgendaMesCalendario.setFullYear(Number(anio));compPintarCalendarioAgenda();};
window.compCalendarioHoy=function(){const hoy=new Date();compAgendaMesCalendario=new Date(hoy.getFullYear(),hoy.getMonth(),1,12);compPintarCalendarioAgenda();};
window.compSeleccionarFechaAgenda=function(fecha){
  if(fecha&&!compFechaAgendaValida(fecha))return;
  compAgendaFecha=fecha;window.compCerrarCalendarioAgenda();renderCompartidos();
  document.querySelector('[data-comp-calendario]')?.focus();
};

function compRenderSubFiltrosAgendaHTML(){
  if(compFiltroActual!=='agenda')return '';
  const calendario=['predicas','eventos'].includes(compSubFiltroAgendaActual);
  return `<div id="compAgendaFiltros"><div class="comp-agenda-filtros" role="group" aria-label="Filtrar Agenda">${COMP_AGENDA_FILTROS.map(f=>`<button type="button" class="${f.id===compSubFiltroAgendaActual?'activo':''}" aria-pressed="${f.id===compSubFiltroAgendaActual}" onclick="compCambiarFiltroAgenda('${f.id}')">${f.label}</button>`).join('')}</div>${calendario?`<div class="comp-agenda-fecha"><button type="button" data-comp-calendario onclick="compAbrirCalendarioAgenda(this)"><i class="fa-solid fa-calendar-days" aria-hidden="true"></i> ${compAgendaFecha?compEscape(compFechaAlbumAgenda(compAgendaFecha)):'Buscar por fecha'}</button>${compAgendaFecha?'<button type="button" onclick="compSeleccionarFechaAgenda(\'\')" aria-label="Quitar filtro de fecha">×</button>':''}</div>`:''}</div>`;
}

window.compCambiarFiltroAgenda=function(filtro){
  if(!COMP_AGENDA_FILTROS.some(f=>f.id===filtro))return;
  if(compSubFiltroAgendaActual!==filtro)compAgendaFecha='';
  window.compCerrarCalendarioAgenda();compSubFiltroAgendaActual=filtro;compAgendaAlbumActual='';
  try{localStorage.setItem('vaCompAgendaFiltro',filtro);}catch{}
  renderCompartidos();
};
window.compCambiarVistaAgenda=function(vista){
  compAgendaVista=vista==='albumes'?'albumes':'todos';compAgendaAlbumActual='';
  try{localStorage.setItem('vaCompAgendaVista',compAgendaVista);}catch{}
  renderCompartidos();
};
window.compAbrirAlbumAgenda=function(indice){
  compAgendaAlbumActual=compAgendaAlbumesVisibles[indice]?.key||'';renderCompartidos();
};
window.compAbrirFotoAlbumAgenda=function(indice,host){
  const album=compAgendaAlbumesVisibles[indice];if(!album)return;
  const fotos=album.archivos.filter(r=>compTipoArchivoAgenda(r.archivo)==='imagen');
  if(!fotos.length){window.compAbrirAlbumAgenda(indice);return;}
  const activo=Number(host?.querySelector('[data-va-carrusel]')?.dataset.disenoActivo)||0;
  if(fotos[activo])compAbrirGaleriaMedia(fotos.map(r=>({url:r.archivo.url,titulo:album.titulo,fileName:r.archivo.fileName})),activo);
};
window.compVolverAlbumesAgenda=function(){compAgendaAlbumActual='';renderCompartidos();};
window.compAgregarArchivosAgenda=function(){
  if(!compPuedeEditarAgenda())return;
  const album=compAgendaAlbumesVisibles.find(a=>a.key===compAgendaAlbumActual);
  if(album?.archivos[0]){window.compEditarAgenda(album.archivos[0].item._subidoId||String(album.archivos[0].item.id||'').replace(/^sub_/,''));return;}
  window.subidosAgregarArchivosDesdeGaleria?.({fecha:album?.fecha||'',titulo:album?.titulo||''});
};
window.compAbrirArchivoAgenda=function(indice){
  const registro=compAgendaArchivosVisibles[indice];if(!registro)return;
  const {archivo,item}=registro,tipo=compTipoArchivoAgenda(archivo);
  if(tipo==='archivo'||tipo==='pdf'){window.open(archivo.url,'_blank','noopener');return;}
  if(tipo==='imagen'){
    const fotos=compAgendaArchivosVisibles.filter(r=>compTipoArchivoAgenda(r.archivo)==='imagen');
    compAbrirGaleriaMedia(fotos.map(r=>({url:r.archivo.url,titulo:compTituloAlbumAgenda(r.item),fileName:r.archivo.fileName})),fotos.indexOf(registro));return;
  }
  window.compAbrirMedia(archivo.url,tipo,archivo.fileName||compTituloAlbumAgenda(item));
};
window.compAccionArchivoAgenda=function(indice,accion){
  const a=compAgendaArchivosVisibles[indice]?.archivo;if(!a)return;
  if(accion==='descargar')return compDescargarUrl(a.url,a.fileName||'archivo');
  return compCompartirUrl(a.url,a.fileName||'archivo');
};

function compRenderGaleriaAgenda(items=[]){
  const albumes=compAlbumesAgenda(items);compAgendaAlbumesVisibles=albumes;
  const album=albumes.find(a=>a.key===compAgendaAlbumActual);
  const vistaAlbumes=compAgendaVista==='albumes'&&!album;
  const archivos=album?album.archivos:albumes.flatMap(a=>a.archivos);compAgendaArchivosVisibles=archivos;
  const encabezado=`<div class="comp-agenda-galeria-head"><div class="comp-agenda-vistas" role="group" aria-label="Vista de archivos"><button type="button" aria-pressed="${compAgendaVista==='todos'}" onclick="compCambiarVistaAgenda('todos')">Todos</button><button type="button" aria-pressed="${compAgendaVista==='albumes'}" onclick="compCambiarVistaAgenda('albumes')"><i class="fa-solid fa-folder-open" aria-hidden="true"></i> Álbumes</button></div>${compPuedeEditarAgenda()?'<button type="button" class="comp-agenda-add" onclick="compAgregarArchivosAgenda()" aria-label="Agregar archivos" title="Agregar archivos"><i class="fa-solid fa-plus" aria-hidden="true"></i></button>':''}</div>`;
  const albumHead=album?`<div class="comp-agenda-album-head"><button type="button" onclick="compVolverAlbumesAgenda()" aria-label="Volver a los álbumes">‹</button><div><h3>${compEscape(album.titulo)}</h3><time>${compEscape(compFechaAlbumAgenda(album.fecha))}</time></div></div>`:'';
  let contenido;
  if(vistaAlbumes){
    contenido=albumes.map((a,i)=>{
      if(a.archivos.every(r=>compTipoArchivoAgenda(r.archivo)==='pdf'))return '';
      const fotos=a.archivos.filter(r=>compTipoArchivoAgenda(r.archivo)==='imagen');
      const disenosImagen=Object.fromEntries(fotos.map((r,n)=>[String(n),{url:r.archivo.url}]));
      const portada=fotos.length?carruselImagenHTML({disenosImagen,disenosOrden:fotos.map((_,n)=>String(n))},'agenda_album_'+i):'<div class="comp-agenda-carpeta"><i class="fa-solid fa-folder-open" aria-hidden="true"></i></div>';
      const controlSolo=fotos.length<=1?`<div class="comp-agenda-control-solo" aria-hidden="true">${fotos.length?'1 / 1':'&nbsp;'}</div>`:'';
      return `<article class="comp-agenda-album"><div class="comp-agenda-portadas" onclick="if(!event.target.closest('button,a'))compAbrirFotoAlbumAgenda(${i},this)">${portada}${controlSolo}</div><button type="button" class="comp-agenda-album-datos" onclick="compAbrirAlbumAgenda(${i})" title="${compEscape(a.titulo)}"><strong><i class="fa-solid fa-folder" aria-hidden="true"></i> ${compEscape(a.titulo)}</strong><time>${compEscape(compFechaAlbumAgenda(a.fecha))}</time><small>${a.archivos.length} ${a.archivos.length===1?'archivo':'archivos'}</small></button>${compPuedeEditarAgenda()?`<div class="comp-agenda-album-actions">${compBotonEditarAgenda(a.archivos[0]?.item)}</div>`:''}</article>`;
    }).join('');
  }else{
    contenido=archivos.map(({archivo,item},i)=>{
      if(compTipoArchivoAgenda(archivo)==='pdf')return '';
      const tipo=compTipoArchivoAgenda(archivo),foto=tipo==='imagen'?archivo.url:(archivo.videoPreviewUrl||'');
      const icono=tipo==='video'?'fa-file-video':tipo==='audio'?'fa-headphones':'fa-file-lines';
      const titulo=compTituloAlbumAgenda(item),nombre=archivo.fileName||titulo;
      return `<article class="comp-agenda-archivo"><button type="button" class="comp-agenda-media" data-va-imagen-host onclick="compAbrirArchivoAgenda(${i})" aria-label="Abrir ${compEscape(nombre)}">${foto?`<img data-va-imagen src="${compEscape(foto)}" alt="${compEscape(nombre)}" loading="${i<4?'eager':'lazy'}" decoding="async">`:`<i class="fa-solid ${icono}" aria-hidden="true"></i><span>${compEscape(nombre)}</span>`}</button><div class="comp-agenda-archivo-info"><strong title="${compEscape(titulo)}">${compEscape(titulo)}</strong><time>${compEscape(compFechaAlbumAgenda(item.fechaEvento))}</time></div><div class="comp-agenda-archivo-actions">${compBotonEditarAgenda(item)}<button type="button" onclick="compAccionArchivoAgenda(${i},'descargar')" aria-label="Descargar ${compEscape(nombre)}"><i class="fa-solid fa-download" aria-hidden="true"></i></button><button type="button" onclick="compAccionArchivoAgenda(${i},'compartir')" aria-label="Compartir ${compEscape(nombre)}"><i class="fa-solid fa-share-nodes" aria-hidden="true"></i></button></div></article>`;
    }).join('');
  }
  const documentos=archivos.filter(({archivo})=>compTipoArchivoAgenda(archivo)==='pdf')
    .map(({archivo,item})=>({...archivo,detalle:compTituloAlbumAgenda(item)+' · '+compFechaAlbumAgenda(item.fechaEvento)}));
  const botonPDF=botonAdjuntosHTML(documentos,{descargar:'comp'});
  return `<section class="comp-agenda-galeria" aria-label="Archivos de Agenda">${encabezado}${albumHead}${contenido?`<div class="comp-agenda-grid">${contenido}</div>`:''}${botonPDF}${!contenido&&!documentos.length?'<p class="comp-agenda-vacio">Todavía no hay archivos para mostrar.</p>':''}</section>`;
}

const COMP_FILTROS = [
  {
    id: "todo",
    label: "Todas las Publicaciones Compartidas",
    icon: "fa-solid fa-splotch",
    tipos: []
  },
  {
    id: "agenda",
    label: "Agenda",
    icon: "fa-solid fa-calendar-check",
    tipos: ["subido"]
  },
  {
    id: "devocionales",
    label: "Devocionales",
    icon: "fa-solid fa-book-open",
    tipos: ["devocional"]
  },
  {
    id: "ediciones",
    label: "Ediciones",
    icon: "fa-solid fa-wand-magic-sparkles",
    tipos: ["edicion"]
  },
  {
    id: "imagenes",
    label: "Imágenes",
    icon: "fa-solid fa-image",
    tipos: ["imagen"]
  },
  {
    id: "notas",
    label: "Notas",
    icon: "fa-solid fa-rectangle-list",
    tipos: ["nota"]
  }
];

const COMP_EDICIONES_SUBFILTROS = [
  { id: "todo", label: "Todo" },
  { id: "anuncios", label: "Anuncios" },
  { id: "flyers", label: "Flyers" },
  { id: "libros", label: "Libros" },
  { id: "videos", label: "Videos" },
  { id: "stickers", label: "Stickers" }
];

function compNormalizarCategoriaEdicion(v = "") {
  const raw = String(v || "").trim();
  if (!raw) return "";

  const s = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

  if (["anuncio", "anuncios"].includes(s)) return "anuncios";
  if (["libro", "libros"].includes(s)) return "libros";
  if (["video", "videos"].includes(s)) return "videos";
  if (["sticker", "stickers", "stiker", "stikers", "pegatina", "pegatinas"].includes(s)) return "stickers";
  if (["flyer", "flyers", "volante", "volantes"].includes(s)) return "flyers";

  return "";
}

function compCategoriaEdicion(item = {}) {
  if (item._desdeRecursos) return compNormalizarCategoriaEdicion(item.rama);

  const edicionId = String(item?.edicionId || "").trim();

  const cache = [
    ...(Array.isArray(window.__EDICIONES_CACHE) ? window.__EDICIONES_CACHE : []),
    ...(Array.isArray(compartidosEdicionesCache) ? compartidosEdicionesCache : [])
  ];

  const ed = edicionId
    ? cache.find(x => String(x?.id || "") === edicionId)
    : null;

  // ✅ PRIMERO usamos la edición real actual.
  // Así si cambiaste de Libros a Actividades en Recursos,
  // Compartidos también lo respeta.
  const desdeEdicion = compNormalizarCategoriaEdicion(
    ed?.rama ||
    ed?.categoria ||
    ed?.tipoEdicion ||
    ""
  );

  if (desdeEdicion) return desdeEdicion;

  // ✅ Respaldo: categoría guardada en la publicación.
  const directa = compNormalizarCategoriaEdicion(
    item.rama ||
    item.categoria ||
    item.tipoEdicion ||
    ""
  );

  if (directa) return directa;

  if (edicionId) {
    try {
      compAsegurarEdicionMini(edicionId);
    } catch (e) {}
  }

  return "";
}

function compLabelCategoriaEdicion(item = {}) {
  const id = typeof item === "string"
    ? compNormalizarCategoriaEdicion(item)
    : compCategoriaEdicion(item);

  return COMP_EDICIONES_SUBFILTROS.find(f => f.id === id)?.label || "";
}

function compSubFiltroEdicionesValido(id) {
  return COMP_EDICIONES_SUBFILTROS.some(f => f.id === id) ? id : "todo";
}

compSubFiltroEdicionesActual = compSubFiltroEdicionesValido(compSubFiltroEdicionesActual);

function compFiltroValido(id) {
  return COMP_FILTROS.some(f => f.id === id) ? id : "todo";
}

function compActualizarFiltroActivoUI() {
  document.querySelectorAll("#compFiltros button[data-comp-filtro]").forEach(btn => {
    btn.classList.toggle("activo", btn.dataset.compFiltro === compFiltroActual);
  });

  document.querySelectorAll("#compSubFiltrosEdiciones button[data-comp-ed-sub]").forEach(btn => {
    btn.classList.toggle("activo", btn.dataset.compEdSub === compSubFiltroEdicionesActual);
  });
}

function compRenderSubFiltrosEdicionesHTML() {
  if (compFiltroActual !== "ediciones") return "";

  compSubFiltroEdicionesActual = compSubFiltroEdicionesValido(compSubFiltroEdicionesActual);

  return `
    <div class="va-ediciones-filtros">
      <div id="compSubFiltrosEdiciones" class="comp-subfiltros-ediciones">
        ${COMP_EDICIONES_SUBFILTROS.map(f => `
          <button
            type="button"
            data-comp-ed-sub="${compEscape(f.id)}"
            class="${f.id === compSubFiltroEdicionesActual ? "activo" : ""}"
            onclick="compCambiarSubFiltroEdiciones('${compJs(f.id)}', this)"
          >
            ${compEscape(f.label)}
          </button>
        `).join("")}
      </div>
      <button id="compVistaEdiciones" type="button" class="va-vista-galeria" aria-controls="compLista"
              aria-pressed="${compEdicionesExpandidas}" aria-label="${compEdicionesExpandidas ? "Volver a la vista de publicaciones" : "Ver galería en tres columnas"}"
              title="${compEdicionesExpandidas ? "Volver a la vista de publicaciones" : "Ver galería en tres columnas"}"
              onclick="compCambiarVistaEdiciones(this)">
        <i class="fa-solid ${compEdicionesExpandidas ? "fa-compress" : "fa-expand"}"></i>
      </button>
    </div>
  `;
}

window.compCambiarVistaEdiciones = function(boton) {
  compEdicionesExpandidas = !compEdicionesExpandidas;
  const nombre = compEdicionesExpandidas ? "Volver a la vista de publicaciones" : "Ver galería en tres columnas";
  boton.title = nombre;
  boton.setAttribute("aria-label", nombre);
  boton.setAttribute("aria-pressed", String(compEdicionesExpandidas));
  boton.querySelector("i").className = compEdicionesExpandidas ? "fa-solid fa-compress" : "fa-solid fa-expand";
  renderCompartidos();
};

function compRenderFiltrosHTML() {
  compFiltroActual =
    compFiltroValido(compFiltroActual);

  return `
    <div
      id="compFiltros"
      class="comp-filtros"
      aria-label="Filtros de publicaciones compartidas"
    >
      ${COMP_FILTROS.map(f => `
        <button
          type="button"

          data-comp-filtro="${compEscape(f.id)}"

          class="${
            f.id === compFiltroActual
              ? "activo"
              : ""
          }"

          onclick="
            compCambiarFiltroCompartidos(
              '${compJs(f.id)}',
              this
            )
          "

          title="${compEscape(f.label)}"
          aria-label="${compEscape(f.label)}"
        >
          <i
            class="${compEscape(f.icon)}"
            aria-hidden="true"
          ></i>

<span>
  ${
    f.id === "todo"
  ? `
    Todas las Publicaciones
    <br class="comp-filtro-salto-cel">
    Compartidas
  `
      : compEscape(f.label)
  }
</span>
        </button>
      `).join("")}
    </div>

    ${compRenderSubFiltrosEdicionesHTML()}
    ${compRenderSubFiltrosAgendaHTML()}
  `;
}

function compFiltrarItems(items = []) {
  compFiltroActual = compFiltroValido(compFiltroActual);
  compSubFiltroEdicionesActual = compSubFiltroEdicionesValido(compSubFiltroEdicionesActual);

  let salida = items;

  if (compFiltroActual !== "todo") {
    const filtro = COMP_FILTROS.find(f => f.id === compFiltroActual);
    const tipos = filtro?.tipos || [];

    salida = salida.filter(item => tipos.includes(item?.tipo || ""));
  }

  if (compFiltroActual === "ediciones" && compSubFiltroEdicionesActual !== "todo") {
    salida = salida.filter(item => {
      if (item?.tipo !== "edicion") return false;

      const categoria = compCategoriaEdicion(item);

      // ✅ Si todavía no sabemos la categoría, NO lo mostramos en un subfiltro.
      return categoria && categoria === compSubFiltroEdicionesActual;
    });
  }

  if(compFiltroActual==='agenda'){
    salida=salida.filter(item=>compAgendaCoincideCategoria(item));
    if(compAgendaFecha&&['predicas','eventos'].includes(compSubFiltroAgendaActual))salida=salida.filter(item=>item.fechaEvento===compAgendaFecha);
    salida=[...salida].sort((a,b)=>{
      const fechaA=compFechaAgendaValida(a.fechaEvento)?a.fechaEvento:'';
      const fechaB=compFechaAgendaValida(b.fechaEvento)?b.fechaEvento:'';
      return fechaB.localeCompare(fechaA)||(compTs(b)||0)-(compTs(a)||0);
    });
  }

  return salida;
}

window.compCambiarFiltroCompartidos = function compCambiarFiltroCompartidos(filtro, btn = null) {
  compFiltroActual = compFiltroValido(filtro);

  try {
    localStorage.setItem("vaCompFiltroActual", compFiltroActual);
  } catch (e) {}

  if (btn && typeof btn.blur === "function") {
    btn.blur();
  }

  const promos = comp$("compPromos");
  if (promos) {
    delete promos.dataset.rendered;
  }

  compActualizarFiltroActivoUI();
  renderCompartidos();
};

window.compCambiarSubFiltroEdiciones = function compCambiarSubFiltroEdiciones(filtro, btn = null) {
  compSubFiltroEdicionesActual = compSubFiltroEdicionesValido(filtro);

  try {
    localStorage.setItem("vaCompSubFiltroEdiciones", compSubFiltroEdicionesActual);
  } catch (e) {}

  if (btn && typeof btn.blur === "function") {
    btn.blur();
  }

  const promos = comp$("compPromos");
  if (promos) {
    delete promos.dataset.rendered;
  }

  compActualizarFiltroActivoUI();
  renderCompartidos();
};

let compBaseListo = false;
let compEdicionesListo = false;
let compDevocionalesListo = false;
let compSubidosListo = false;

function compEsIOS() {
  const ua = navigator.userAgent || "";

  return (
    /iphone|ipad|ipod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

// ✅ En iPhone no pintamos todo el feed junto.
let compItemsVisibles = compEsIOS() ? 8 : 9999;

window.compVerMasPublicaciones = function compVerMasPublicaciones() {
  compItemsVisibles += compEsIOS() ? 8 : 20;
  renderCompartidos();
};

function compOptimizarImagenesFeed() {
  const lista = comp$("compLista");
  const visible = !!lista?.getClientRects().length;
  lista?.querySelectorAll("img").forEach((img, indice) => {
    img.loading = visible && indice < 2 && !img.dataset.vaSrc ? "eager" : "lazy";
    img.decoding = "async";
    img.referrerPolicy = "no-referrer";
  });
}

const COMP_BANNER_URL = "img/compartidos/banner-horarios.png?v=2026-05-08-2";

const COMP_PROMOS = [
  "img/compartidos/promo-1.png?v=2026-05-08-2",
  "img/compartidos/promo-2.png?v=2026-05-08-2",
  "img/compartidos/promo-3.png?v=2026-05-08-2",
  "img/compartidos/promo-4.png?v=2026-05-08-2",
  "img/compartidos/promo-5.png?v=2026-05-08-2",
  "img/compartidos/promo-6.png?v=2026-05-08-2"
];

function compRefPredicaDirecta() {
  return window.vaReferenciaPredicaEnlace?.() || "";
}

function compEsPredicaLinkDirecto() {
  return !!String(compRefPredicaDirecta() || "").trim();
}

window.compCerrarPredicaDirecta = function () {
  const destino = new URL("./index.html", import.meta.url);
  destino.searchParams.set("ver", "compartidos");
  destino.searchParams.set("filtro", "todo");
  history.replaceState(history.state, "", destino);
  document.body.classList.remove("comp-link-directo", "va-header-biblia-oculto");
  window.compCerrarCalendarioAgenda();
  compFiltroActual = "todo";
  compLimpiarCompartidosTop();
  if (typeof window.irA === "function") window.irA("compartidos");
  else window.mostrarCompartidos();
  window.scrollTo({top: 0, left: 0, behavior: "instant"});
};

function compNormalizarRefDirecta(v = "") {
  try {
    return decodeURIComponent(String(v || ""));
  } catch (_) {
    return String(v || "");
  }
}

function compClaveDirecta(v = "") {
  return compNormalizarRefDirecta(v)
    .replace(/^sub_/, "")
    .trim()
    .toLowerCase();
}

function compPrepararVistaDirectaPredica() {
  if (!compEsPredicaLinkDirecto()) return;

  document.body.classList.remove("en-biblia", "en-iglesia", "en-panel");
  document.body.classList.add("en-compartidos", "comp-link-directo");

  let sec = document.getElementById("seccion-compartidos");

  if (!sec) {
    sec = document.createElement("section");
    sec.id = "seccion-compartidos";
    sec.className = "seccion";
    document.body.appendChild(sec);
  }

  sec.style.setProperty("display", "block", "important");
}

function compBuscarPredicaDirecta(refDirecta = "") {
  const buscada = compClaveDirecta(refDirecta);

  if (!buscada) return null;

  return (compartidosSubidosCache || []).find(item => {
    const claves = [
      item?._subidoId,
      item?.id,
      item?.ref,
      item?.refPublica,
      item?.predicaRef,
      item?.slug
    ].map(compClaveDirecta);

    return puedeVerPublicacion(item) && claves.includes(buscada);
  }) || window.subidosBuscarPredicaPorReferencia?.(buscada, compartidosSubidosCache.filter(item => puedeVerPublicacion(item))) || null;
}

function compLoaderPredicaDirectaHTML() {
  return `
    <div class="comp-loading-feed">
      <div class="comp-loading-icon">
        <i class="fa-solid fa-microphone-lines"></i>
      </div>

      <div class="comp-loading-title">
        Abriendo prédica
      </div>

      <div class="comp-loading-text">
        Estamos preparando el mensaje...
      </div>

      <div class="comp-loading-dots">
        <span></span>
        <span></span>
        <span></span>
      </div>
    </div>
  `;
}

function compRenderPredicaDirecta(refDirecta = "") {
  const lista = comp$("compLista");
  if (!lista) return;

  compLimpiarCompartidosTop();

  if (!compSubidosListo) {
    lista.innerHTML = compLoaderPredicaDirectaHTML();
    return;
  }

  const item = compBuscarPredicaDirecta(refDirecta);

  if (!item) {
    lista.innerHTML = `
      <div id="compVacio">
        No encontré esta prédica.
        <button type="button" onclick="compCerrarPredicaDirecta()">Ver publicaciones</button>
      </div>
    `;
    return;
  }

  lista.innerHTML = `
    <div class="comp-directo-simple">
      <button type="button" class="pm-btn comp-directo-cerrar"
        onclick="compCerrarPredicaDirecta()" aria-label="Cerrar prédica" title="Cerrar prédica">
        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
      </button>
      ${compRenderSubido(item)}
    </div>
  `;

  // ✅ En link directo, la prédica se ve abierta completa.
  setTimeout(() => {
    const art = lista.querySelector(".comp-post--predica-abierta");
    if (art && compEsPredicaLinkDirecto()) {
      art.classList.add("comp-predica-expandida");
      compActualizarEstadoBotonPredica(art);
    }
  }, 0);

  compActivarBotonesSubidosRenderizados([item]);
}

function comp$(id) {
  return document.getElementById(id);
}

function compEstaCargandoFeed() {
  if (compFiltroActual === "ediciones") {
    const hayFlyers = compartidosEdicionesCache.length &&
      ["todo", "flyers"].includes(compSubFiltroEdicionesActual);
    return !compEdicionesListo && !hayFlyers;
  }
  if (compFiltroActual === "agenda") return !compSubidosListo;
  if (compFiltroActual === "devocionales") return !compDevocionalesListo;
  if (compFiltroActual === "todo" && (
    compartidosEdicionesCache.length || compartidosCache.length ||
    compartidosDevocionalesCache.length || compartidosSubidosCache.length
  )) return false;
  return !compBaseListo || !compDevocionalesListo || !compSubidosListo;
}

function compLoaderHTML() {
  return `
    <div class="comp-loading-feed">
      <div class="comp-loading-icon">
        <i class="fa-solid fa-dove"></i>
      </div>

      <div class="comp-loading-title">
        Preparando publicaciones
      </div>

      <div class="comp-loading-text">
        Estamos acomodando los devocionales, imágenes y recursos compartidos...
      </div>

      <div class="comp-loading-dots">
        <span></span>
        <span></span>
        <span></span>
      </div>
    </div>
  `;
}

function compDB() {
  return window.__FB?.db || null;
}

function compUidActual() {
  return window.__UID || window.__FB?.auth?.currentUser?.uid || null;
}

function compEscape(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function compJs(v) {
  return String(v ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/\r/g, "")
    .replace(/\n/g, "\\n");
}

function compTs(item) {
  return Number(
    item?.ts ||
    item?.publicadoEn ||
    item?.fecha ||
    item?.tsKey ||
    0
  );
}

function compTipoDesdeGrupo(grupo) {
  if (grupo === "imagenes") return "imagen";
  if (grupo === "notas") return "nota";
  if (grupo === "ediciones") return "edicion";
  if (grupo === "rh") return "rh";
  if (grupo === "devocionales") return "devocional";
  if (grupo === "subidos") return "subido";
  return grupo || "publicacion";
}

async function compEsperarDB(intentos = 30) {
  for (let i = 0; i < intentos; i++) {
    if (compDB()) return compDB();
    await new Promise(r => setTimeout(r, 250));
  }
  return null;
}

async function compBlobDesdeUrl(url) {
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error("No pude leer el archivo");

  const blob = await r.blob();
  const tipo = blob.type || "application/octet-stream";

  return { blob, tipo };
}

/* =========================================================
   APK ANDROID: COMPARTIR / DESCARGAR DESDE COMPARTIDOS
   ========================================================= */
function compEsAPKAndroid(){
  try {
    return !!(
      window.AndroidVida &&
      (
        typeof window.AndroidVida.compartirArchivoBase64 === "function" ||
        typeof window.AndroidVida.descargarArchivoBase64 === "function"
      )
    );
  } catch(e) {
    return false;
  }
}

function compPuedeDescargarAndroid(){
  return !!(
    window.AndroidVida &&
    typeof window.AndroidVida.descargarArchivoBase64 === "function"
  );
}

function compPuedeCompartirAndroid(){
  return !!(
    window.AndroidVida &&
    typeof window.AndroidVida.compartirArchivoBase64 === "function"
  );
}

function compMimeDesdeNombreArchivo(nombre = "") {
  const s = String(nombre || "").toLowerCase();

  if (s.endsWith(".jpg") || s.endsWith(".jpeg")) return "image/jpeg";
  if (s.endsWith(".png")) return "image/png";
  if (s.endsWith(".webp")) return "image/webp";
  if (s.endsWith(".gif")) return "image/gif";

  if (s.endsWith(".mp4")) return "video/mp4";
  if (s.endsWith(".webm")) return "video/webm";
  if (s.endsWith(".mov")) return "video/quicktime";

  if (s.endsWith(".pdf")) return "application/pdf";

  return "";
}

function compExtensionPorMime(mime = "") {
  const t = String(mime || "").toLowerCase().split(";")[0].trim();

  if (t === "image/jpeg") return "jpg";
  if (t === "image/png") return "png";
  if (t === "image/webp") return "webp";
  if (t === "image/gif") return "gif";

  if (t === "video/mp4") return "mp4";
  if (t === "video/webm") return "webm";
  if (t === "video/quicktime") return "mov";

  if (t === "application/pdf") return "pdf";

  return "";
}

function compNombreArchivoAndroid(nombre = "archivo", mime = "") {
  let limpio = String(nombre || "archivo")
    .trim()
    .replace(/[\/\\:*?"<>|]/g, "_")
    .replace(/\s+/g, "_")
    .slice(0, 120) || "archivo";

  if (/\.[a-z0-9]{2,6}$/i.test(limpio)) {
    return limpio;
  }

  const ext = compExtensionPorMime(mime);
  return ext ? `${limpio}.${ext}` : limpio;
}

function compBlobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const res = String(reader.result || "");
      resolve(res.includes(",") ? res.split(",")[1] : res);
    };

    reader.onerror = () => {
      reject(new Error("No pude preparar el archivo para Android."));
    };

    reader.readAsDataURL(blob);
  });
}

async function compAndroidDescargarBlob(blob, fileName = "archivo", tipo = "") {
  const mime =
    String(tipo || blob?.type || compMimeDesdeNombreArchivo(fileName) || "application/octet-stream")
      .split(";")[0]
      .trim();

  const nombre = compNombreArchivoAndroid(fileName, mime);
  const blobFinal = blob.type === mime ? blob : blob.slice(0, blob.size, mime);
  const base64 = await compBlobToBase64(blobFinal);

  window.AndroidVida.descargarArchivoBase64(
    nombre,
    mime,
    base64
  );
}

async function compAndroidCompartirBlob(blob, fileName = "archivo", tipo = "") {
  const mime =
    String(tipo || blob?.type || compMimeDesdeNombreArchivo(fileName) || "application/octet-stream")
      .split(";")[0]
      .trim();

  const nombre = compNombreArchivoAndroid(fileName, mime);
  const blobFinal = blob.type === mime ? blob : blob.slice(0, blob.size, mime);
  const base64 = await compBlobToBase64(blobFinal);

  window.AndroidVida.compartirArchivoBase64(
    nombre,
    mime,
    base64
  );
}

window.compDescargarUrl = async function compDescargarUrl(url, fileName = "imagen.png") {
  try {
    if (!url) return;

    const { blob, tipo } = await compBlobDesdeUrl(url);

    if (compPuedeDescargarAndroid()) {
      await compAndroidDescargarBlob(blob, fileName || "imagen.png", tipo);
      return;
    }

    const a = document.createElement("a");
    const objectUrl = URL.createObjectURL(blob);

    a.href = objectUrl;
    a.download = fileName || "imagen.png";
    document.body.appendChild(a);
    a.click();

    setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
      a.remove();
    }, 800);

  } catch (e) {
    console.error(e);

    if (!compEsAPKAndroid()) {
      alert("No pude descargar el archivo. Voy a abrirlo para que puedas guardarlo.");
      window.open(url, "_blank");
      return;
    }

    alert("No pude descargar el archivo.");
  }
};

window.compCompartirUrl = async function compCompartirUrl(url, fileName = "imagen.png") {
  try {
    if (!url) return;

    const { blob, tipo } = await compBlobDesdeUrl(url);

    if (compPuedeCompartirAndroid()) {
      await compAndroidCompartirBlob(blob, fileName || "imagen.png", tipo);
      return;
    }

    const mime =
      String(tipo || compMimeDesdeNombreArchivo(fileName) || "application/octet-stream")
        .split(";")[0]
        .trim();

    const nombre = compNombreArchivoAndroid(fileName || "imagen.png", mime);
    const blobFinal = blob.type === mime ? blob : blob.slice(0, blob.size, mime);
    const file = new File([blobFinal], nombre, { type: mime });

    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        files: [file],
        title: "Vida Abundante"
      });
      return;
    }

    if (navigator.share) {
      await navigator.share({
        title: "Vida Abundante",
        url
      });
      return;
    }

    await navigator.clipboard.writeText(url);
    alert("Link copiado.");

  } catch (e) {
    if (window.vaShareCancelado?.(e)) {
      return;
    }

    console.error(e);
    alert("No pude compartir el archivo.");
  }
};

function compAsegurarVisor() {
  const existente=document.getElementById('compMediaViewer');
  if(existente?.querySelector('.comp-media-toolbar'))return;
  existente?.remove();
  const div=document.createElement('div');
  div.id='compMediaViewer';div.className='comp-media-viewer';div.style.display='none';
  div.setAttribute('role','dialog');div.setAttribute('aria-modal','true');div.setAttribute('aria-labelledby','compMediaTitulo');
  div.innerHTML=`
    <div class="comp-media-viewer-backdrop" onclick="compCerrarMedia()"></div>
    <div class="comp-media-viewer-card">
      <div class="comp-media-toolbar">
        <h2 id="compMediaTitulo">Imagen</h2>
        <span id="compMediaContador" aria-live="polite"></span>
        <button type="button" class="comp-media-close" onclick="compCerrarMedia()" aria-label="Cerrar imagen" title="Cerrar">×</button>
      </div>
      <div class="comp-media-stage">
        <button type="button" class="comp-media-anterior" onclick="compMoverMedia(-1)" aria-label="Imagen anterior" title="Imagen anterior" hidden>‹</button>
        <div id="compMediaViewerBody" class="comp-media-viewer-body"></div>
        <button type="button" class="comp-media-siguiente" onclick="compMoverMedia(1)" aria-label="Imagen siguiente" title="Imagen siguiente" hidden>›</button>
      </div>
      <div class="comp-media-actions">
        <button type="button" id="compMediaBtnDescargar" title="Descargar" aria-label="Descargar"><i class="fa-solid fa-download"></i></button>
        <button type="button" id="compMediaBtnCompartir" title="Compartir" aria-label="Compartir"><i class="fa-solid fa-share-nodes"></i></button>
      </div>
    </div>`;
  div.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();window.compCerrarMedia();return;}
    if(['ArrowLeft','ArrowRight'].includes(e.key)&&!e.target.closest('input,textarea,select,video,audio')&&div.__compGaleria?.fotos.length>1){
      e.preventDefault();e.stopPropagation();window.compMoverMedia(e.key==='ArrowLeft'?-1:1);return;
    }
    if(e.key==='Tab'){
      const botones=[...div.querySelectorAll('button,[href],input,video,audio')].filter(b=>!b.disabled&&b.getClientRects().length);
      const primero=botones[0],ultimo=botones.at(-1);
      if(e.shiftKey&&document.activeElement===primero){e.preventDefault();ultimo?.focus();}
      else if(!e.shiftKey&&document.activeElement===ultimo){e.preventDefault();primero?.focus();}
    }
  });
  const dedos=new Set();let gesto=null;
  const stage=div.querySelector('.comp-media-stage');
  div.__compLimpiarGesto=()=>{dedos.clear();gesto=null;};
  stage.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch'&&e.pointerType!=='pen')return;
    dedos.add(e.pointerId);
    gesto=dedos.size===1&&!e.target.closest('button,video,audio')?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;
  });
  const terminar=(e,cancelado=false)=>{
    dedos.delete(e.pointerId);const inicio=gesto;gesto=null;
    if(cancelado||!inicio||inicio.id!==e.pointerId||!div.__compGaleria)return;
    const dx=e.clientX-inicio.x,dy=e.clientY-inicio.y;
    if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.3){e.preventDefault();window.compMoverMedia(dx<0?1:-1);}
  };
  stage.addEventListener('pointerup',e=>terminar(e));
  stage.addEventListener('pointercancel',e=>terminar(e,true));
  document.body.appendChild(div);
}

function compActualizarNavegacionMedia(modal){
  const galeria=modal.__compGaleria,total=galeria?.fotos.length||0;
  const antes=modal.querySelector('.comp-media-anterior'),despues=modal.querySelector('.comp-media-siguiente');
  const enfocado=document.activeElement;
  antes.hidden=despues.hidden=total<2;
  antes.disabled=!galeria||galeria.indice===0;despues.disabled=!galeria||galeria.indice===total-1;
  document.getElementById('compMediaContador').textContent=total?`${galeria.indice+1} / ${total}`:'';
  if((enfocado===antes&&antes.disabled)||(enfocado===despues&&despues.disabled))modal.querySelector('.comp-media-close').focus({preventScroll:true});
}

function compAbrirGaleriaMedia(fotos=[],indice=0){
  const validas=fotos.map(f=>({...f,url:normalizarUrlImagen(f.url)})).filter(f=>f.url);
  if(!validas.length)return;
  compAsegurarVisor();
  const modal=document.getElementById('compMediaViewer');
  modal.__compGaleria={fotos:validas,indice:Math.max(0,Math.min(indice,validas.length-1))};
  compMostrarFotoMedia(modal);
}

function compMostrarFotoMedia(modal){
  const galeria=modal.__compGaleria,foto=galeria?.fotos[galeria.indice];if(!foto)return;
  window.compAbrirMedia(foto.url,'imagen',foto.titulo||foto.fileName||'Imagen',{galeria:true,fileName:foto.fileName});
}

window.compMoverMedia=function(paso){
  const modal=document.getElementById('compMediaViewer'),galeria=modal?.__compGaleria;if(!galeria)return;
  const indice=Math.max(0,Math.min(galeria.fotos.length-1,galeria.indice+Number(paso)));
  if(indice===galeria.indice)return;
  galeria.indice=indice;compMostrarFotoMedia(modal);
};

window.compAbrirMedia=function compAbrirMedia(url,tipo='imagen',titulo='Archivo',opciones={}){
  url=normalizarUrlImagen(url);if(!url)return;
  compAsegurarVisor();
  const modal=document.getElementById('compMediaViewer'),body=document.getElementById('compMediaViewerBody');
  if(!opciones.galeria)modal.__compGaleria=null;
  const recienAbierto=modal.style.display==='none';
  if(recienAbierto)modal.__compFocus=document.activeElement;
  document.getElementById('compMediaTitulo').textContent=titulo||'Imagen';
  const fileName=opciones.fileName||compFileName(url,tipo==='video'?'video.mp4':tipo==='audio'?'audio.mp3':'imagen.png');
  if(tipo==='video')body.innerHTML=`<video controls playsinline><source src="${compEscape(urlMedioR2(url))}"></video>`;
  else if(tipo==='audio')body.innerHTML=`<audio controls preload="none" src="${compEscape(urlMedioR2(url))}"></audio>`;
  else body.innerHTML=`<img data-va-imagen src="${compEscape(url)}" alt="${compEscape(titulo)}">`;
  document.getElementById('compMediaBtnDescargar').onclick=()=>compDescargarUrl(url,fileName);
  document.getElementById('compMediaBtnCompartir').onclick=()=>compCompartirUrl(url,fileName);
  compActualizarNavegacionMedia(modal);modal.style.display='flex';document.body.classList.add('comp-media-abierta');
  prepararCargaImagenes(body);
  if(recienAbierto)modal.querySelector('.comp-media-close').focus({preventScroll:true});
};

window.compCerrarMedia=function compCerrarMedia(){
  const modal=document.getElementById('compMediaViewer');if(!modal)return;
  document.getElementById('compMediaViewerBody')?.replaceChildren();
  modal.style.display='none';modal.classList.remove('va-desde-galeria');modal.__compGaleria=null;
  document.body.classList.remove('comp-media-abierta');
  modal.__compLimpiarGesto?.();
  const volver=modal.__vaGaleriaFocus||modal.__compFocus;
  delete modal.__vaGaleriaFocus;delete modal.__compFocus;
  if(volver?.isConnected)volver.focus?.({preventScroll:true});
};

function compLimpiarCompartidosTop() {
  document.querySelector("#compFeedWrap > .va-invitacion")?.remove();
  if (compPromosTimer) {
    clearInterval(compPromosTimer);
    compPromosTimer = null;
  }

  const hero = comp$("compHero");
  const promos = comp$("compPromos");

  if (hero) {
    hero.innerHTML = "";
    delete hero.dataset.rendered;
  }

  if (promos) {
    promos.innerHTML = "";
    delete promos.dataset.rendered;
  }
}

window.mostrarCompartidos = async () => {
    if (compEsPredicaLinkDirecto()) {
    compPrepararVistaDirectaPredica();
  }
  let cont = comp$("compartidosApp");

  if (!cont) {
    const sec = comp$("seccion-compartidos");
    if (!sec) return;

    cont = document.createElement("div");
    cont.id = "compartidosApp";
    sec.appendChild(cont);
  }

  const db = await compEsperarDB();

  if (!db) {
    cont.innerHTML = `
      <div class="comp-loading-feed">
        <div class="comp-loading-icon">
          <i class="fa-solid fa-dove"></i>
        </div>

        <div class="comp-loading-title">
          Conectando con Vida Abundante
        </div>

        <div class="comp-loading-text">
          Estamos preparando las publicaciones...
        </div>
      </div>
    `;
    return;
  }

  if (!compartidosIniciado) {
    cont.innerHTML = `
      <div id="compFeedWrap">
        <div id="compHero"></div>
        <div id="compPromos"></div>
        <div id="compLista">${compLoaderHTML()}</div>
      </div>
    `;

    compartidosIniciado = true;
  }

  compAsegurarVisor();

  // ✅ Link directo de prédica:
  // no cargamos banner, promos ni feed completo.
  if (compEsPredicaLinkDirecto()) {
    compLimpiarCompartidosTop();
    iniciarEscuchaCompartidosSubidos();
    renderCompartidos();
    return;
  }

  iniciarEscuchaCompartidos();
  iniciarEscuchaCompartidosStats();
  iniciarEscuchaCompartidosEdiciones();
  iniciarEscuchaCompartidosGuardados();
  iniciarEscuchaCompartidosImagenesGuardadas();
  iniciarEscuchaCompartidosDescargados();
  iniciarEscuchaCompartidosDevocionales();
  iniciarEscuchaCompartidosSubidos();
  iniciarEscuchaCompartidosOraciones();
  iniciarEscuchaOracionesPublicacionesCompartidos();
  iniciarEscuchaCompartidosOcultos();

  renderCompartidos();
};

function renderCompartidosTop() {
  const hero = comp$("compHero");
  const promos = comp$("compPromos");

  if (hero && hero.dataset.rendered !== "1") {
    hero.dataset.rendered = "1";

    hero.innerHTML = `
      <div class="comp-hero-card">
        <img
          data-va-imagen
          src="${compEscape(urlMiniaturaImagen(COMP_BANNER_URL))}"
          data-va-original="${compEscape(COMP_BANNER_URL)}"
          alt=""
          title="Horarios Vida Abundante"
          loading="eager"
          decoding="async"
        >
      </div>
    `;
  }

  window.vaActualizarInvitacionCompartidos?.();
  if (!promos || promos.dataset.rendered === "1") return;

  promos.dataset.rendered = "1";

  // ✅ En iPhone evitamos cargar carrusel/promos pesado,
  // pero igual dejamos los filtros.
  if (compEsIOS()) {
    promos.innerHTML = compRenderFiltrosHTML();
    return;
  }

  promos.innerHTML = `
    <div
      class="comp-promos-viewport"
      id="compPromosViewport"
      onpointerdown="compPausarPromos()"
      ontouchstart="compPausarPromos()"
    >
      <div class="comp-promos-slider">
        <div class="comp-promos-page">
          ${COMP_PROMOS.slice(0, 3).map((src, i) => `
            <span class="comp-promo-imagen" data-va-imagen-host><img
              data-va-imagen
              src="${compEscape(urlMiniaturaImagen(src))}"
              data-va-original="${compEscape(src)}"
              alt=""
              title="Promo ${i + 1}"
              loading="eager"
              decoding="async"
              onclick="compAbrirMedia('${compJs(src)}', 'imagen', 'Promo ${i + 1}')"
            ></span>
          `).join("")}
        </div>

        <div class="comp-promos-page">
          ${COMP_PROMOS.slice(3, 6).map((src, i) => `
            <span class="comp-promo-imagen" data-va-imagen-host><img
              data-va-imagen
              src="${compEscape(urlMiniaturaImagen(src))}"
              data-va-original="${compEscape(src)}"
              alt=""
              title="Promo ${i + 4}"
              loading="lazy"
              decoding="async"
              onclick="compAbrirMedia('${compJs(src)}', 'imagen', 'Promo ${i + 4}')"
            ></span>
          `).join("")}
        </div>
      </div>
    </div>

    ${compRenderFiltrosHTML()}
  `;

  setTimeout(compIniciarPromosAuto, 100);
}

function compIniciarPromosAuto() {
  const vp = document.getElementById("compPromosViewport");
  if (!vp) return;

  if (compPromosTimer) clearInterval(compPromosTimer);

  let segunda = false;

  compPromosTimer = setInterval(() => {
    if (!document.body.classList.contains("en-compartidos")) return;

    segunda = !segunda;

    vp.scrollTo({
      left: segunda ? vp.clientWidth : 0,
      behavior: "smooth"
    });
  }, 9000);
}

window.compPausarPromos = function compPausarPromos() {
  if (compPromosTimer) {
    clearInterval(compPromosTimer);
    compPromosTimer = null;
  }

  setTimeout(compIniciarPromosAuto, 12000);
};

function compEsRecursoInterno(item = {}) {
  return String(item.tipo || '').startsWith('cancionero') ||
    String(item.rama || '').toLowerCase() === 'cancionero' ||
    [item.id, item.edicionId, item._compId].some(id => /^can_/.test(String(id || '')));
}

function compFlattenCompartidos(val = {}) {
  const out = [];

  Object.entries(val || {}).forEach(([id, data]) => {
    if (!data || typeof data !== "object") return;

    // ✅ formato viejo: compartidos/{id}
    if (data.tipo) {
      out.push({
        id,
        _compId: id,
        ...data
      });
      return;
    }

    // ✅ formato nuevo: compartidos/imagenes/{id}, compartidos/notas/{id}, etc.
    Object.entries(data || {}).forEach(([subId, item]) => {
      if (!item || typeof item !== "object") return;

      out.push({
        id: `${id}_${subId}`,
        _grupo: id,
        _compId: subId,
        tipo: item.tipo || compTipoDesdeGrupo(id),
        ...item
      });
    });
  });

  return out.filter(item => !compEsRecursoInterno(item));
}

// Reanudar las lecturas del feed cuando cambia la sesión. La copia local nunca
// bloquea una respuesta de red y se conserva separada por cuenta.
export function escucharFeedConSesion({auth,r,recibir,error,onAuth=onAuthStateChanged,escuchar=onValueRed,leer=leerLocal,guardar=guardarLocal,borrar=borrarLocal,offline=sinRed,espera=10000,alReiniciar=()=>{}}){
  let turno=0,dejar=null,reloj=null;
  const salir=()=>{clearTimeout(reloj);dejar?.();dejar=null;};
  const dejarAuth=onAuth(auth,usuario=>{
    salir();const actual=++turno,uid=usuario?.uid||'',clave='lectura|'+uid+'|'+r.toString();
    let recibida=false,denegada=false,revision=0;
    const vigente=()=>actual===turno&&(auth.currentUser?.uid||'')===uid;
    alReiniciar();
    const copia=async()=>{const n=revision;try{const item=await leer(clave);if(vigente()&&!denegada&&!recibida&&revision===n&&item){recibir(snapshotLocal(item.datos,r));return true;}}catch{}return false;};
    if(offline())copia();
    reloj=setTimeout(async()=>{if(!vigente()||recibida||denegada)return;const hay=await copia();if(vigente()&&!recibida&&!hay)error(Error('No se pudo cargar esta sección. Revisá la conexión.'));},espera);
    dejar=escuchar(r,snap=>{
      if(!vigente())return;recibida=true;revision++;clearTimeout(reloj);
      recibir(snap);Promise.resolve(guardar(clave,{uid,datos:snap.val(),fecha:Date.now()})).catch(()=>{});
    },err=>{
      if(!vigente())return;denegada=/permission.?denied|unauthorized/i.test(err?.code||err?.message||'');revision++;clearTimeout(reloj);
      if(denegada)Promise.resolve(borrar(clave)).catch(()=>{});error(err);
    });
  });
  return ()=>{turno++;salir();dejarAuth?.();};
}
function escucharFeedPrincipal(db,ruta,recibir,error,reiniciar){
  return escucharFeedConSesion({auth:window.__FB.auth,r:ref(db,ruta),recibir:s=>{compErroresFeed.delete(ruta);recibir(s);},error:err=>{compErroresFeed.set(ruta,err);error(err);},alReiniciar:()=>{compErroresFeed.delete(ruta);reiniciar();}});
}
function iniciarEscuchaCompartidos() {
  if (compartidosEscuchaActiva) return;

  const db = compDB();
  if (!db) return;

  escucharFeedPrincipal(db, "compartidos", (snap) => {
    compBaseListo = true;

    const val = snap.val() || {};
    compartidosCache = compFlattenCompartidos(val);
    renderCompartidos();
  }, (err) => {
    compBaseListo = true;
    console.error("Error leyendo compartidos:", err);
    renderCompartidos();
  },()=>{compBaseListo=false;compartidosCache=[];renderCompartidos();});

  compartidosEscuchaActiva = true;
}

function iniciarEscuchaCompartidosStats() {
  if (compartidosStatsEscuchaActiva) return;

  const db = compDB();
  if (!db) return;

  onValue(ref(db, "edicionesStats"), (snap) => {
    compartidosStatsCache = snap.val() || {};
    window.__EDICIONES_STATS = compartidosStatsCache;
    renderCompartidos();
  });

  compartidosStatsEscuchaActiva = true;
}

function iniciarEscuchaCompartidosEdiciones() {
  if (compartidosEdicionesEscuchaActiva) return;

  const db = compDB();
  if (!db) return;

  escucharPublicaciones(db, "ediciones", (datos, listo = true) => {
    compEdicionesListo = listo;
    compartidosEdicionesCache = Object.entries(datos).map(([id, item]) => ({...item, id}))
      .filter(item => !compEsRecursoInterno(item));
    window.__EDICIONES_CACHE = compartidosEdicionesCache;
    renderCompartidos();
  });

  compartidosEdicionesEscuchaActiva = true;
}

function iniciarEscuchaCompartidosGuardados() {
  const uid = compUidActual();

  if (!uid) {
    compartidosGuardadosCache = {};
    compartidosGuardadosUid = null;
    compartidosGuardadosEscuchaActiva = false;
    renderCompartidos();
    return;
  }

  if (compartidosGuardadosEscuchaActiva && compartidosGuardadosUid === uid) return;

  const db = compDB();
  if (!db) return;

  compartidosGuardadosUid = uid;

  onValue(ref(db, `panelEdiciones/${uid}`), (snap) => {
    compartidosGuardadosCache = snap.val() || {};
    window.__EDICIONES_GUARDADAS = compartidosGuardadosCache;
    renderCompartidos();
  });

  compartidosGuardadosEscuchaActiva = true;
}

function iniciarEscuchaCompartidosImagenesGuardadas() {
  const uid = compUidActual();

  if (!uid) {
    compartidosImagenesGuardadasCache = {};
    compartidosImagenesGuardadasUid = null;
    compartidosImagenesGuardadasEscuchaActiva = false;
    renderCompartidos();
    return;
  }

  if (
    compartidosImagenesGuardadasEscuchaActiva &&
    compartidosImagenesGuardadasUid === uid
  ) return;

  const db = compDB();
  if (!db) return;

  compartidosImagenesGuardadasUid = uid;

  onValue(ref(db, `panelImagenesPersonal/${uid}`), (snap) => {
    compartidosImagenesGuardadasCache = snap.val() || {};
    renderCompartidos();
  });

  compartidosImagenesGuardadasEscuchaActiva = true;
}

function iniciarEscuchaCompartidosDescargados() {
  const uid = compUidActual();

  if (!uid) {
    compartidosDescargadosCache = {};
    compartidosDescargadosUid = null;
    compartidosDescargadosEscuchaActiva = false;
    renderCompartidos();
    return;
  }

  if (compartidosDescargadosEscuchaActiva && compartidosDescargadosUid === uid) return;

  const db = compDB();
  if (!db) return;

  compartidosDescargadosUid = uid;

  onValue(ref(db, `panelDescargasEdiciones/${uid}`), (snap) => {
    compartidosDescargadosCache = snap.val() || {};
    window.__EDICIONES_DESCARGADAS = compartidosDescargadosCache;
    renderCompartidos();
  });

  compartidosDescargadosEscuchaActiva = true;
}

function iniciarEscuchaCompartidosDevocionales() {
  if (compartidosDevocionalesEscuchaActiva) return;

  const db = compDB();
  if (!db) return;

escucharFeedPrincipal(db, "devocionalesIglesia", (snap) => {
  compDevocionalesListo = true;

  const val = snap.val() || {};
  const items = [];

  for (const [uid, byTs] of Object.entries(val)) {
    if (!byTs || typeof byTs !== "object") continue;

    for (const [ts, it] of Object.entries(byTs)) {
      if (!it || typeof it !== "object") continue;

      items.push({
        id: `dev_${uid}_${ts}`,
        tipo: "devocional",
        uidOwner: uid,
        tsKey: Number(ts) || 0,
        ...it
      });
    }
  }

  compartidosDevocionalesCache = items;
  renderCompartidos();
}, (err) => {
  compDevocionalesListo = true;
  console.error("Error leyendo devocionales para Compartidos:", err);
  renderCompartidos();
},()=>{compDevocionalesListo=false;compartidosDevocionalesCache=[];renderCompartidos();});

  compartidosDevocionalesEscuchaActiva = true;
}

function iniciarEscuchaCompartidosSubidos() {
  if (compartidosSubidosEscuchaActiva) return;

  const db = compDB();
  if (!db) return;

escucharPublicaciones(db, "subidosIglesia", (val, listo = true) => {
  compSubidosListo = listo;

  compartidosSubidosCache = Object.entries(val)
    .map(([id, it]) => ({
      id: `sub_${id}`,
      tipo: "subido",
      _subidoId: id,
      ...(it || {})
    }));

  renderCompartidos();
}, (err) => {
  compSubidosListo = true;
  console.error("Error leyendo subidos para Compartidos:", err);
  renderCompartidos();
});

  compartidosSubidosEscuchaActiva = true;
}

function iniciarEscuchaCompartidosOraciones() {
  if (compartidosOracionesEscuchaActiva) return;

  const db = compDB();
  if (!db) return;

  // ✅ Compartidos solo lee las oraciones públicas.
  // Ruta:
  // devocionalesOracionesPublicas/{uidOwner}/{tsKey}/{oracionId}
  onValue(ref(db, "devocionalesOracionesPublicas"), (snap) => {
    compartidosOracionesCache = snap.val() || {};
    renderCompartidos();
  }, (err) => {
    console.error("Error leyendo oraciones públicas de devocionales:", err);
  });

  compartidosOracionesEscuchaActiva = true;
}

/* =========================================================
   ORACIONES GENERALES PARA PUBLICACIONES DE COMPARTIDOS
   - Devocionales siguen usando su sistema original.
   - Este sistema cubre: nota, imagen, edicion, rh y subido.
========================================================= */

function iniciarEscuchaOracionesPublicacionesCompartidos() {
  if (compartidosOracionesPublicacionesEscuchaActiva) return;

  const db = compDB();
  if (!db) return;

  onValue(ref(db, "compartidosOracionesPublicas"), (snap) => {
    compartidosOracionesPublicacionesCache = snap.val() || {};
    renderCompartidos();
  }, (err) => {
    console.error("Error leyendo oraciones públicas de publicaciones:", err);
  });

  compartidosOracionesPublicacionesEscuchaActiva = true;
}

function compOraPathPublica(key, id = "") {
  return `compartidosOracionesPublicas/${key}${id ? "/" + id : ""}`;
}

function compOraPathMia(uid, key, id = "") {
  return `compartidosOracionesMias/${uid}/${key}${id ? "/" + id : ""}`;
}

function compOraNotificar(texto) {
  if (typeof window.mostrarToast === "function") {
    window.mostrarToast(texto);
  } else {
    alert(texto);
  }
}

function compOraRequerirLogin() {
  const uid = compUidActual();

  if (uid) return uid;

  if (typeof window.abrirLoginParaGuardarMiPanel === "function") {
    window.abrirLoginParaGuardarMiPanel();
  } else {
    window.location.href = "login.html";
  }

  return "";
}

function compOraUsuarioNombre() {
  const user = window.__FB?.auth?.currentUser;

  return String(
    user?.displayName ||
    user?.email?.split("@")[0] ||
    "Hermano/a"
  ).trim();
}

function compOraColorSeguro(color = "#fff4b8") {
  const limpio = String(color || "").trim();

  return /^#[0-9a-f]{6}$/i.test(limpio)
    ? limpio
    : "#fff4b8";
}

function compOraSetColorVisual(color = "#fff4b8") {
  const c = compOraColorSeguro(color);

  const input = document.getElementById("compOraColor");
  if (input) {
    input.value = c;
  }

  const host = document.getElementById("compOraColorHost");
  if (!host) return;

  host.style.setProperty("--pickr-color", c);
  host.style.background = c;
  host.style.backgroundColor = c;

  try {
    if (host._pickr && typeof host._pickr.setColor === "function") {
      host._pickr.setColor(c, true);
    }
  } catch (_) {}
}

function compOraBuscarItem(key) {
  return compUnificarItems().find(item =>
    compKeyItem(item) === key ||
    compKeyOracionesItem(item) === key
  ) || null;
}

function compOraTituloItem(item = {}) {
  if (item.tipo === "nota") {
    return String(item.titulo || item.title || "Nota compartida").trim();
  }

  if (item.tipo === "imagen") {
    return String(compTituloImagen(item) || "Imagen compartida").trim();
  }

  if (item.tipo === "edicion") {
    return String(item.titulo || "Edición compartida").trim();
  }

  if (item.tipo === "subido") {
    return String(compItemTitulo(item) || "Publicación compartida").trim();
  }

  if (item.tipo === "rh") {
    return String(item.titulo || "Recurso compartido").trim();
  }

  return "Publicación compartida";
}

function compOraFecha(ts) {
  if (!ts) return "";

  try {
    return new Date(Number(ts)).toLocaleString("es-AR", {
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch {
    return "";
  }
}

function compOraAsegurarModales() {
  if (!document.getElementById("compOraModal")) {
    const modal = document.createElement("div");
    modal.id = "compOraModal";
    modal.className = "comp-ora-overlay";

    modal.innerHTML = `
      <div class="comp-ora-card">
        <button
          type="button"
          class="comp-ora-close"
          onclick="compCerrarModalOracionPublicacion()"
          aria-label="Cerrar"
        >✕</button>

        <h3 id="compOraModalTitulo">🙏 Dejar oración</h3>

        <textarea
          id="compOraTexto"
          class="comp-ora-textarea"
          placeholder="Escribí tu oración o comentario..."
        ></textarea>

        <div class="comp-ora-controls">
<label class="comp-ora-color-label">
  <span>Color</span>

  <input id="compOraColor" type="hidden" value="#fff4b8">

  <button
    type="button"
    id="compOraColorHost"
    class="pickr-host"
    data-target="#compOraColor"
    aria-label="Color oración"
    title="Color oración"
  ></button>
</label>

          <label class="comp-ora-publica-label">
            <input id="compOraPublica" type="checkbox" checked>
            <span>Mostrar públicamente</span>
          </label>
        </div>

        <div class="comp-ora-actions-modal">
          <button
            type="button"
            class="btn-primary"
            onclick="compGuardarOracionPublicacion()"
          >
            Guardar
          </button>

          <button
            type="button"
            class="btn-primary"
            onclick="compCerrarModalOracionPublicacion()"
          >
            Cancelar
          </button>
        </div>
      </div>
    `;

    modal.addEventListener("click", (e) => {
      if (e.target === modal) {
        window.compCerrarModalOracionPublicacion();
      }
    });

    document.body.appendChild(modal);

    setTimeout(() => {
  if (typeof window.initPickrEnHosts === "function") {
    window.initPickrEnHosts("#compOraColorHost");
  }

  compOraSetColorVisual("#fff4b8");
}, 0);
  }

  if (!document.getElementById("compOraListaModal")) {
    const modalLista = document.createElement("div");
    modalLista.id = "compOraListaModal";
    modalLista.className = "comp-ora-overlay";

    modalLista.innerHTML = `
      <div class="comp-ora-card comp-ora-card--lista">
        <button
          type="button"
          class="comp-ora-close"
          onclick="compCerrarListaOracionesPublicacion()"
          aria-label="Cerrar"
        >✕</button>

        <h3>🙏 Oraciones</h3>

        <div id="compOraListaContenido" class="comp-ora-lista-contenido">
          <div class="comp-ora-vacio">Cargando...</div>
        </div>
      </div>
    `;

    modalLista.addEventListener("click", (e) => {
      if (e.target === modalLista) {
        window.compCerrarListaOracionesPublicacion();
      }
    });

    document.body.appendChild(modalLista);
  }
}

function compOraAbrirModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;

  modal.style.display = "flex";
  modal.classList.add("abierto");
  document.body.classList.add("modal-open");
}

function compOraCerrarModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;

  try {
    document.activeElement?.blur?.();
  } catch (_) {}

  modal.style.display = "none";
  modal.classList.remove("abierto");

  if (!document.querySelector(".comp-ora-overlay.abierto")) {
    document.body.classList.remove("modal-open");
  }
}

window.compCerrarModalOracionPublicacion = function compCerrarModalOracionPublicacion() {
  compOraEdicionActual = {
    key: "",
    id: "",
    data: null
  };

  compOraCerrarModal("compOraModal");
};

window.compCerrarListaOracionesPublicacion = function compCerrarListaOracionesPublicacion() {
  compOraListaActual = {};
  compOraCerrarModal("compOraListaModal");
};

window.compAbrirModalOracionPublicacion = function compAbrirModalOracionPublicacion(key) {
  const uid = compOraRequerirLogin();
  if (!uid) return;

  const item = compOraBuscarItem(key);
  if (!item) {
    alert("No encontré esa publicación.");
    return;
  }

  compOraAsegurarModales();

  compOraEdicionActual = {
    key,
    id: "",
    data: null
  };

  const titulo = document.getElementById("compOraModalTitulo");
  const texto = document.getElementById("compOraTexto");
  const color = document.getElementById("compOraColor");
  const publica = document.getElementById("compOraPublica");

  if (titulo) {
    titulo.textContent = `🙏 ${compOraTituloItem(item)}`;
  }

  if (texto) texto.value = "";
 compOraSetColorVisual("#fff4b8");
  if (publica) publica.checked = true;

  compOraAbrirModal("compOraModal");

  setTimeout(() => texto?.focus(), 80);
};

window.compGuardarOracionPublicacion = async function compGuardarOracionPublicacion() {
  const db = compDB();
  const uid = compOraRequerirLogin();

  if (!db || !uid) return;

  const key = String(compOraEdicionActual.key || "").trim();
  const item = compOraBuscarItem(key);

  if (!key || !item) {
    alert("No encontré esa publicación.");
    return;
  }

  const texto = String(document.getElementById("compOraTexto")?.value || "").trim();
  const color = compOraColorSeguro(document.getElementById("compOraColor")?.value);
  const publica = !!document.getElementById("compOraPublica")?.checked;

  if (!texto) {
    alert("Escribí una oración antes de guardar.");
    return;
  }

  const anterior = compOraEdicionActual.data || {};
  const ahora = Date.now();

  const id = compOraEdicionActual.id || `${ahora}_${uid.slice(0, 8)}`;

  const data = {
    ...anterior,
    texto,
    color,
    publica,
    autorUid: uid,
    autorNombre: anterior.autorNombre || compOraUsuarioNombre(),
    creadoEn: Number(anterior.creadoEn || ahora),
    editadoEn: compOraEdicionActual.id ? ahora : 0,

    publicacionKey: key,
    publicacionTipo: item.tipo || "",
    publicacionTitulo: compOraTituloItem(item)
  };

  try {
    await set(ref(db, compOraPathMia(uid, key, id)), data);

    if (publica) {
      await set(ref(db, compOraPathPublica(key, id)), data);
    } else {
      await remove(ref(db, compOraPathPublica(key, id))).catch(() => {});
    }

    window.compCerrarModalOracionPublicacion();

    compOraNotificar(
      publica
        ? "🙏 Oración publicada"
        : "🙏 Oración guardada solo para vos"
    );

    renderCompartidos();

  } catch (e) {
    console.error("No pude guardar oración de publicación:", e);
    alert("No pude guardar la oración.\n\nDetalle: " + (e?.message || e));
  }
};

async function compOraLeerPropias(key) {
  const uid = compUidActual();
  const getFn = window.__FB_API?.get;
  const db = compDB();

  if (!uid || !db || typeof getFn !== "function") return {};

  try {
    const snap = await getFn(ref(db, compOraPathMia(uid, key)));
    return snap.val() || {};
  } catch (e) {
    console.warn("No pude leer oraciones propias de esta publicación:", e);
    return {};
  }
}

window.compAbrirListaOracionesPublicacion = async function compAbrirListaOracionesPublicacion(key) {
  compOraAsegurarModales();
  compOraAbrirModal("compOraListaModal");

  const box = document.getElementById("compOraListaContenido");
  if (!box) return;

  box.innerHTML = `<div class="comp-ora-vacio">Cargando...</div>`;

  const uid = compUidActual();
  const publicas = compartidosOracionesPublicacionesCache?.[key] || {};
  const propias = await compOraLeerPropias(key);

  const combinadas = {
    ...publicas,
    ...propias
  };

  const entries = Object.entries(combinadas)
    .filter(([, it]) => it && typeof it === "object")
    .sort((a, b) => Number(b[1]?.creadoEn || 0) - Number(a[1]?.creadoEn || 0));

  if (!entries.length) {
    box.innerHTML = `
      <div class="comp-ora-vacio">
        Todavía no hay oraciones visibles en esta publicación.
      </div>
    `;
    return;
  }

  compOraListaActual = {};

  box.innerHTML = entries.map(([id, it]) => {
const esMia = !!uid && String(it.autorUid || "") === String(uid);
const puedeEditar = esMia;
const color = compOraColorSeguro(it.color);
const privada = it.publica === false;
const autor = esMia ? "Tú" : "Hermano/a";

    compOraListaActual[`${key}__${id}`] = it;

    return `
      <div class="comp-ora-item" style="background:${compEscape(color)};">
        <div class="comp-ora-item-head">
          <strong>${compEscape(autor)}</strong>
          <span>
            ${privada ? "Privada · " : ""}
            ${compEscape(compOraFecha(it.creadoEn))}
          </span>
        </div>

        <div class="comp-ora-item-texto">${compEscape(it.texto || "")}</div>

        ${puedeEditar ? `
          <div class="comp-ora-item-actions">
            <button
  type="button"
  class="btn-primary"
  onclick="compEditarOracionPublicacion('${compJs(key)}', '${compJs(id)}')"
  title="Editar oración"
  aria-label="Editar oración"
>
  <i class="fa-solid fa-pen"></i>
</button>

<button
  type="button"
  class="btn-primary comp-ora-danger"
  onclick="compBorrarOracionPublicacion('${compJs(key)}', '${compJs(id)}')"
  title="Borrar oración"
  aria-label="Borrar oración"
>
  <i class="fa-solid fa-trash"></i>
</button>
          </div>
        ` : ``}
      </div>
    `;
  }).join("");
};

window.compEditarOracionPublicacion = function compEditarOracionPublicacion(key, id) {
  const uid = compOraRequerirLogin();
  if (!uid) return;

  const data = compartidosOracionesPublicacionesCache?.[key]?.[id] || null;

  if (!data) {
    alert("No encontré esa oración.");
    return;
  }

  if (String(data.autorUid || "") !== String(uid)) {
    alert("Solo podés editar tus propias oraciones.");
    return;
  }

  const item = compOraBuscarItem(key);

  if (!item) {
    alert("No encontré esa publicación.");
    return;
  }

  compOraAsegurarModales();

  compOraEdicionActual = {
    key,
    id,
    data
  };

  const titulo = document.getElementById("compOraModalTitulo");
  const texto = document.getElementById("compOraTexto");
  const color = document.getElementById("compOraColor");
  const publica = document.getElementById("compOraPublica");

  if (titulo) {
    titulo.textContent = "🙏 Editar oración";
  }

  if (texto) texto.value = data.texto || "";
  compOraSetColorVisual(data.color);
  if (publica) publica.checked = data.publica !== false;

  compOraAbrirModal("compOraModal");

  setTimeout(() => texto?.focus(), 80);
};

window.compBorrarOracionPublicacion = async function compBorrarOracionPublicacion(key, id) {
  const uid = compOraRequerirLogin();
  const db = compDB();

  if (!uid || !db) return;

  const data = compartidosOracionesPublicacionesCache?.[key]?.[id] || null;

  if (!data) {
    alert("No encontré esa oración.");
    return;
  }

  const esMia = String(data.autorUid || "") === String(uid);
  const admin = compEsAdmin();

  if (!esMia && !admin) {
    alert("Solo podés borrar tus propias oraciones.");
    return;
  }

  if (!confirm("¿Borrar esta oración?")) return;

  const autorUid = String(data.autorUid || "");

  try {
    const tareas = [
      remove(ref(db, compOraPathPublica(key, id)))
    ];

    // ✅ También borra la copia personal del autor real.
    if (autorUid) {
      tareas.push(
        remove(ref(db, compOraPathMia(autorUid, key, id))).catch(() => {})
      );
    }

    await Promise.all(tareas);

    compOraNotificar("🗑 Oración borrada");
    renderCompartidos();

  } catch (e) {
    console.error("No pude borrar oración:", e);
    alert("No pude borrar la oración.");
  }
};

function compCantidadOracionesPublicacion(item = {}) {
  if (!item || item.tipo === "devocional") return 0;

 const key = compKeyOracionesItem(item);
  return Object.keys(compartidosOracionesPublicacionesCache?.[key] || {}).length;
}

function compAccionesOracionPublicacion(item = {}) {
  // ✅ Devocionales conservan su sistema actual.
  if (!item || item.tipo === "devocional") return "";

const key = compKeyOracionesItem(item);

  return `
    <button
      class="btn-primary"
      type="button"
      onclick="compAbrirModalOracionPublicacion('${compJs(key)}')"
      aria-label="Dejar oración"
      title="Dejar oración"
    >
      🙏
    </button>
  `;
}

function compRenderOracionesPublicacionHTML(item = {}) {
  // ✅ Los devocionales ya tienen su propio render directo de oraciones.
  if (!item || item.tipo === "devocional") return "";

const key = compKeyOracionesItem(item);
  const uidActual = String(compUidActual() || "");
  const admin = compEsAdmin();

  const lista = Object.entries(
    compartidosOracionesPublicacionesCache?.[key] || {}
  )
    .filter(([, it]) =>
      it &&
      typeof it === "object" &&
      it.publica !== false
    )
    .sort((a, b) =>
      Number(b[1]?.creadoEn || 0) - Number(a[1]?.creadoEn || 0)
    );

  if (!lista.length) return "";

  return `
    <div class="comp-dev-oraciones-wrap">
      <div class="comp-dev-oraciones-titulo">🙏 Oraciones</div>

      <div class="comp-dev-oraciones-lista">
        ${lista.map(([id, it]) => {
          const fondo = compOraColorSeguro(it.color || "#fff4b8");

          const colorTexto = typeof compColorContraste === "function"
            ? compColorContraste(fondo)
            : "#000000";

          const esMia = !!uidActual &&
            String(it.autorUid || "") === uidActual;

          // ✅ Nunca mostramos nombre real de la cuenta
          const autor = esMia ? "Tú" : "Hermano/a";

          const fechaTxt = it.creadoEn
            ? new Date(Number(it.creadoEn)).toLocaleDateString("es-AR", {
                day: "2-digit",
                month: "2-digit",
                year: "2-digit"
              })
            : "";

          const puedeEditar = esMia;
          const puedeBorrar = esMia || admin;

          return `
            <div
              class="comp-dev-oracion"
              style="background:${compEscape(fondo)}; color:${compEscape(colorTexto)};"
            >
              <div class="comp-dev-oracion-top">
                <span>${compEscape(autor)}</span>
                <span>${compEscape(fechaTxt)}</span>
              </div>

              <div class="comp-dev-oracion-texto">${compEscape(it.texto || "")}</div>

              ${(puedeEditar || puedeBorrar) ? `
                <div class="comp-dev-oracion-actions">

                  ${puedeEditar ? `
                    <button
                      type="button"
                      onclick="compEditarOracionPublicacion('${compJs(key)}', '${compJs(id)}')"
                      title="Editar oración"
                      aria-label="Editar oración"
                    >
                      <i class="fa-solid fa-pen"></i>
                    </button>
                  ` : ``}

                  ${puedeBorrar ? `
                    <button
                      type="button"
                      class="comp-dev-oracion-delete"
                      onclick="compBorrarOracionPublicacion('${compJs(key)}', '${compJs(id)}')"
                      title="Borrar oración"
                      aria-label="Borrar oración"
                    >
                      <i class="fa-solid fa-trash"></i>
                    </button>
                  ` : ``}

                </div>
              ` : ``}
            </div>
          `;
        }).join("")}
      </div>
    </div>
  `;
}

/*
  ✅ Agrega los botones a la fila de acciones que la publicación ya tiene.
  Así no hay que reescribir una por una nota, imagen, edición, RH y prédica.
*/
function compAgregarOracionesAPublicacionHTML(html = "", item = {}) {
  if (!html || !item || item.tipo === "devocional") return html;

  const botones = compAccionesOracionPublicacion(item);
  const oraciones = compRenderOracionesPublicacionHTML(item);

  let salida = String(html);

  if (salida.includes('<div class="comp-post-actions')) {
    salida = salida.replace(
      /<div class="comp-post-actions([^"]*)">/,
      `<div class="comp-post-actions$1">${botones}`
    );
  } else if (salida.includes('<div class="devBigActions">')) {
    salida = salida.replace(
      '<div class="devBigActions">',
      `<div class="devBigActions">${botones}`
    );
  } else {
    salida = salida.replace(
      /<\/article>\s*$/,
      `<div class="comp-post-actions">${botones}</div></article>`
    );
  }

  if (oraciones) {
    salida = salida.replace(
      /<\/article>\s*$/,
      `${oraciones}</article>`
    );
  }

  return salida;
}

function iniciarEscuchaCompartidosOcultos() {
  if (compartidosOcultosEscuchaActiva) return;

  const db = compDB();
  if (!db) return;

  onValue(ref(db, "compartidosOcultos"), (snap) => {
    compartidosOcultosCache = snap.val() || {};
    renderCompartidos();
  });

  compartidosOcultosEscuchaActiva = true;
}

function compEsAdmin() {
  return !!(
    window.__ES_ADMIN ||
    window.__ADMIN ||
    window.__FB?.auth?.currentUser?.admin
  );
}

function compOwnerUid(item = {}) {
  return String(
    item.publicadoPor ||
    item.uid ||
    item.uidOwner ||
    item.ownerUid ||
    item.sourceUid ||
    ""
  );
}

function compEsPropia(item = {}) {
  const uidActual = String(compUidActual() || "");
  return !!uidActual && compOwnerUid(item) === uidActual;
}

function compKeyItem(item) {
  return [
    item?.tipo || "",
    item?.edicionId || "",
    item?._subidoId || "",
    item?.uidOwner || "",
    item?.tsKey || "",
    item?._compId || "",
    item?.url || ""
  ].join("__").replace(/[.#$/\[\]]/g, "_");
}

function compKeyOracionesItem(item = {}) {
  return String(
    item?.sourceOracionesKey ||
    item?.sourceCompKey ||
    item?.publicacionKey ||
    compKeyItem(item)
  ).trim();
}

function compUrlClave(url = "") {
  return String(url || "")
    .trim()
    .replace(/^https:\/(?!\/)/i, "https://")
    .replace(/^http:\/(?!\/)/i, "http://");
}

function compCheckMiniHTML(activo = false) {
  if (!activo) return "";

  return `
    <span
      class="comp-check-mini"
      style="
        position:absolute;
        left:72%;
        bottom:-7px;
        transform:translateX(-50%);
        width:14px;
        height:14px;
        border-radius:999px;
        background:#8dbdff;
        color:#fff;
        display:flex;
        align-items:center;
        justify-content:center;
        box-shadow:0 0 0 2px #fff;
        line-height:1;
        pointer-events:none;
        z-index:2;
        font-size:9px;
      "
    >
      <i class="fa-solid fa-check"></i>
    </span>
  `;
}

function compEstaImagenGuardada(key, item = {}) {
  const url = compUrlClave(item.url || item.imagenUrl || "");
  const sourcePath = compPathCompartido(item);
  const sourceCompId = String(item._compId || "").trim();
  const sourceKey = compKeyOracionesItem(item);

  return Object.values(compartidosImagenesGuardadasCache || {}).some(g => {
    if (!g || typeof g !== "object") return false;

    if (key && String(g.sourceCompKey || "") === String(key)) return true;
    if (sourceKey && String(g.sourceOracionesKey || "") === String(sourceKey)) return true;
    if (sourcePath && String(g.sourceCompPath || "") === String(sourcePath)) return true;
    if (sourceCompId && String(g.sourceCompId || "") === String(sourceCompId)) return true;

    const gUrl = compUrlClave(g.originalUrl || g.url || "");
    return !!url && !!gUrl && url === gUrl && String(g.origen || "") === "compartidos";
  });
}

function compMarcarBotonesImagenGuardada(key) {
  document.querySelectorAll("[data-comp-img-save]").forEach(btn => {
    if (btn.dataset.compImgSave === key) {
      btn.innerHTML = `
        <i class="fa-solid fa-heart-circle-check"></i>
        ${compCheckMiniHTML(true)}
      `;
      btn.classList.add("guardado", "activo");
      btn.title = "Guardado en Mi Panel";
      btn.setAttribute("aria-label", "Guardado en Mi Panel");
      btn.style.position = "relative";
      btn.style.overflow = "visible";
    }
  });
}

function compPathCompartido(item) {
  if (item?._grupo && item?._compId) {
    return `compartidos/${item._grupo}/${item._compId}`;
  }

  if (!item?._auto && item?._compId) {
    return `compartidos/${item._compId}`;
  }

  return "";
}

window.compBorrarSoloCompartidos = async function compBorrarSoloCompartidos(key, path = "") {
  const db = compDB();

  if (!db) {
    alert("Firebase no está listo.");
    return;
  }

  if (!compEsAdmin()) {
    alert("Solo admin puede borrar de Compartidos.");
    return;
  }

  const ok = confirm("¿Quitar esta publicación solo de Compartidos?");
  if (!ok) return;

  try {
    const pathLimpio = String(path || "").trim();

    // ✅ Si es una imagen publicada desde Mi Panel:
    // path viene como compartidos/imagenes/ID
    const esImagenCompartida = pathLimpio.startsWith("compartidos/imagenes/");
    const compIdImagen = esImagenCompartida
      ? pathLimpio.split("/").pop()
      : "";

    if (pathLimpio) {
      await remove(ref(db, pathLimpio));
    } else {
      await set(ref(db, `compartidosOcultos/${key}`), true);
    }

    // ✅ Esto quita al instante el check y el botón activo
    // en Mi Panel > Imágenes, solo cuando lo borrado fue imagen.
    if (
      compIdImagen &&
      typeof window.panelImagenQuitarEstadoPublicado === "function"
    ) {
      window.panelImagenQuitarEstadoPublicado(compIdImagen);
    }

    // ✅ Refrescamos Compartidos también.
    if (typeof renderCompartidos === "function") {
      renderCompartidos();
    }

    alert("Quitado de Compartidos.");

  } catch (e) {
    console.error(e);
    alert("No pude quitarlo de Compartidos.");
  }
};

function compDeleteBtn(item) {
  if (!compEsAdmin()) return "";

  const key = compKeyItem(item);
  const path = compPathCompartido(item);

  return `
    <button
      type="button"
      class="comp-action-delete"
      onclick="compBorrarSoloCompartidos('${compJs(key)}', '${compJs(path)}')"
      title="Quitar solo de Compartidos"
    >
      <i class="fa-solid fa-trash"></i>
    </button>
  `;
}

function compStats(edicionId) {
  const s = compartidosStatsCache?.[edicionId] || window.__EDICIONES_STATS?.[edicionId] || {};
  return {
    guardados: Number(s.guardados || 0),
    descargas: Number(s.descargas || 0),
    compartidos: Number(s.compartidos || 0)
  };
}

function compEstaDescargada(edicionId) {
  const local = localStorage.getItem(`edicion_descargada_${edicionId}`) === "1";

  return !!(
    local ||
    compartidosDescargadosCache?.[edicionId] ||
    window.__EDICIONES_DESCARGADAS?.[edicionId]
  );
}

function compEstaGuardada(edicionId) {
  return !!(
    compartidosGuardadosCache?.[edicionId] ||
    window.__EDICIONES_GUARDADAS?.[edicionId]
  );
}

function compActionButton({ title, onclick, icon, count = 0, saved = false }) {
  // ✅ En Compartidos NO mostramos contadores.
  // Los contadores quedan solo en Recursos > Ediciones.
  return `
    <button
      type="button"
      class="${saved ? "comp-action-saved" : ""}"
      onclick="${onclick}"
      title="${compEscape(title)}"
    >
      <span class="comp-action-wrap">
        <i class="${icon}"></i>
      </span>
    </button>
  `;
}

function compFileName(url, fallback = "archivo.png") {
  try {
    const limpio = String(url || "").split("?")[0];
    const nombre = limpio.split("/").pop() || fallback;
    return nombre;
  } catch {
    return fallback;
  }
}

function compEsVideoUrl(url = "", mime = "") {
  const u = String(url || "").toLowerCase();
  const m = String(mime || "").toLowerCase();

  return (
    m.startsWith("video/") ||
    u.endsWith(".mp4") ||
    u.endsWith(".webm") ||
    u.endsWith(".mov")
  );
}

function compEsImageUrl(url = "", mime = "") {
  const u = String(url || "").toLowerCase();
  const m = String(mime || "").toLowerCase();

  return (
    m.startsWith("image/") ||
    u.endsWith(".png") ||
    u.endsWith(".jpg") ||
    u.endsWith(".jpeg") ||
    u.endsWith(".webp")
  );
}

function compItemTitulo(item) {
  return String(
    item?.titulo ||
    item?.title ||
    item?.cita ||
    item?.descripcion ||
    item?.etiqueta ||
    "Compartido"
  );
}

function compItemFecha(item) {
  const ts = compTs(item);
  if (!ts) return "";

  try {
    return new Date(ts).toLocaleDateString("es-AR", {
      day: "2-digit",
      month: "2-digit",
      year: "2-digit"
    });
  } catch {
    return "";
  }
}

function compRegistrarDevocionalParaAcciones(item = {}) {
  const uidOwner = String(item.uidOwner || "");
  const tsKey = Number(item.tsKey || item.fecha || item.ts || 0);

  const id = String(
    item.id ||
    (uidOwner && tsKey ? `dev_${uidOwner}_${tsKey}` : "")
  ).trim();

  const normalizado = {
    ...item,
    id,
    uidOwner,
    tsKey,
    fecha: Number(item.fecha || tsKey || Date.now()),
    url: item.url || item.imagenUrl || "",
    audioGithubUrl: item.audioGithubUrl || item.audioUrl || "",
    texto: item.texto || item.textoLibre || "",
    cita: item.cita || "",
    versiculo: item.versiculo || ""
  };

  window.__DEV_ITEMS_PUBLICADOS = Array.isArray(window.__DEV_ITEMS_PUBLICADOS)
    ? window.__DEV_ITEMS_PUBLICADOS
    : [];

  if (id) {
    const idx = window.__DEV_ITEMS_PUBLICADOS.findIndex(x => String(x.id) === id);

    if (idx >= 0) {
      window.__DEV_ITEMS_PUBLICADOS[idx] = normalizado;
    } else {
      window.__DEV_ITEMS_PUBLICADOS.push(normalizado);
    }
  }

  return normalizado;
}

function compBuscarReferenciaEnTexto(txt = "") {
  const s = String(txt || "").trim();
  if (!s) return "";

  const m = s.match(/\b(?:[1-3]\s*)?[A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑáéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑa-záéíóúñ]+){0,3}\s+\d{1,3}\s*:\s*\d{1,3}(?:\s*[-–]\s*\d{1,3})?\b/);

  return m ? m[0].replace(/\s+/g, " ").trim() : "";
}

function compDevOracionesVisibles(uidOwner, tsKey) {
  const uid = compUidActual();
  const raw = compartidosOracionesCache?.[uidOwner]?.[tsKey] || {};
  const entries = Object.entries(raw || {});

  return entries
    .map(([id, it]) => ({ id, ...(it || {}) }))
    .filter(it => it.publica === true || (uid && it.autorUid === uid))
    .sort((a, b) => Number(b.fecha || 0) - Number(a.fecha || 0));
}

function compNormalizarEtiqueta(txt = "") {
  return String(txt || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function compEsPredica(item) {
  const et = compNormalizarEtiqueta(item?.etiqueta || "");
  const citas = Array.isArray(item?.predicaCitas) ? item.predicaCitas : [];

  return et === "predica" && (
    citas.length ||
    String(item?.predicaIntroduccion || item?.introduccionPredica || "").trim() ||
    String(item?.predicaNotaFinal || item?.notaFinalGeneral || "").trim()
  );
}

function compRangoVersiculos(nums = []) {
  const arr = Array.from(new Set(
    (nums || []).map(Number).filter(n => Number.isFinite(n))
  )).sort((a, b) => a - b);

  if (!arr.length) return "";

  const partes = [];
  let inicio = arr[0];
  let anterior = arr[0];

  for (let i = 1; i < arr.length; i++) {
    if (arr[i] === anterior + 1) {
      anterior = arr[i];
    } else {
      partes.push(inicio === anterior ? `${inicio}` : `${inicio}-${anterior}`);
      inicio = anterior = arr[i];
    }
  }

  partes.push(inicio === anterior ? `${inicio}` : `${inicio}-${anterior}`);
  return partes.join(",");
}

function compReferenciaItem(item = {}) {
  const directo = String(
    item.titulo ||
    item.ref ||
    item.referencia ||
    item.cita ||
    item.versiculoRef ||
    item.refCompleta ||
    item.referenciaBiblica ||
    ""
  ).trim();

  if (directo && directo.toLowerCase() !== "compartido") return directo;

  const libro = String(item.libro || "").trim();
  const capitulo = Number(item.capitulo || 0);
  const versiculos = Array.isArray(item.versiculos) ? item.versiculos : [];

  if (libro && capitulo && versiculos.length) {
    return `${libro} ${capitulo}:${compRangoVersiculos(versiculos)}`;
  }

  if (libro && capitulo) {
    return `${libro} ${capitulo}`;
  }

  const desdeTexto = compBuscarReferenciaEnTexto([
    item.titulo,
    item.title,
    item.descripcion,
    item.textoLibre,
    item.texto,
    item.fileName,
    item.nombre
  ].filter(Boolean).join(" "));

  if (desdeTexto) return desdeTexto;

  return "";
}

function compTituloImagen(item = {}) {
  return compReferenciaItem(item) || "Compartido";
}

function compTituloNota(item = {}) {
  return compReferenciaItem(item) || String(item.titulo || item.title || "Nota").trim();
}

function compNotaFondo(item = {}) {
  return String(
    item.color ||
    item.fondo ||
    item.fondoColor ||
    item.highlightColor ||
    item.resaltadoColor ||
    item.colorNota ||
    "#fff4b8"
  ).trim();
}

function compImagenKey(item = {}) {
  return compKeyItem(item);
}

function compDevKey(item = {}) {
  return [
    item.uidOwner || "",
    item.tsKey || "",
    item.url || item.imagenUrl || ""
  ].join("__").replace(/[.#$/\[\]]/g, "_");
}

window.compGuardarImagenCompartidaEnMiPanel = async function compGuardarImagenCompartidaEnMiPanel(key) {
  const db = compDB();
  const uid = compUidActual();

  if (!db || !uid) {
    if (typeof window.abrirLoginParaGuardarMiPanel === "function") {
      window.abrirLoginParaGuardarMiPanel();
    } else {
      window.location.href = "login.html";
    }
    return;
  }

  const item = compUnificarItems().find(x =>
    x.tipo === "imagen" && compImagenKey(x) === key
  );

  if (!item) {
    alert("No encontré esa imagen.");
    return;
  }

  if (compEsPropia(item)) {
    if (typeof mostrarToast === "function") {
      mostrarToast("Esta imagen ya es tuya y ya está en Mi Panel.");
    }
    return;
  }

  if (compEstaImagenGuardada(key, item)) {
    compMarcarBotonesImagenGuardada(key);

    if (typeof mostrarToast === "function") {
      mostrarToast("✅ Esta imagen ya está guardada en Mi Panel");
    }

    return;
  }

  const ts = Date.now();
  const url = item.url || item.imagenUrl || "";
  const sourceCompPath = compPathCompartido(item);
  const sourceCompKey = compKeyItem(item);
  const sourceOracionesKey = compKeyOracionesItem(item);

  try {
    await set(ref(db, `panelImagenesPersonal/${uid}/${ts}`), {
      url,
      originalUrl: url,
      disenosImagen:item.disenosImagen || null,
      disenosOrden:item.disenosOrden || null,
      disenoPortadaId:item.disenoPortadaId || null,
      fecha: ts,
      uid,
      tipo: "imagen",

      libro: item.libro || "",
      capitulo: Number(item.capitulo || 0),
      versiculos: Array.isArray(item.versiculos) ? item.versiculos : [],
      versiculosDetalle:referenciasDePublicacion(item),
      seleccionOrden:referenciasDePublicacion(item).map(r=>r.id),
      ref: compReferenciaItem(item),

      origen: "compartidos",
      tipoTexto: item.tipoTexto || "biblia",
      textoLibre: item.textoLibre || item.texto || "",

      audioOk: !!(item.audioOk || item.audioGithubUrl || item.audioUrl || item.audio),
      audioGithubUrl: item.audioGithubUrl || item.audioUrl || item.audio || "",
      audioUrl: item.audioUrl || item.audioGithubUrl || item.audio || "",

      // ✅ clave de la publicación original de Compartidos
      // para no republicar y para conservar oraciones
      sourceCompPath,
      sourceCompId: item._compId || "",
      sourceGrupo: item._grupo || "",
      sourceCompKey,
      sourceOracionesKey
    });

    compartidosImagenesGuardadasCache[ts] = {
      sourceCompPath,
      sourceCompId: item._compId || "",
      sourceCompKey,
      sourceOracionesKey,
      originalUrl: url,
      origen: "compartidos"
    };

    compMarcarBotonesImagenGuardada(key);

    if (typeof mostrarToast === "function") mostrarToast("💙 Guardado en Mi Panel");
    else alert("Guardado en Mi Panel.");

  } catch (e) {
    console.error(e);
    alert("No pude guardar la imagen en Mi Panel.");
  }
};

window.compGuardarDevocionalCompartidoEnMiPanel = async function compGuardarDevocionalCompartidoEnMiPanel(key) {
  const db = compDB();
  const uid = compUidActual();

  if (!db || !uid) {
  if (typeof window.abrirLoginParaGuardarMiPanel === "function") {
    window.abrirLoginParaGuardarMiPanel();
  } else {
    window.location.href = "login.html";
  }
  return;
}

  const item = compUnificarItems().find(x => x.tipo === "devocional" && compDevKey(x) === key);

  if (!item) {
    alert("No encontré ese devocional.");
    return;
  }

  const ts = Date.now();
  const url = item.url || item.imagenUrl || "";

  try {
    await set(ref(db, `panelImagenesPersonal/${uid}/${ts}`), {
      url,
      fecha: ts,
      origen: "devocional_publicado",
      tipoTexto: "devocional",
      textoLibre: item.texto || item.textoLibre || "",
      audioOk: !!(item.audioOk || item.audioGithubUrl || item.audioUrl),
      audioGithubUrl: item.audioGithubUrl || item.audioUrl || "",
      cita: item.cita || "",
      versiculo: item.versiculo || "",
      devocionalKey: key,
      sourceUid: item.uidOwner || "",
      sourceTs: item.tsKey || 0
    });

    document.querySelectorAll("[data-comp-dev-save]").forEach(btn => {
      if (btn.dataset.compDevSave === key) {
        btn.innerHTML = `<i class="fa-solid fa-heart-circle-check"></i>`;
        btn.classList.add("guardado", "activo");
        btn.title = "Guardado en Mi Panel";
      }
    });

    if (typeof mostrarToast === "function") mostrarToast("💙 Guardado en Mi Panel");
    else alert("Guardado en Mi Panel.");

  } catch (e) {
    console.error(e);
    alert("No pude guardar el devocional en Mi Panel.");
  }
};

function compRenderImagen(item) {
  const url = item.url || item.imagenUrl || "";
  const tituloBase = compTituloImagen(item);
  const titulo = compEscape(tituloBase);
  const textoLibre = String(item.textoLibre || "").trim();
const key = compImagenKey(item);
const guardada = compEstaImagenGuardada(key, item);

const guardarBtn = compEsPropia(item) ? "" : `
<button
  class="btn-primary ${guardada ? "guardado activo" : ""}"
  type="button"
  data-comp-img-save="${compEscape(key)}"
  onclick="compGuardarImagenCompartidaEnMiPanel('${compJs(key)}')"
  aria-label="${guardada ? "Guardado en Mi Panel" : "Guardar en Mi Panel"}"
  title="${guardada ? "Guardado en Mi Panel" : "Guardar en Mi Panel"}"
  style="position:relative; overflow:visible;"
>
  <i class="fa-solid ${guardada ? "fa-heart-circle-check" : "fa-heart-circle-plus"}"></i>
  ${compCheckMiniHTML(guardada)}
</button>
  `;

  if (typeof window.panelImagenRenderCardHTML !== "function") {
    return `
      <article class="comp-post comp-post--imagen">
        <div class="comp-post-head">
          <div class="comp-avatar">
            <i class="fa-solid fa-image"></i>
          </div>

          <div>
            <div class="comp-post-title">${titulo}</div>
            <div class="comp-post-meta">Imagen compartida</div>
          </div>
        </div>

        <div class="comp-post-media" onclick="if(event.target.closest('button,a')) return; const c=this.querySelector('[data-va-carrusel]'),d=c?.querySelectorAll('.va-diseno-slide img')[Number(c.dataset.disenoActivo)||0]; compAbrirMedia(d?.dataset.vaOriginal || d?.src || '${compJs(url)}', 'imagen', '${compJs(tituloBase)}')" role="button">
          ${carruselImagenHTML(item,key)}${referenciasHTML(item,{agruparPorCapitulo:true,lineaUnica:true})}
        </div>

        ${textoLibre ? `<div class="comp-post-note-text">${compEscape(textoLibre)}</div>` : ``}

        <div class="comp-post-actions">
          <button type="button" onclick="descargarImagenPanel('${compJs(url)}')" title="Descargar">
            <i class="fa-solid fa-download"></i>
          </button>

          <button type="button" onclick="compartirImagenPanel('${compJs(url)}')" title="Compartir">
            <i class="fa-solid fa-share-nodes"></i>
          </button>

          ${guardarBtn}
        </div>

        ${compDeleteBtn(item)}
      </article>
    `;
  }

  const card = window.panelImagenRenderCardHTML(
    {
      ...item,
      id: item.id || item._compId || compKeyItem(item),
      url,
      audioGithubUrl: item.audioGithubUrl || item.audioUrl || item.audio || "",
      audioUrl: item.audioUrl || item.audioGithubUrl || item.audio || "",
      audioOk: !!(item.audioOk || item.audioGithubUrl || item.audioUrl || item.audio)
    },
    {
      idPrefix: "compImg_",
      mostrarDescargar: true,
      mostrarCompartir: true,
      mostrarEliminar: false,

      // ✅ guardar queda en la misma línea que descargar/compartir
      extraAcciones: guardarBtn
    }
  );

  return `
    <article class="comp-post comp-post--imagen comp-post--reutilizada">
      <div class="comp-post-head">
        <div class="comp-avatar">
          <i class="fa-solid fa-image"></i>
        </div>

        <div>
          <div class="comp-post-title">${titulo}</div>
          <div class="comp-post-meta">Imagen compartida</div>
        </div>
      </div>

      <div
        class="comp-card-click-wrap"
        onclick="if(event.target.closest('button,a,audio,video,input,textarea,select')) return; const c=this.querySelector('[data-va-carrusel]'),d=c?.querySelectorAll('.va-diseno-slide img')[Number(c.dataset.disenoActivo)||0]; const u=d?.dataset.vaOriginal || d?.src || '${compJs(url)}'; compAbrirMedia(u, 'imagen', '${compJs(tituloBase)}')"
      >
        ${card}
      </div>

      ${textoLibre ? `<div class="comp-post-note-text">${compEscape(textoLibre)}</div>` : ``}

      ${compDeleteBtn(item)}
    </article>
  `;
}

function compNormalizarLibroNombre(txt = "") {
  return String(txt || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function compPrimerTextoValido(...vals) {
  for (const v of vals) {
    if (Array.isArray(v)) {
      const txt = v
        .map(x => typeof x === "object" ? (x?.texto || x?.text || x?.versiculo || "") : x)
        .filter(Boolean)
        .join(" ")
        .trim();
      if (txt) return txt;
      continue;
    }

    if (v && typeof v === "object") {
      const txt = Object.values(v)
        .map(x => typeof x === "object" ? (x?.texto || x?.text || x?.versiculo || "") : x)
        .filter(Boolean)
        .join(" ")
        .trim();
      if (txt) return txt;
      continue;
    }

    const txt = String(v || "").trim();
    if (txt) return txt;
  }

  return "";
}

function compBuscarLibroEnBiblia(data, libro) {
  if (!data || !libro) return null;

  const objetivo = compNormalizarLibroNombre(libro);

  if (!Array.isArray(data) && typeof data === "object") {
    if (data[libro]) return data[libro];

    for (const [k, v] of Object.entries(data)) {
      if (compNormalizarLibroNombre(k) === objetivo) return v;
      if (v && typeof v === "object") {
        const nom = v.nombre || v.libro || v.name || v.book || v.abbrev || v.abreviatura || "";
        if (compNormalizarLibroNombre(nom) === objetivo) return v;
      }
    }
  }

  if (Array.isArray(data)) {
    return data.find(v => {
      const nom = v?.nombre || v?.libro || v?.name || v?.book || v?.abbrev || v?.abreviatura || "";
      return compNormalizarLibroNombre(nom) === objetivo;
    }) || null;
  }

  return null;
}

function compBuscarCapituloEnLibro(libroData, capitulo) {
  const cap = Number(capitulo || 0);
  if (!libroData || !cap) return null;

  if (Array.isArray(libroData)) return libroData[cap - 1] || libroData[cap] || null;

  if (typeof libroData === "object") {
    return (
      libroData[cap] ||
      libroData[String(cap)] ||
      libroData.capitulos?.[cap - 1] ||
      libroData.capitulos?.[cap] ||
      libroData.chapters?.[cap - 1] ||
      libroData.chapters?.[cap] ||
      null
    );
  }

  return null;
}

function compBuscarVersiculoEnCapitulo(capData, num) {
  const n = Number(num || 0);
  if (!capData || !n) return "";

  let v = "";

  if (Array.isArray(capData)) {
    v = capData[n - 1] || capData[n] || "";
  } else if (typeof capData === "object") {
    v = (
      capData[n] ||
      capData[String(n)] ||
      capData.versiculos?.[n - 1] ||
      capData.versiculos?.[n] ||
      capData.verses?.[n - 1] ||
      capData.verses?.[n] ||
      ""
    );
  }

  if (v && typeof v === "object") {
    return String(v.texto || v.text || v.versiculo || v.v || "").trim();
  }

  return String(v || "").trim();
}

function compTextoBiblicoDesdeGlobales(item = {}) {
  const libro = String(item.libro || item.book || "").trim();
  const capitulo = Number(item.capitulo || item.chapter || 0);
  const versiculos = Array.isArray(item.versiculos)
    ? item.versiculos
    : (item.versiculoNumero ? [item.versiculoNumero] : []);

  if (!libro || !capitulo || !versiculos.length) return "";

  const fuentes = [
    window.BIBLIA_RV1960,
    window.bibliaRV1960,
    window.__BIBLIA_RV1960__,
    window.BIBLIA?.RV1960,
    window.bibliaData?.RV1960,
    window.BIBLIA_NTV,
    window.bibliaNTV,
    window.__BIBLIA_NTV__,
    window.BIBLIA?.NTV,
    window.bibliaData?.NTV,
    window.bibliaData,
    window.biblia
  ].filter(Boolean);

  for (const fuente of fuentes) {
    const libroData = compBuscarLibroEnBiblia(fuente, libro);
    const capData = compBuscarCapituloEnLibro(libroData, capitulo);
    const textos = versiculos
      .map(n => {
        const txt = compBuscarVersiculoEnCapitulo(capData, n);
        return txt ? `${Number(n)}. ${txt}` : "";
      })
      .filter(Boolean);

    if (textos.length) return textos.join(" ");
  }

  return "";
}

function compTextoVersiculoNota(item = {}, textoNota = "", titulo = "") {
  const directo = compPrimerTextoValido(
    item.textoVersiculo,
    item.versiculoTexto,
    item.textoBiblico,
    item.textoBiblia,
    item.textoSeleccionado,
    item.textoOriginal,
    item.versiculosTexto,
    item.fragmentoBiblico,
    item.contenidoBiblico,
    item.versiculoCompleto
  );

  const desdeGlobales = directo || compTextoBiblicoDesdeGlobales(item);
  const limpio = String(desdeGlobales || "").trim();

  if (!limpio) return "";
  if (limpio === String(textoNota || "").trim()) return "";
  if (limpio === String(titulo || "").trim()) return "";

  return limpio;
}

function compFechaHoraNota(item = {}) {
  const ts = compTs(item);
  if (!ts) return "";

  try {
    return new Date(ts).toLocaleString("es-AR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch {
    return "";
  }
}

function compDatosImagenNota(item = {}) {
  const titulo = String(item.titulo || item.title || "Nota").trim() || "Nota";
  const texto = String(item.texto || item.nota || item.textoLibre || "").trim();

  const versiculo = compTextoVersiculoNota(item, texto, titulo);
  const referencia = compReferenciaItem(item) || "Nota";
  const fecha = compFechaHoraNota(item);

  return {
    referencias:referenciasDePublicacion(item),
    titulo,
    referencia,
    meta: [referencia, fecha].filter(Boolean).join(" · "),
    versiculo,
    texto,
    fondo: compNotaFondo(item)
  };
}

function compBuscarNotaPorKey(key) {
  return compUnificarItems().find(item =>
    item.tipo === "nota" &&
    compKeyItem(item) === key
  );
}

window.compCompartirNotaComoImagen = async function compCompartirNotaComoImagen(key, boton = null) {
  const item = compBuscarNotaPorKey(key);

  if (!item) {
    alert("No encontré esa nota.");
    return;
  }

  if (typeof window.notaCompartirComoImagen !== "function") {
    alert("Todavía no está listo el generador de imagen de notas.");
    return;
  }

  await window.notaCompartirComoImagen(
    compDatosImagenNota(item),
    `compartidos_${key}`,
    boton
  );
};

window.compDescargarNotaComoImagen = async function compDescargarNotaComoImagen(key, boton = null) {
  const item = compBuscarNotaPorKey(key);

  if (!item) {
    alert("No encontré esa nota.");
    return;
  }

  if (typeof window.notaDescargarComoImagen !== "function") {
    alert("Todavía no está listo el generador de imagen de notas.");
    return;
  }

  await window.notaDescargarComoImagen(
    compDatosImagenNota(item),
    `compartidos_${key}`,
    boton
  );
};

window.compGuardarNotaCompartidaEnMiPanel = async function compGuardarNotaCompartidaEnMiPanel(key, boton = null) {
  const db = compDB();
  const uid = compUidActual();

  if (!db || !uid) {
    if (typeof window.abrirLoginParaGuardarMiPanel === "function") {
      window.abrirLoginParaGuardarMiPanel();
    } else {
      window.location.href = "login.html";
    }
    return;
  }

  const item = compBuscarNotaPorKey(key);

  if (!item) {
    alert("No encontré esa nota.");
    return;
  }

  if (compEsPropia(item)) {
    if (typeof mostrarToast === "function") {
      mostrarToast("Esta nota ya es tuya y ya está en Mi Panel.");
    }
    return;
  }

  if (boton?.classList.contains("guardado")) {
    if (typeof mostrarToast === "function") {
      mostrarToast("✅ Esta nota ya está guardada en Mi Panel");
    }
    return;
  }

  const datos = compDatosImagenNota(item);

  const audioUrl =
  String(
    item.audioUrl ||
    item.audioGithubUrl ||
    item.audio ||
    ""
  ).trim();

  const id = window.crypto?.randomUUID
    ? window.crypto.randomUUID()
    : String(Date.now());

  try {
    if (boton) boton.disabled = true;

    // ✅ Las notas de Mi Panel salen de marcadores/{uid},
    // no de panelImagenesPersonal.
    await set(ref(db, `marcadores/${uid}/${id}`), {
      titulo: datos.titulo,
      nota: datos.texto,
      color: datos.fondo,
      destacada: true,
      keep: false,

      libro: item.libro || "",
      capitulo: Number(item.capitulo || 0),
      versiculos: Array.isArray(item.versiculos) ? item.versiculos : [],
      versiculosDetalle:referenciasDePublicacion(item),
      seleccionOrden:referenciasDePublicacion(item).map(r=>r.id),
      ref: datos.referencia || "",
textoVersiculo: datos.versiculo || "",

// También conserva el audio publicado.
audioUrl,
audioGithubUrl: audioUrl,
audio: audioUrl,
audioTexto:
  String(item.audioTexto || "").trim(),

audioFecha:
  Number(
    item.audioFecha ||
    item.audioTs ||
    0
  ),

audioOk: !!audioUrl,

origen: item.origen === "abc" ? "abc" : "compartidos",
      abcTexto: item.abcTexto || datos.versiculo || "",

      fecha: Date.now(),
      sourceUid: compOwnerUid(item),
      sourceCompKey: key
    });

    if (boton) {
      boton.innerHTML = `<i class="fa-solid fa-heart-circle-check"></i>`;
      boton.classList.add("guardado", "activo");
      boton.title = "Guardada en Mi Panel";
      boton.setAttribute("aria-label", "Guardada en Mi Panel");
    }

    if (typeof mostrarToast === "function") {
      mostrarToast("💙 Nota guardada en Mi Panel");
    }

  } catch (e) {
    console.error(e);
    alert("No pude guardar la nota en Mi Panel.");

  } finally {
    if (boton) boton.disabled = false;
  }
};

function compPrepararImagenNotaCompartida(key) {
  const item = compBuscarNotaPorKey(key);

  if (!item) return;
  if (typeof window.notaPrepararComoImagen !== "function") return;

  const datos = compDatosImagenNota(item);

  window.notaPrepararComoImagen(datos, `compartidos_${key}`)
    .catch(e => console.warn("No pude precargar la nota compartida:", e));
}

let compNotasShareObserver = null;

function compObservarNotasParaCompartir() {
  const cards = document.querySelectorAll(
    "#compLista .comp-post--nota[data-comp-nota-key]"
  );

  if (!cards.length) return;

  if (!("IntersectionObserver" in window)) {
    cards.forEach(card => {
      compPrepararImagenNotaCompartida(card.dataset.compNotaKey || "");
    });
    return;
  }

  if (!compNotasShareObserver) {
    compNotasShareObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;

        const card = entry.target;
        const key = card.dataset.compNotaKey || "";

        compPrepararImagenNotaCompartida(key);
        compNotasShareObserver.unobserve(card);
      });
    }, {
      rootMargin: "280px 0px"
    });
  }

  cards.forEach(card => {
    compNotasShareObserver.observe(card);
  });
}

function compRenderNota(item) {
  const tituloRaw = String(item.titulo || item.title || "Nota").trim() || "Nota";
  const titulo = compEscape(tituloRaw);

  const referenciaRaw = compReferenciaItem(item) || "Nota compartida";
  const fechaRaw = compItemFecha(item);
  const metaRaw = [referenciaRaw, fechaRaw].filter(Boolean).join(" · ");
  const meta = compEscape(metaRaw);

  const textoRaw = String(
    item.texto ||
    item.nota ||
    item.textoLibre ||
    ""
  ).trim();

  const texto = compEscape(textoRaw);

  const versoRaw = compTextoVersiculoNota(item, textoRaw, tituloRaw);
  const verso = compEscape(versoRaw);

  const fondo = compNotaFondo(item);

  const colorTexto = typeof compColorContraste === "function"
    ? compColorContraste(fondo)
    : "#000000";

  const key = compKeyItem(item);

  const audioUrl =
  String(
    item.audioUrl ||
    item.audioGithubUrl ||
    item.audio ||
    ""
  ).trim();

  const guardarBtn = compEsPropia(item) ? "" : `
    <button
      class="btn-primary"
      type="button"
      data-comp-nota-save="${compEscape(key)}"
      onclick="compGuardarNotaCompartidaEnMiPanel('${compJs(key)}', this)"
      title="Guardar en Mi Panel"
      aria-label="Guardar en Mi Panel"
    >
      <i class="fa-solid fa-heart-circle-plus"></i>
    </button>
  `;

  return `
    <article
      class="comp-post comp-post--nota"
      data-comp-nota-key="${compEscape(key)}"
      style="
        --comp-nota-fondo:${compEscape(fondo)};
        --comp-nota-texto:${compEscape(colorTexto)};
        background:${compEscape(fondo)};
        color:${compEscape(colorTexto)};
      "
    >
      <div class="comp-post-head">
        <div class="comp-avatar">
          <i class="fa-solid fa-comment-dots"></i>
        </div>

        <div>
          <div class="comp-post-title">${titulo}</div>
          <div class="comp-post-meta">${meta}</div>
        </div>
      </div>

      ${referenciasHTML(item)}
      <div class="comp-post-nota-contenido">
        ${verso ? `
          <div class="comp-post-verse-block">${verso}</div>
        ` : ``}

        ${texto ? `
          <div class="comp-post-note-block">${texto}</div>
        ` : ``}
      </div>

      ${
        audioUrl
          ? `
            <div class="nota-audio-publicado">
              <audio
                controls
                preload="none"
                src="${compEscape(urlMedioR2(audioUrl))}"
              ></audio>
            </div>
          `
          : ``
      }

      <div class="comp-post-actions comp-post-actions--nota">
        <button
          class="btn-primary"
          type="button"
          onclick="compDescargarNotaComoImagen('${compJs(key)}', this)"
          title="Descargar PNG"
          aria-label="Descargar PNG"
        >
          <i class="fa-solid fa-download"></i>
        </button>

        <button
          class="btn-primary"
          type="button"
          onclick="compCompartirNotaComoImagen('${compJs(key)}', this)"
          title="Compartir"
          aria-label="Compartir"
        >
          <i class="fa-solid fa-share-nodes"></i>
        </button>

        ${guardarBtn}
      </div>

      ${compDeleteBtn(item)}
    </article>
  `;
}

function compColorContraste(hex = "#ffffff") {
  let h = String(hex || "#ffffff").trim();

  if (h.startsWith("rgb")) {
    const nums = h.match(/\d+/g)?.map(Number) || [255, 255, 255];
    const lum = 0.299 * nums[0] + 0.587 * nums[1] + 0.114 * nums[2];
    return lum > 160 ? "#000000" : "#ffffff";
  }

  h = h.replace("#", "");

  if (h.length === 3) {
    h = h.split("").map(x => x + x).join("");
  }

  const r = parseInt(h.slice(0, 2), 16) || 255;
  const g = parseInt(h.slice(2, 4), 16) || 255;
  const b = parseInt(h.slice(4, 6), 16) || 255;

  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  return lum > 160 ? "#000000" : "#ffffff";
}

function compRenderOracionesDevocionalHTML(item) {
  const uidOwner = String(item.uidOwner || item.sourceUid || item.ownerUid || item.devocionalUid || "");
  const tsKey = Number(item.tsKey || item.sourceTs || item.devocionalTs || item.fecha || item.ts || 0);

  const oraciones = compDevOracionesVisibles(uidOwner, tsKey);

  if (!oraciones.length) return "";

  const uidActual = String(compUidActual() || "");
  const admin = compEsAdmin();

  return `
    <div class="comp-dev-oraciones-wrap">
      <div class="comp-dev-oraciones-titulo">🙏 Oraciones</div>

      <div class="comp-dev-oraciones-lista">
        ${oraciones.map(o => {
          const fondo = o.color || "#f5f5f5";
          const colorTexto = compColorContraste(fondo);

          const esMia = !!uidActual &&
            String(o.autorUid || "") === uidActual;

          // ✅ Nunca mostramos nombre de cuenta en Compartidos
          const autor = esMia ? "Tú" : "Hermano/a";

          const fechaTxt = o.fecha
            ? new Date(o.fecha).toLocaleDateString("es-AR", {
                day: "2-digit",
                month: "2-digit",
                year: "2-digit"
              })
            : "";

          const oracionId = String(o.id || o.comentId || o.key || "");

          const puedeEditar = !!oracionId && esMia;
          const puedeBorrar = !!oracionId && (esMia || admin);

          return `
            <div
              class="comp-dev-oracion"
              style="background:${compEscape(fondo)}; color:${compEscape(colorTexto)};"
            >
              <div class="comp-dev-oracion-top">
                <span>${compEscape(autor)}</span>
                <span>${compEscape(fechaTxt)}</span>
              </div>

              <div class="comp-dev-oracion-texto">${compEscape(o.texto || "")}</div>

              ${(puedeEditar || puedeBorrar) ? `
                <div class="comp-dev-oracion-actions">

                  ${puedeEditar ? `
                    <button
                      type="button"
                      onclick="devEditarOracionPropia('${compJs(uidOwner)}','${compJs(tsKey)}','${compJs(oracionId)}')"
                      title="Editar oración"
                      aria-label="Editar oración"
                    >
                      <i class="fa-solid fa-pen"></i>
                    </button>
                  ` : ``}

                  ${puedeBorrar ? `
                    <button
                      type="button"
                      class="comp-dev-oracion-delete"
                      onclick="devBorrarOracionPropia('${compJs(uidOwner)}','${compJs(tsKey)}','${compJs(oracionId)}')"
                      title="Borrar oración"
                      aria-label="Borrar oración"
                    >
                      <i class="fa-solid fa-trash"></i>
                    </button>
                  ` : ``}

                </div>
              ` : ``}
            </div>
          `;
        }).join("")}
      </div>
    </div>
  `;
}

function compCapitalizarReferenciaBiblica(txt = "") {
  const s = String(txt || "")
    .replace(/\s+/g, " ")
    .trim();

  return s.replace(
    /^((?:[1-3]\s*)?[A-Za-zÁÉÍÓÚÑáéíóúñ]+(?:\s+[A-Za-zÁÉÍÓÚÑáéíóúñ]+){0,4})(\s+\d{1,3}\s*:\s*\d{1,3}.*)$/i,
    (_, libro, resto) => {
      const limpio = libro.toLocaleLowerCase("es-AR");
      const libroOk = limpio.replace(/^([1-3]\s*)?([a-záéíóúñ])/, (m, num = "", letra) => {
        return num + letra.toLocaleUpperCase("es-AR");
      });

      return libroOk + resto;
    }
  );
}

function compTituloDevocional(item = {}) {
  return compCapitalizarReferenciaBiblica(compItemTitulo(item));
}

function compRenderDevocional(item) {
  const titulo = compEscape(compTituloDevocional(item));
  const fecha = compEscape(compItemFecha(item));
  const url = item.url || item.imagenUrl || "";
  const fileName = compFileName(url, "devocional.png");
  const key = compDevKey(item);

  const oracionesHTML = compRenderOracionesDevocionalHTML(item);

  const guardarBtn = `
    <button
      class="btn-primary"
      type="button"
      data-comp-dev-save="${compEscape(key)}"
      onclick="compGuardarDevocionalCompartidoEnMiPanel('${compJs(key)}')"
      aria-label="Guardar en Mi Panel"
      title="Guardar en Mi Panel"
    >
      <i class="fa-solid fa-heart-circle-plus"></i>
    </button>
  `;

  if (typeof window.devRenderDevocionalCardHTML !== "function") {
    return `
      <article class="comp-post comp-post--devocional">
        <div class="comp-post-head">
          <div class="comp-avatar">
            <i class="fa-solid fa-book-bible"></i>
          </div>

          <div>
            <div class="comp-post-title">${titulo}</div>
            <div class="comp-post-meta">Devocional${fecha ? " · " + fecha : ""}</div>
          </div>
        </div>

        <div class="comp-post-media" onclick="compAbrirMedia('${compJs(url)}', 'imagen')" role="button">
          ${url
            ? `<img src="${compEscape(url)}" alt="${titulo}" loading="lazy">`
            : `<div class="comp-post-empty">Sin imagen</div>`
          }
        </div>

        <div class="comp-post-actions">
          <button type="button"
            onclick="devAbrirModalOracion('${compJs(item.uidOwner || "")}', ${Number(item.tsKey || 0)})"
            title="Dejar oración">
            <i class="fa-solid fa-hands-praying"></i>
          </button>

          ${guardarBtn}

          <button type="button"
            onclick="devCompartirImagenItem('${compJs(url)}', '${compJs(fileName)}')"
            title="Compartir">
            <i class="fa-solid fa-share-nodes"></i>
          </button>

          <button type="button"
            onclick="devDescargarImagenItem('${compJs(url)}', '${compJs(fileName)}')"
            title="Descargar">
            <i class="fa-solid fa-download"></i>
          </button>
        </div>

        ${oracionesHTML}
        ${compDeleteBtn(item)}
      </article>
    `;
  }

  const card = window.devRenderDevocionalCardHTML(item, {
    idPrefix: "compDev_",
    mostrarBorrar: false,
    mostrarOracion: true,
    mostrarListaOraciones: false,

    // ✅ apagamos el guardar interno de devocionales.js
    // porque ese buscaba en __DEV_ITEMS_PUBLICADOS y daba “No encontré ese devocional”
    mostrarGuardar: false,

    mostrarCompartir: true,
    mostrarDescargar: true,

    // ✅ agregamos el guardar propio de Compartidos dentro de la misma línea de acciones
    extraAcciones: guardarBtn
  });

  return `
    <article class="comp-post comp-post--devocional comp-post--reutilizada">
      <div class="comp-post-head">
        <div class="comp-avatar">
          <i class="fa-solid fa-book-bible"></i>
        </div>

        <div>
          <div class="comp-post-title">${titulo}</div>
          <div class="comp-post-meta">Devocional${fecha ? " · " + fecha : ""}</div>
        </div>
      </div>

      <div class="comp-card-click-wrap">
        ${card}
      </div>

      ${oracionesHTML}
      ${compDeleteBtn(item)}
    </article>
  `;
}

function compCssEscape(v) {
  const s = String(v ?? "");

  if (window.CSS && typeof window.CSS.escape === "function") {
    return window.CSS.escape(s);
  }

  return s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function compActualizarEstadoBotonPredica(card) {
  if (!card) return;

  const abierta =
    card.classList.contains(
      "comp-predica-expandida"
    );

  const wrap =
    card.querySelector(
      ".comp-predica-abierta-wrap"
    );

  if (wrap) {
    wrap.title =
      abierta
        ? "Prédica completa"
        : "Tocar para desplegar";
  }
}

window.compTogglePredicaCompartidos = function compTogglePredicaCompartidos(subidoId, ev = null) {
  if (ev) {
    ev.preventDefault();
    ev.stopPropagation();
  }

  const id = String(subidoId || "");

  const card = document.querySelector(
    `.comp-post--predica-abierta[data-comp-predica-id="${compCssEscape(id)}"]`
  );

  if (!card) return;

  const yaAbierta = card.classList.contains("comp-predica-expandida");
  if (compEsPredicaLinkDirecto()) {
    if (ev?.currentTarget?.classList.contains("comp-predica-desplegar--cerrar")) {
      window.compCerrarPredicaDirecta();
    }
    return;
  }

  document
    .querySelectorAll(".comp-post--predica-abierta.comp-predica-expandida")
    .forEach(el => {
      if (el !== card) {
        el.classList.remove("comp-predica-expandida");
        compActualizarEstadoBotonPredica(el);
      }
    });

  card.classList.toggle("comp-predica-expandida", !yaAbierta);
  compActualizarEstadoBotonPredica(card);
};

// ✅ Tocando fuera de la prédica, se comprime otra vez.
if (!window.__COMP_PREDICA_COMPRIMIR_CLICK_READY) {
  window.__COMP_PREDICA_COMPRIMIR_CLICK_READY = true;

  document.addEventListener("click", e => {
    if (compEsPredicaLinkDirecto() || e.target.closest(".comp-post--predica-abierta")) return;

    document
      .querySelectorAll(".comp-post--predica-abierta.comp-predica-expandida")
      .forEach(el => {
        el.classList.remove("comp-predica-expandida");
        compActualizarEstadoBotonPredica(el);
      });
  });
}

function compCrearBotonPredicaIntro(
  subidoId,
  accion = "abrir"
) {
  const esCerrar =
    accion === "cerrar";

  const btn =
    document.createElement("button");

  btn.type = "button";

  btn.className =
    `comp-predica-desplegar ${
      esCerrar
        ? "comp-predica-desplegar--cerrar"
        : "comp-predica-desplegar--abrir"
    }`;

  btn.title =
    esCerrar
      ? "Cerrar prédica"
      : "Desplegar prédica";

  btn.setAttribute(
    "aria-label",
    esCerrar
      ? "Cerrar prédica"
      : "Desplegar prédica"
  );

  btn.setAttribute(
    "onclick",
    `compTogglePredicaCompartidos('${compJs(subidoId)}', event)`
  );

  btn.innerHTML =
    esCerrar
      ? `<i class="fa-solid fa-chevron-up"></i>`
      : `<i class="fa-solid fa-arrow-down-short-wide"></i>`;

  return btn;
}

function compPrepararPredicaCompartidosHTML(
  html = "",
  subidoId = "",
  item = {}
) {
  const raw = String(html || "").trim();

  if (!raw) return "";

  const tpl =
    document.createElement("template");

  tpl.innerHTML = raw;

  const root = tpl.content;

  /*
    Eliminamos cualquier botón viejo que pudiera
    haber quedado dentro del HTML.
  */
  root
    .querySelectorAll(".comp-predica-desplegar")
    .forEach(btn => btn.remove());

  const marco =
    root.querySelector(".subidos-visor-marco") ||
    root.querySelector(".comp-predica-full") ||
    root.firstElementChild;

  if (!marco) {
    return raw;
  }

  /*
    Esta parte queda siempre visible.
  */
  const resumen =
    document.createElement("div");

  resumen.className =
    "comp-predica-resumen subidos-visor-marco";

  /*
    Conserva el fondo elegido para la prédica.
  */
  const estiloMarco =
    marco.getAttribute("style");

  if (estiloMarco) {
    resumen.setAttribute(
      "style",
      estiloMarco
    );
  }

  const moverAlResumen = elemento => {
    if (
      elemento &&
      elemento.parentNode
    ) {
      resumen.appendChild(elemento);
    }
  };

  const encabezado =
    marco.querySelector(
      ".subidos-visor-encabezado-predica"
    );

  const archivo =
    marco.querySelector(
      ".subidos-visor-archivo"
    );

  const titulo =
    marco.querySelector(
      ".subidos-visor-predica-titulo"
    );

  const audio =
    marco.querySelector(
      ".subidos-predica-audio"
    );

  const primeraCita =
    marco.querySelector(
      ".subidos-visor-bloque-primera"
    );

  /*
    Solo tomamos una introducción cuando el item
    realmente tiene introducción.

    Así evitamos confundir la nota final
    con la introducción.
  */
  const hayIntroduccion =
    String(
      item?.predicaIntroduccion ||
      item?.introduccionPredica ||
      ""
    ).trim();

  let bloqueIntroduccion = null;

  if (hayIntroduccion) {
    const intro =
      marco.querySelector(
        ".subidos-visor-intro"
      );

    if (intro) {
      const padre =
        intro.parentElement;

      bloqueIntroduccion =
        padre &&
        padre !== marco &&
        padre.children.length === 1
          ? padre
          : intro;
    }
  }

  /*
    Orden de la prédica comprimida:
    encabezado, archivo, título, audio,
    introducción y primera cita.
  */
  moverAlResumen(encabezado);
  moverAlResumen(archivo);
  moverAlResumen(titulo);
  moverAlResumen(audio);
  moverAlResumen(bloqueIntroduccion);
  moverAlResumen(primeraCita);

  /*
    Botón visible debajo del primer versículo.
  */
  const pieResumen =
    document.createElement("div");

pieResumen.className =
  "comp-predica-expandir-wrap comp-predica-expandir-wrap--abrir";

pieResumen.appendChild(
  compCrearBotonPredicaIntro(
    subidoId,
    "abrir"
  )
);

  resumen.appendChild(pieResumen);

  /*
    Lo que queda dentro del HTML original son:
    - citas restantes;
    - nota final;
    - cierre.

    Se muestra solamente al extender.
  */
  const contenidoExtra =
    document.createElement("div");

  contenidoExtra.className =
    "comp-predica-extra";

while (tpl.content.firstChild) {
  contenidoExtra.appendChild(
    tpl.content.firstChild
  );
}

/*
  BOTÓN DE CERRAR:
  se agrega al final del marco original,
  después de la nota final, iglesia y dirección.
*/
const pieCierre =
  document.createElement("div");

pieCierre.className =
  "comp-predica-expandir-wrap comp-predica-expandir-wrap--cerrar";

pieCierre.appendChild(
  compCrearBotonPredicaIntro(
    subidoId,
    "cerrar"
  )
);

/*
  Lo metemos dentro del marco original para
  que quede realmente después de la dirección.
*/
const destinoCierre =
  contenidoExtra.querySelector(
    ".subidos-visor-marco"
  ) ||
  contenidoExtra.querySelector(
    ".subidos-visor-predica-full"
  ) ||
  contenidoExtra;

destinoCierre.appendChild(
  pieCierre
);

const preparado =
    document.createElement("div");

  preparado.className =
    "comp-predica-preparada";

  preparado.appendChild(resumen);
  preparado.appendChild(contenidoExtra);

  return preparado.outerHTML;
}

function compActivarBotonesSubidosRenderizados(items = []) {
  items
    .filter(it => it?.tipo === "subido")
    .forEach(it => {
      const id = String(it._subidoId || it.id || "").trim();
      if (!id) return;

      document
        .querySelectorAll(`[data-subidos-download="${CSS.escape(id)}"], [data-subidos-share="${CSS.escape(id)}"]`)
        .forEach(btn => {
          btn.disabled = false;
          btn.style.opacity = "";
          btn.style.cursor = "";
          btn.title = btn.dataset.subidosDownload ? "Descargar" : "Compartir";
        });
    });
}

function compRenderSubido(item) {
  const subidoId = String(item._subidoId || item.id || "").replace(/^sub_/, "");
  const titulo = compEscape(compItemTitulo(item));
  const url = item.url || "";
  const esPredica = compEsPredica(item);
  const esVideo = compEsVideoUrl(url, item.mimeType || "");
  const esImagen = compEsImageUrl(url, item.mimeType || "");

  if (esPredica && typeof window.subidosRenderPredicaAbiertaHTML === "function") {
    const predicaHTMLBase = window.subidosRenderPredicaAbiertaHTML(
      {
        ...item,
        id: subidoId
      },
      "all"
    );

const predicaHTML =
  compPrepararPredicaCompartidosHTML(
    predicaHTMLBase,
    subidoId,
    item
  );

    return `
      <article
        class="comp-post comp-post--subido comp-post--predica-abierta"
        data-comp-predica-id="${compEscape(subidoId)}"
      >
        <div class="comp-post-head">
          <div class="comp-avatar">
            <i class="fa-solid fa-microphone-lines"></i>
          </div>

          <div>
            <div class="comp-post-title">${titulo}</div>
            <div class="comp-post-meta">Prédica · ${compEscape(item.fechaEvento || compItemFecha(item) || "")}</div>
          </div>
        </div>

      <div
  class="comp-predica-abierta-wrap"
  onclick="compTogglePredicaCompartidos('${compJs(subidoId)}', event)"
  title="Tocar para desplegar"
  role="button"
>
  ${predicaHTML || `<div class="comp-post-empty">No pude cargar la prédica.</div>`}
</div>

<div class="comp-post-actions">
  ${compBotonEditarAgenda(item)}
          <button type="button" onclick="compartirSubido('${compJs(subidoId)}', this)" title="Compartir">
            <i class="fa-solid fa-share-nodes"></i>
          </button>

          <button type="button" onclick="descargarSubido('${compJs(subidoId)}', this)" title="Descargar">
            <i class="fa-solid fa-download"></i>
          </button>
        </div>

        ${compDeleteBtn(item)}
      </article>
    `;
  }

  if (!esPredica && typeof window.subidosRenderArchivoAbiertoHTML === "function") {
    const archivoHTML = window.subidosRenderArchivoAbiertoHTML(
      {
        ...item,
        id: subidoId
      },
      0
    );

    return `
      <article class="comp-post comp-post--subido comp-post--archivo-abierto">
        <div class="comp-post-head">
          <div class="comp-avatar">
            <i class="fa-solid fa-cloud-arrow-up"></i>
          </div>

          <div>
            <div class="comp-post-title">${titulo}</div>
            <div class="comp-post-meta">Subido · ${compEscape(item.etiqueta || "Subido")}</div>
          </div>
        </div>

<div
  class="comp-archivo-abierta-wrap"
  onclick="
    if (!event.target.closest('img, video, .subidos-archivo-img, .subidos-archivo-media, .subidos-visor-img')) return;
    abrirSubidosVisorArchivo('${compJs(subidoId)}', Number(event.target.closest('[data-subidos-archivo]')?.dataset.subidosArchivo)||0);
  "
  title="Tocar la imagen para abrir"
  role="button"
>
  ${archivoHTML || `<div class="comp-post-empty">No pude cargar el archivo.</div>`}
</div>

<div class="comp-post-actions">
  ${compBotonEditarAgenda(item)}
  <button type="button" onclick="compartirSubido('${compJs(subidoId)}', this)" title="Compartir">
    <i class="fa-solid fa-share-nodes"></i>
  </button>

  <button type="button" onclick="descargarSubido('${compJs(subidoId)}', this)" title="Descargar">
    <i class="fa-solid fa-download"></i>
  </button>
</div>

        ${compDeleteBtn(item)}
      </article>
    `;
  }

  if (typeof window.subidosRenderCardHTML === "function") {
    const card = window.subidosRenderCardHTML(
      {
        ...item,
        id: subidoId
      },
      {
        idPrefix: "compSubido_",
        mostrarEditar: compPuedeEditarAgenda(),
        mostrarBorrarOriginal: false,
        mostrarAccionesArchivo: true,
        borrarHtml: ""
      }
    );

    return `
      <article class="comp-post comp-post--subido comp-post--reutilizada">
        ${card}
        ${compDeleteBtn(item)}
      </article>
    `;
  }

  return `
    <article class="comp-post comp-post--subido">
      <div class="comp-post-head">
        <div class="comp-avatar">
          <i class="fa-solid fa-cloud-arrow-up"></i>
        </div>

        <div>
          <div class="comp-post-title">${titulo}</div>
          <div class="comp-post-meta">Subido · ${compEscape(item.etiqueta || "Subido")}</div>
        </div>
      </div>

      ${
        esImagen
          ? `
            <div class="comp-post-media" onclick="compAbrirMedia('${compJs(url)}', 'imagen')" role="button">
              <img src="${compEscape(url)}" alt="${titulo}" loading="lazy">
            </div>
          `
          : esVideo
            ? `
              <div class="comp-post-video" onclick="compAbrirMedia('${compJs(url)}', 'video')" role="button">
                <video preload="metadata" muted playsinline>
                  <source src="${compEscape(urlMedioR2(url))}">
                </video>
              </div>
            `
            : `
              <div class="comp-post-file" onclick="abrirSubidosVisorArchivo('${compJs(subidoId)}')" role="button">
                <i class="fa-solid fa-file-arrow-down"></i>
                <span>Abrir archivo</span>
              </div>
            `
      }

      <div class="comp-post-actions">
  ${compBotonEditarAgenda(item)}
        <button type="button" onclick="compartirSubido('${compJs(subidoId)}', this)" title="Compartir">
          <i class="fa-solid fa-share-nodes"></i>
        </button>

        <button type="button" onclick="descargarSubido('${compJs(subidoId)}', this)" title="Descargar">
          <i class="fa-solid fa-download"></i>
        </button>
      </div>

      ${compDeleteBtn(item)}
    </article>
  `;
}

function compRenderRH(item) {
  const titulo = compEscape(item.titulo || "Compartido");

  return `
    <article class="comp-post">
      <div class="comp-post-head">
        <div class="comp-avatar">
          <i class="fa-solid fa-shield-heart"></i>
        </div>

        <div>
          <div class="comp-post-title">${titulo}</div>
          <div class="comp-post-meta">Recurso RH compartido</div>
        </div>
      </div>

      <div class="comp-post-rh" onclick="abrirRHCompartido(${Number(item.temaIndex || 0)})" role="button">
        <i class="fa-solid fa-file-lines"></i>
        <span>Abrir recurso</span>
      </div>

      <div class="comp-post-actions">
        <button type="button" onclick="guardarRHEnMiPanel(${Number(item.temaIndex || 0)})" title="Guardar en Mi Panel">
          <i class="fa-solid fa-heart-circle-plus"></i>
        </button>

        <button type="button" onclick="descargarRHPDF(${Number(item.temaIndex || 0)})" title="Descargar PDF">
          <i class="fa-solid fa-file-pdf"></i>
        </button>

        ${compDeleteBtn(item)}
      </div>
    </article>
  `;
}

window.__COMP_ED_MINI_CARGANDO = window.__COMP_ED_MINI_CARGANDO || new Set();

async function compAsegurarEdicionMini(edicionId) {
  if (!edicionId) return;

  const cache = window.__EDICIONES_CACHE || [];
  if (cache.some(x => x?.id === edicionId)) return;

  if (window.__COMP_ED_MINI_CARGANDO.has(edicionId)) return;
  window.__COMP_ED_MINI_CARGANDO.add(edicionId);

  try {
    if (typeof window.obtenerEdicion !== "function") return;

    const ed = await window.obtenerEdicion(edicionId);
    if (!ed) return;

    const actual = window.__EDICIONES_CACHE || [];
    const sinDuplicar = actual.filter(x => x?.id !== edicionId);

    window.__EDICIONES_CACHE = [
      ...sinDuplicar,
      ed
    ];

    if (typeof window.renderCompartidos === "function") {
      window.renderCompartidos();
    }

  } catch (e) {
    console.warn("No pude cargar páginas de la edición para Compartidos:", e);

  } finally {
    window.__COMP_ED_MINI_CARGANDO.delete(edicionId);
  }
}

function compRenderEdicion(item) {
  const edicionId = String(item.edicionId || "").trim();

  const edicionReal = item._desdeRecursos ? item :
    (window.__EDICIONES_CACHE || []).find(ed => String(ed?.id || "") === edicionId) ||
    compartidosEdicionesCache.find(ed => String(ed?.id || "") === edicionId);

  if (!edicionReal && edicionId) {
    compAsegurarEdicionMini(edicionId);
  }

  const tituloTexto =
    edicionReal?.titulo ||
    item.titulo ||
    "Edición";

  const titulo = compEscape(tituloTexto);

  const portada = String(
    edicionReal?.portadaUrl ||
    item.portadaUrl ||
    ""
  ).trim();

  const paginasRaw = Array.isArray(edicionReal?.paginas)
    ? edicionReal.paginas
    : Object.values(edicionReal?.paginas || {});

  const categoriaEdicion = compCategoriaEdicion(item);
  const esSticker = categoriaEdicion === "stickers";

  const esVideo =
    categoriaEdicion === "videos" ||
    paginasRaw.some(p => {
      const tipo = String(
        p?.mediaType ||
        p?.mimeType ||
        ""
      ).toLowerCase();

      return (
        tipo.startsWith("video/") ||
        !!p?.videoUrl
      );
    });

  const st = compStats(edicionId);
  const guardada = compEstaGuardada(edicionId);
  const descargada = compEstaDescargada(edicionId);

  const categoriaLabel = compLabelCategoriaEdicion(item);

  const metaEdicion = categoriaLabel
    ? `Edición compartida · ${compEscape(categoriaLabel)}`
    : "Edición compartida";

  const miniPaginas =
    !esVideo &&
    typeof window.edMiniPaginasHTML === "function"
      ? window.edMiniPaginasHTML(
          edicionId,
          "compartidos",
          edicionReal
        )
      : "";

  if (!esVideo && !miniPaginas && edicionId) {
    compAsegurarEdicionMini(edicionId);
  }

  const contenidoMedia = esVideo
    ? (
        portada
          ? `
            <img
              data-va-imagen
              data-va-src="${compEscape(urlMiniaturaImagen(portada, edicionReal?.portadaMiniaturaUrl || item.portadaMiniaturaUrl))}"
              data-va-original="${compEscape(portada)}"
              alt="${titulo}"
              loading="lazy"
              onclick="abrirPresentacionEdicion('${compJs(edicionId)}')"
            >
          `
          : `
            <div
              class="comp-post-empty"
              role="button"
              onclick="abrirPresentacionEdicion('${compJs(edicionId)}')"
            >
              <i class="fa-solid fa-circle-play"></i>
              <br>
              Abrir video
            </div>
          `
      )
    : (
        miniPaginas
          ? miniPaginas
          : (
              portada
                ? `
                  <img
                    data-va-imagen
                    data-va-src="${compEscape(urlMiniaturaImagen(portada, edicionReal?.portadaMiniaturaUrl || item.portadaMiniaturaUrl))}"
                    data-va-original="${compEscape(portada)}"
                    alt="${titulo}"
                    loading="lazy"
                    onclick="abrirPresentacionEdicion('${compJs(edicionId)}')"
                  >
                `
                : `
                  <div class="comp-post-empty">
                    Sin portada
                  </div>
                `
            )
      );

  if (esSticker) {
    function compStickerUrlCanonica(url = "") {
      try {
        return new URL(String(url || "").trim(), location.href)
          .href
          .split("#")[0];
      } catch (_) {
        return String(url || "").trim().split("#")[0];
      }
    }

    const portadaCanonica = compStickerUrlCanonica(
      portada ||
      edicionReal?.stickerTrayUrl ||
      edicionReal?.portadaUrl ||
      item.portadaUrl ||
      ""
    );

    const stickerPaginas = paginasRaw
      .filter(p => {
        const url = String(
          p?.mediaUrl ||
          p?.imagenUrl ||
          p?.url ||
          ""
        ).trim();

        const tipo = String(
          p?.mediaType ||
          p?.mimeType ||
          ""
        ).toLowerCase();

        if (
          !url ||
          tipo.startsWith("video/") ||
          p?.videoUrl
        ) {
          return false;
        }

        const canon = compStickerUrlCanonica(url);

        if (portadaCanonica && canon === portadaCanonica) {
          return false;
        }

        const texto = [
          p?.fileName,
          p?.nombre,
          p?.name,
          p?.titulo,
          p?.originalName,
          p?.mediaUrl,
          p?.imagenUrl,
          p?.url,
          url
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        if (
          texto.includes("portada") ||
          texto.includes("cover") ||
          texto.includes("tray_icon") ||
          texto.includes("tray-icon") ||
          texto.includes("vista_previa") ||
          texto.includes("preview")
        ) {
          return false;
        }

        return true;
      })
      .sort((a, b) => Number(a?.orden || 0) - Number(b?.orden || 0));

    const stickersHTML = stickerPaginas.length
      ? stickerPaginas.map((p, i) => {
          const url = String(
            p?.mediaUrl ||
            p?.imagenUrl ||
            ""
          ).trim();

          return `
            <button
              type="button"
              class="comp-sticker-thumb"
              onclick="abrirPresentacionEdicion('${compJs(edicionId)}')"
              title="Ver sticker ${i + 1}"
            >
              <img
                src="${compEscape(url)}"
                alt="${titulo} ${i + 1}"
                loading="lazy"
              >
            </button>
          `;
        }).join("")
      : `
        <div class="comp-sticker-pack-empty">
          No encontré stickers para mostrar.
        </div>
      `;

    return `
      <article class="comp-post comp-post--stickers">
        <div class="comp-post-head">
          <div class="comp-avatar comp-avatar--stickers">
            <i class="fa-solid fa-icons"></i>
          </div>

          <div>
            <div class="comp-post-title">
              ${titulo}
            </div>

            <div class="comp-post-meta">
              ${metaEdicion}

              ${descargada ? `
                <span class="comp-sticker-mini-ok">
                  <i class="fa-solid fa-circle-check"></i>
                  agregado
                </span>
              ` : ``}

              ${guardada ? `
                <span class="comp-sticker-mini-ok">
                  <i class="fa-solid fa-heart"></i>
                  guardado
                </span>
              ` : ``}
            </div>
          </div>
        </div>

        <div
          class="comp-post-media comp-post-media--stickers"
          role="region"
          title="Deslizá para ver todos los stickers"
        >
          <div class="comp-sticker-pack-strip">
            ${stickersHTML}
          </div>
        </div>

        <div class="comp-post-actions comp-post-actions--stickers">
          <button
            type="button"
            class="comp-sticker-whatsapp-btn"
onclick="window.edAgregarStickersWhatsApp ? window.edAgregarStickersWhatsApp('${compJs(edicionId)}', this) : alert('Para agregar este pack a WhatsApp, abrilo desde la app Android instalada.')"
            title="Agregar stickers a WhatsApp"
          >
            <i class="fa-brands fa-whatsapp"></i>
            <span>Agregar stickers a WhatsApp</span>
          </button>

          ${compDeleteBtn(item)}
        </div>
      </article>
    `;
  }

  return `
    <article class="comp-post">
      <div class="comp-post-head">
        <div class="comp-avatar">
          <i class="fa-solid fa-icons"></i>
        </div>

        <div>
          <div class="comp-post-title">
            ${titulo}
          </div>

          <div class="comp-post-meta">
            ${metaEdicion}
          </div>
        </div>
      </div>

      <div
        class="comp-post-media comp-post-media--edicion-scroll"
        role="region"
        title="${
          esVideo
            ? "Tocá para abrir el video"
            : "Deslizá para ver las imágenes"
        }"
      >
        ${contenidoMedia}
      </div>

      ${window.edBotonesHorarioFlyer?.(edicionReal, edicionId) || ""}
      <div class="comp-post-actions">

        ${compActionButton({
          title: guardada
            ? "Guardado en Mi Panel"
            : "Guardar en Mi Panel",

          onclick:
            `guardarEdicionEnMiPanel('${compJs(edicionId)}')`,

          icon: guardada
            ? "fa-solid fa-heart-circle-check"
            : "fa-solid fa-heart-circle-plus",

          count: st.guardados,
          saved: guardada
        })}

        ${
          !esVideo
            ? compActionButton({
                title: descargada
                  ? "PDF descargado"
                  : "Descargar PDF",

                onclick:
                  `descargarEdicionPDF('${compJs(edicionId)}')`,

                icon: descargada
                  ? "fa-solid fa-file-circle-check"
                  : "fa-solid fa-file-pdf",

                count: st.descargas,
                saved: descargada
              })
            : ""
        }

        ${
          !esVideo
            ? compActionButton({
                title: "Descargar PNG",

                onclick:
                  `descargarEdicionPNGs('${compJs(edicionId)}', this, 'compartidos')`,

                icon: "fa-solid fa-download",
                count: st.descargas,
                saved: descargada
              })
            : ""
        }

        ${compActionButton({
          title: esVideo
            ? "Compartir publicación"
            : "Compartir imagen o publicación",

          onclick: esVideo
            ? `compartirEdicion('${compJs(edicionId)}', 'redes')`
            : `edAbrirOpcionesCompartirEdicion('${compJs(edicionId)}', 'compartidos', this)`,

          icon: "fa-solid fa-share-nodes",
          count: st.compartidos
        })}

        ${compDeleteBtn(item)}
      </div>
    </article>
  `;
}

function compEdicionRecursoComoItem(ed = {}) {
  if (compEsRecursoInterno(ed)) return null;
  const id = String(ed?.id || "").trim();
  if (!id) return null;

  const categoria = compNormalizarCategoriaEdicion(
    ed.rama ||
    ed.categoria ||
    ed.tipoEdicion ||
    "flyers"
  ) || "flyers";

  return {
    ...ed,

    // ✅ Lo tratamos como publicación de Compartidos,
    // pero sale directamente desde Recursos > Ediciones.
    id: `ed_recurso_${id}`,
    _compId: `ed_recurso_${id}`,
    _desdeRecursos: true,

    tipo: "edicion",
    edicionId: id,

    titulo: ed.titulo || "Edición",
    portadaUrl: ed.portadaUrl || "",
    rama: categoria,
    categoria,
    tipoEdicion: categoria,

    publicadoEn: Number(ed.actualizado || ed.ts || 0),
    ts: Number(ed.ts || ed.actualizado || 0)
  };
}

function compUnificarItems() {
  // ✅ Ediciones SIEMPRE salen de Recursos > Ediciones.
  // Así los filtros de Compartidos usan la misma fuente que Recursos.
  const edicionesDesdeRecursos = (compartidosEdicionesCache || [])
    .filter(item => !compEsRecursoInterno(item) && puedeVerPublicacion(item))
    .map(compEdicionRecursoComoItem)
    .filter(Boolean);

  // ✅ Sacamos las ediciones viejas de compartidosCache para que no dupliquen
  // ni arrastren categorías antiguas.
  const compartidosSinEdiciones = (compartidosCache || [])
    .filter(item => item?.tipo !== "edicion");

  const todos = [
    ...edicionesDesdeRecursos,
    ...compartidosSinEdiciones,
    ...(compartidosDevocionalesCache || []).map(x => ({ ...x, _auto: "devocional" })),
    ...(compartidosSubidosCache || []).filter(item => puedeVerPublicacion(item)).map(x => ({ ...x, _auto: "subido" }))
  ];

  const vistos = new Set();

  return todos
    .filter(item => !compEsRecursoInterno(item))
    .filter(item =>
      ["edicion", "rh", "imagen", "nota", "devocional", "subido"].includes(item?.tipo || "")
    )
    .filter(item => {
      // ✅ Las ediciones de Recursos no quedan atrapadas por ocultos viejos.
      if (item?.tipo === "edicion") return true;

      return !compartidosOcultosCache?.[compKeyItem(item)];
    })
    .filter(item => {
      // ✅ Para ediciones, el duplicado se controla por edicionId.
      const key = item?.tipo === "edicion"
        ? `edicion|${item.edicionId || item.id || ""}`
        : [
            item.tipo,
            item.edicionId,
            item._subidoId,
            item.uidOwner,
            item.tsKey,
            item._compId,
            item.url
          ].join("|");

      if (vistos.has(key)) return false;
      vistos.add(key);
      return true;
    })
    .sort((a, b) => compTs(b) - compTs(a));
}

window.renderCompartidos = function renderCompartidos() {
  const lista = comp$("compLista");
  if (!lista) return;
  lista.classList.toggle("comp-ediciones-expandida", compFiltroActual === "ediciones" && compEdicionesExpandidas);

    const predicaRefDirecta = compRefPredicaDirecta();

  if (predicaRefDirecta) {
    compRenderPredicaDirecta(predicaRefDirecta);
    return;
  }

  // Los filtros se pueden usar mientras cargan las publicaciones.
  renderCompartidosTop();
  if (compEstaCargandoFeed()) {
    if (!lista.querySelector(".comp-loading-feed")) lista.innerHTML = compLoaderHTML();
    return;
  }
  const filtrosAgenda=document.getElementById('compAgendaFiltros');
  if(filtrosAgenda)filtrosAgenda.outerHTML=compRenderSubFiltrosAgendaHTML();
  const calendarioAgenda=document.getElementById('compCalendarioAgenda');
  if(calendarioAgenda&&!calendarioAgenda.hidden)compPintarCalendarioAgenda();

  const itemsTodos = compFiltrarItems(compUnificarItems());
  if(compFiltroActual==='agenda'&&compSubFiltroAgendaActual==='archivos'){
    lista.innerHTML=compRenderGaleriaAgenda(itemsTodos);compOptimizarImagenesFeed();return;
  }

  // ✅ iPhone/Safari: pintar por tandas.
  // PC/Android siguen viendo todo como antes.
  const porTandas = compEsIOS() && !lista.classList.contains("comp-ediciones-expandida");
  const items = porTandas
    ? itemsTodos.slice(0, compItemsVisibles)
    : itemsTodos;

  if (items.length) {
    lista.innerHTML = `
      ${items.map(item => {
        let html = "";

        if (item.tipo === "rh") html = compRenderRH(item);
        if (item.tipo === "edicion") html = compRenderEdicion(item);
        if (item.tipo === "imagen") html = compRenderImagen(item);
        if (item.tipo === "nota") html = compRenderNota(item);
        if (item.tipo === "devocional") html = compRenderDevocional(item);
        if (item.tipo === "subido") html = compRenderSubido(item);

        if (typeof compAgregarOracionesAPublicacionHTML === "function") {
          return compAgregarOracionesAPublicacionHTML(html, item);
        }

        return html;
      }).join("")}

      ${
        porTandas && itemsTodos.length > items.length
          ? `
            <div class="comp-ver-mas-wrap">
              <button
                type="button"
                class="btn-primary"
                onclick="compVerMasPublicaciones()"
              >
                Ver más publicaciones
              </button>
            </div>
          `
          : ``
      }
    `;

    compActivarBotonesSubidosRenderizados(items);

    if (typeof compObservarNotasParaCompartir === "function") {
      compObservarNotasParaCompartir();
    }

    compOptimizarImagenesFeed();

    if (typeof window.edActivarMiniGalerias === "function") {
      window.edActivarMiniGalerias(lista);
    }

    return;
  }

  const fallo=compFiltroActual==="devocionales"?compErroresFeed.has("devocionalesIglesia"):compErroresFeed.size>0;
  lista.innerHTML = `<div id="compVacio">${fallo?'No se pudieron cargar las publicaciones. Revisá la conexión y volvé a abrir la aplicación.':'Todavía no hay publicaciones compartidas.'}</div>`;
};

// ✅ Compartidos ya NO se inicia solo en cualquier pantalla.
// Se inicia cuando realmente estamos en Compartidos.
window.cargarCompartidos = function cargarCompartidos() {
  return window.mostrarCompartidos();
};

window.iniciarCompartidos = function iniciarCompartidos() {
  return window.mostrarCompartidos();
};

window.addEventListener("hashchange", () => {
  if (compEsPredicaLinkDirecto()) window.mostrarCompartidos();
});

function compIniciarCompartidosSiVisible() {
  if (
    document.body.classList.contains("en-compartidos") ||
    compEsPredicaLinkDirecto()
  ) {
    window.mostrarCompartidos();
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", compIniciarCompartidosSiVisible, { once: true });
} else {
  compIniciarCompartidosSiVisible();
}
