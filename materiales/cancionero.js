// Cancionero y proyector compartido. La lógica y los estilos quedan en este
// módulo; los originales se conservan en R2 y se usan los permisos de Ediciones.
const RAIZ = new URL('./', import.meta.url);
const WORKER = 'https://subir-imagen-r2.vidaabundante-tristansuarez.workers.dev';
const $ = (id, root = document) => root.getElementById ? root.getElementById(id) : root.querySelector('#' + id);
const h = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icono = nombre => `<i class="fa-solid fa-${nombre}" aria-hidden="true"></i>`;
const limitar = (n, a, b) => Math.max(a, Math.min(b, Number(n) || a));
const admin = () => !!window.__UID && !!window.__ES_ADMIN;
const puedeLeer = () => !!(window.__ES_ADMIN || window.__ES_COLABORADOR);
const normalizar = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const nombreArchivo = t => String(t || 'Canción').replace(/[\x00-\x1f\\/:*?"<>|]/g, '').trim().slice(0, 120) || 'Canción';
const textoLimpio = t => String(t || '').replace(/\r\n?/g, '\n').replace(/\u0000/g, '').trim();
const urlSegura = value => { try {const u = new URL(value, RAIZ); return /^(https?:|blob:)$/.test(u.protocol) ? u.href : '';} catch {return '';}};
const archivosDe = cancion => Array.isArray(cancion?.archivos) ? cancion.archivos.filter(a => a && urlSegura(a.url)) : [];
let canciones = [], videos = [], dejarEscucha = null, escuchaUid = '', listaHost = null;
let seleccion = new Set(), consulta = '', archivadas = false, editor = null, importacion = null;
let zoomLetra = 24, subiendo = false;
let datosBiblia = null, proyeccion = null, ventanaSalida = null, canal = null;
let enviando = false, secuenciaSalida = 0;
const controlesRecibidos = new Set();
let ordenReunion = [];
let remoto = null, remotoAplicando = false, remotoEnvio = null;
const clienteRemoto = crypto.randomUUID();
const controlSolicitado = new URLSearchParams(location.search).get('controlProyector') || '';
const colaborador = () => !!window.__UID && !!window.__ES_COLABORADOR;
const tareas = new Map();
const fondosBase = [
  {id:'lago', titulo:'Lago entre montañas', url:new URL('fondos-proyeccion/lago.mp4', RAIZ).href, poster:new URL('fondos-proyeccion/lago.jpg', RAIZ).href},
  {id:'valle', titulo:'Sendero en flor', url:new URL('fondos-proyeccion/valle.mp4', RAIZ).href, poster:new URL('fondos-proyeccion/valle.jpg', RAIZ).href},
  {id:'atardecer', titulo:'Atardecer sereno', url:new URL('fondos-proyeccion/atardecer.mp4', RAIZ).href, poster:new URL('fondos-proyeccion/atardecer.jpg', RAIZ).href}
];

export function encabezadoCancion(linea) {
  const entreCorchetes=/^\s*\[([^\]]+)\]\s*$/.exec(linea);
  if(entreCorchetes)return entreCorchetes[1].trim();
  const t=String(linea || '').trim().replace(/\s*:\s*$/,'');
  return /^(?:introducci[oó]n|intro|estrofa(?:\s+\d+)?|verso(?:\s+\d+)?|coro|estribillo|pre[ -]?coro|puente|adoraci[oó]n(?:\s+espont[aá]nea)?|cierre)(?:\s*[·:–—-]\s*(?:repetici[oó]n|continuaci[oó]n))?$/i.test(t)?t:'';
}
export function estrofasCancion(letra = '', clasificar = true) {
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

// Se corta por renglones completos. Un aumento de letra crea más pantallas,
// nunca oculta las últimas líneas de una estrofa o de un versículo largo.
export function lineasProyeccion(texto, ancho, medir) {
  const resultado = [];
  for (const original of String(texto || '').split('\n')) {
    if (!original.trim()) {resultado.push(''); continue;}
    let linea = '';
    for (const palabra of original.trim().split(/\s+/)) {
      const intento = linea ? linea + ' ' + palabra : palabra;
      if (medir(intento) <= ancho) {linea = intento; continue;}
      if (linea) {resultado.push(linea); linea = '';}
      if (medir(palabra) <= ancho) {linea = palabra; continue;}
      for (const letra of palabra) {
        if (linea && medir(linea + letra) > ancho) {resultado.push(linea); linea = '';}
        linea += letra;
      }
    }
    if (linea) resultado.push(linea);
  }
  return resultado;
}

export function paginarPantallas(bloques, tamano = 58, medir) {
  const pantallas = [], cantidad = Math.max(1, Math.floor(650 / (tamano * 1.2)));
  bloques.forEach((bloque, origen) => {
    const ancho = bloque.columnas.length > 1 ? 650 : 1390;
    const columnas = bloque.columnas.map(c => ({...c, lineas:lineasProyeccion(c.texto, ancho, medir)}));
    const paginas = Math.max(1, ...columnas.map(c => Math.ceil(c.lineas.length / cantidad)));
    for (let pagina = 0; pagina < paginas; pagina++) pantallas.push({origen, fragmento:pagina, paginas,
      rotulo:bloque.rotulo, columnas:columnas.map(c => ({etiqueta:c.etiqueta, texto:c.lineas.slice(pagina*cantidad, (pagina+1)*cantidad).join('\n')}))});
  });
  return pantallas;
}

function estilos() {
  if ($('can-estilos')) return;
  const style = document.createElement('style'); style.id = 'can-estilos';
  style.textContent = `
  #cancioneroApp,.can-dialog{--can-azul:#e6f3ff;--can-tinta:#19324e;--can-linea:#bed4e8;--can-fuerte:#1b5891;color:var(--can-tinta);font:16px/1.45 Arial,sans-serif;box-sizing:border-box;}
  #cancioneroApp *, .can-dialog *{box-sizing:border-box;}
  #cancioneroApp [hidden], .can-dialog [hidden]{display:none!important;}
  #cancioneroApp{max-width:1080px;margin:0 auto;padding:14px 8px 30px;}
  #cancioneroApp button,.can-dialog button{font:600 14px/1.3 Arial,sans-serif;cursor:pointer;}
  .can-btn{border:1px solid var(--can-linea);background:#f2f9ff;color:var(--can-tinta);border-radius:999px;padding:10px 15px;display:inline-flex;gap:8px;align-items:center;justify-content:center;min-height:40px;white-space:nowrap;transition:background .15s,box-shadow .15s;}
  .can-btn:hover{background:#d9edff;box-shadow:0 2px 8px #17375212;}.can-btn:focus-visible,.can-dialog input:focus-visible,.can-dialog textarea:focus-visible{outline:3px solid #599fd8;outline-offset:2px;}
  .can-btn.can-principal{background:#a9d4ff;border-color:#96c4f2;color:#102f50;}.can-btn.can-icono{width:40px;padding:8px;flex:0 0 40px;}.can-btn[aria-pressed=true]{background:#c4e4ff;border-color:#649ed0;}.can-btn:disabled{opacity:.5;cursor:default;}
  .can-cabecera,.can-fila,.can-acciones{display:flex;align-items:center;gap:10px;flex-wrap:wrap;}.can-cabecera{justify-content:space-between;margin-bottom:14px;}.can-cabecera h2{font-size:24px;margin:0;display:flex;gap:12px;align-items:center;}.can-cabecera p{margin:3px 0 0;font-size:14px;color:#536b80;}
  .can-herramientas{position:sticky;top:var(--header-height,0px);z-index:3;padding:12px;border:1px solid #c6dbea;border-radius:18px;background:rgba(241,249,255,.96);backdrop-filter:blur(12px);display:flex;flex-wrap:wrap;gap:10px;align-items:center;box-shadow:0 4px 16px #1742690b;}
  .can-buscar{flex:1 1 220px;min-width:150px;display:flex;align-items:center;gap:9px;background:white;border:1px solid var(--can-linea);border-radius:999px;padding:9px 14px;}.can-buscar input{width:100%;min-width:0;border:0!important;background:transparent!important;color:inherit;font:16px Arial,sans-serif;outline:0;}
  .can-tamano{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--can-linea);border-radius:999px;background:white;padding:3px;}.can-tamano button{width:34px;min-height:34px;border:0;background:transparent;color:inherit;border-radius:50%;font-size:19px;}.can-tamano output{min-width:32px;text-align:center;font-size:14px;}.can-tamano input{width:48px!important;border:0!important;background:transparent!important;font:600 15px Arial!important;text-align:center;color:inherit;}
  .can-tamano input{padding:3px!important;appearance:textfield;-moz-appearance:textfield;}.can-tamano input::-webkit-inner-spin-button,.can-tamano input::-webkit-outer-spin-button{appearance:none;margin:0;}
  .can-seleccion{display:flex;align-items:center;gap:8px;font-size:14px;}.can-seleccion input{width:17px;height:17px;accent-color:#2474af;}.can-lista{display:grid;grid-template-columns:minmax(0,1fr);gap:18px;margin-top:18px;}
  .can-card{min-width:0;border:1px solid #c5dae9;border-radius:22px;padding:20px 24px;background:rgba(248,252,255,.92);box-shadow:0 5px 18px #173f6210;}.can-card-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;flex-wrap:wrap;}.can-card-titulo{display:flex;align-items:center;gap:10px;}.can-card-titulo h3{margin:0;font-size:21px;}.can-letra{font-size:var(--can-letra,24px);line-height:1.5;overflow-wrap:anywhere;}.can-estrofa{white-space:pre-wrap;margin:20px 0;}.can-rotulo{font:600 12px/1.4 Arial,sans-serif;color:#5a758b;text-transform:uppercase;letter-spacing:.08em;display:block;margin-bottom:6px;}.can-archivos{display:flex;flex-wrap:wrap;gap:7px;margin-top:14px;}.can-archivo{border:1px solid #c8deee;border-radius:10px;background:#edf7ff;color:#285b82;padding:6px 10px;font-size:13px;display:inline-flex;gap:7px;align-items:center;text-decoration:none;}.can-original{overflow:auto;max-height:75vh;margin-top:18px;border-radius:12px;background:#dbe7ee;}.can-original img,.can-original canvas{display:block;margin:8px auto;max-width:none;height:auto;}.can-original iframe{width:100%;min-height:65vh;border:0;}.can-vacio{text-align:center;background:#f5faffc9;border:1px dashed #b9d4e7;border-radius:20px;padding:38px 18px;}.can-vacio p{color:#5a7086;margin:6px 0 0;}
  .can-estado{min-height:22px;color:#44667f;font-size:14px;margin:8px 2px;}.can-estado[data-error=true]{color:#a02d43;}.can-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#163754;color:white;border-radius:14px;padding:12px 20px;z-index:140000;font:15px Arial,sans-serif;max-width:90vw;text-align:center;}
  .can-dialog{width:min(820px,calc(100vw - 24px));max-height:calc(100dvh - 24px);padding:0;border:1px solid #bdd6e7;border-radius:24px;background:#f5fbff;box-shadow:0 20px 80px #0004;overflow:hidden;}.can-dialog::backdrop{background:#12293e9e;backdrop-filter:blur(3px);}.can-dialog[open]{display:flex;flex-direction:column;}.can-modal-head{flex:none;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 20px;border-bottom:1px solid #d6e5f0;background:#f0f8ff;}.can-modal-head h2{margin:0;font-size:21px;}.can-modal-body{overflow:auto;padding:20px;min-height:0;}.can-modal-foot{padding:12px 20px;border-top:1px solid #d2e2ed;display:flex;gap:9px;justify-content:flex-end;align-items:center;flex-wrap:wrap;flex:none;background:#f0f8ff;}.can-dialog label.can-campo{display:flex;flex-direction:column;gap:7px;font-weight:600;margin-bottom:16px;font-size:14px;}.can-dialog input[type=text],.can-dialog input[type=number],.can-dialog select,.can-dialog textarea{font:16px/1.45 Arial,sans-serif;padding:10px 12px;border:1px solid #bcd3e5;border-radius:12px;background:#fff;color:#173754;max-width:100%;}.can-dialog textarea{resize:vertical;width:100%;min-height:260px;}.can-ayuda{font-size:14px;color:#5b7489;margin:8px 0 16px;}.can-adjuntos{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0;}.can-adjunto{padding:9px 12px;border:1px solid #ccdfec;background:white;border-radius:12px;font-size:13px;max-width:100%;overflow-wrap:anywhere;}.can-nota{padding:12px 15px;background:#e3f2ff;border-radius:12px;font-size:14px;}.can-importar-item{padding:15px 0;border-bottom:1px solid #d4e4ef;}.can-importar-item input{width:100%;}.can-progreso{width:100%;height:7px;accent-color:#449ad3;}
  .can-proyector{width:min(1180px,calc(100vw - 20px));}.can-proy-body{display:grid;grid-template-columns:minmax(0,1fr) 245px;gap:16px;}.can-preview-col{min-width:0;}.can-escena{position:relative;width:100%;aspect-ratio:16/9;background:#07131f;overflow:hidden;border-radius:16px;color:white;isolation:isolate;}.can-escena video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-3;}.can-velo{position:absolute;inset:0;background:#000;z-index:-2;pointer-events:none;}.can-contenido{position:absolute;inset:0;display:flex;flex-direction:column;align-items:stretch;justify-content:center;padding:5% 5.5%;color:#fff;font-family:Arial,sans-serif;text-align:center;}.can-columnas{display:grid;grid-template-columns:repeat(var(--can-cols,1),minmax(0,1fr));gap:4%;align-items:center;flex:1;min-height:0;}.can-columna{min-width:0;}.can-columna h3{font-size:.32em;margin:0 0 .8em;letter-spacing:.1em;font-weight:700;}.can-columna p{white-space:pre-wrap;line-height:1.2;margin:0;font-weight:700;text-shadow:0 2px 4px #000c;overflow-wrap:normal;}.can-pie-proyeccion{margin-top:2%;font-size:.34em;font-weight:600;color:#f3f7ff;text-shadow:0 2px 5px #000;}.can-escena[data-negro=true] video,.can-escena[data-negro=true] .can-contenido{visibility:hidden;}.can-escena[data-negro=true]{background:#000;}.can-escena[data-negro=true] .can-velo{opacity:1!important;}.can-previo-titulo{display:flex;justify-content:space-between;gap:12px;margin:12px 0;font-size:14px;color:#536d82;}.can-navegacion{display:flex;align-items:center;justify-content:center;gap:12px;margin:12px 0;}.can-pantallas{display:flex;flex-direction:column;gap:7px;max-height:400px;overflow:auto;}.can-pantallas button{text-align:left;white-space:pre-line;border-radius:12px;border:1px solid #cbdfea;background:#fff;padding:10px 12px;color:#2b526f;line-height:1.4;}.can-pantallas button[aria-current=true]{border-color:#67a2d5;background:#dcefff;color:#153d64;}.can-pantallas small{display:block;opacity:.72;margin-top:4px;font-weight:400;}.can-config{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:14px;}.can-config label{display:flex;flex-direction:column;gap:4px;font-size:13px;font-weight:600;}.can-config input[type=number]{width:76px;}.can-fondos{display:flex;gap:8px;overflow:auto;padding:9px 0;}.can-fondo{border:2px solid transparent!important;border-radius:12px;background:#e3eff7;padding:3px!important;flex:0 0 112px;color:#21435b;}.can-fondo img{width:104px;height:58px;object-fit:cover;border-radius:8px;}.can-fondo span{font-size:11px;display:block;padding:4px 2px;}.can-fondo[aria-pressed=true]{border-color:#408abe!important;}.can-fondo .can-sin-video{height:58px;background:#081b2c;border-radius:8px;display:grid;place-items:center;color:#fff;}.can-biblia-filtros{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px;align-items:flex-end;}.can-biblia-filtros label{font-size:13px;display:flex;flex-direction:column;gap:4px;}.can-biblia-filtros input{width:75px;}.can-biblia-filtros select{max-width:200px;}.can-leer-aviso{padding:18px;background:#f5faff;border:1px dashed #b8d3e7;border-radius:12px;}
  body.can-salida{margin:0!important;background:#000!important;display:grid;place-items:center;min-height:100vh;overflow:hidden;}.can-salida .can-escena{border-radius:0;width:min(100vw,177.7778vh);height:min(56.25vw,100vh);aspect-ratio:auto;}.can-salida-tools{position:fixed;bottom:18px;right:18px;display:flex;gap:8px;z-index:10;opacity:0;transition:opacity .2s;}.can-salida-tools:focus-within,.can-salida-tools:hover,body.can-mostrar-tools .can-salida-tools{opacity:1;}.can-salida-tools button{font:600 14px Arial,sans-serif;border:1px solid #ffffff42;border-radius:999px;background:#142d48d9;color:white;padding:10px 15px;cursor:pointer;}.can-bienvenida{position:fixed;color:#fff;text-align:center;font:18px Arial;z-index:2;padding:24px;}.can-bienvenida:empty{display:none;}
  .can-mini-tools{display:none;} .can-escena:fullscreen .can-mini-tools{display:flex;position:absolute;bottom:16px;right:16px;gap:6px;opacity:.15;} .can-mini-tools:hover,.can-mini-tools:focus-within{opacity:1!important;} .can-mini-tools button{background:#112b48cc;color:#fff;border:1px solid #ffffff55;border-radius:999px;padding:8px 13px;font:600 14px Arial;cursor:pointer;}
  @media(max-width:720px){#cancioneroApp{padding:10px 0;}.can-card{padding:17px 15px;}.can-herramientas{border-radius:14px;padding:10px;top:0;}.can-dialog{width:calc(100vw - 12px);max-height:calc(100dvh - 12px);border-radius:18px;}.can-modal-head,.can-modal-body,.can-modal-foot{padding:14px;}.can-proy-body{grid-template-columns:minmax(0,1fr);}.can-pantallas{max-height:170px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));}.can-biblia-filtros select{max-width:160px;}.can-proyector .can-modal-foot{justify-content:center;}.can-card-head .can-acciones{gap:6px;}.can-cabecera h2{font-size:22px;}.can-buscar{flex-basis:100%;}.can-config{gap:8px;}.can-config .can-btn{padding:9px 11px;}}
  `;
  document.head.appendChild(style);
}

function aviso(texto, error = false, host = $('canEstado')) {
  if (host) {host.textContent = texto; host.dataset.error = String(error);}
}
function toast(texto) {
  document.querySelector('.can-toast')?.remove();
  const nodo = document.createElement('div');nodo.className='can-toast';nodo.role='status';nodo.textContent=texto;document.body.appendChild(nodo);
  setTimeout(() => nodo.remove(), 4200);
}
function dialogo(id, titulo, cuerpo, pie = '') {
  estilos(); $(id)?.remove();
  const d = document.createElement('dialog');d.id=id;d.className='can-dialog';d.setAttribute('aria-labelledby',id+'Titulo');
  d.innerHTML=`<header class="can-modal-head"><h2 id="${id}Titulo">${h(titulo)}</h2><button class="can-btn can-icono" type="button" data-cerrar aria-label="Cerrar">${icono('xmark')}</button></header><div class="can-modal-body">${cuerpo}</div><footer class="can-modal-foot">${pie}</footer>`;
  document.body.appendChild(d); d.querySelector('[data-cerrar]').onclick=()=>d.close();return d;
}
function cerrarConCuidado(d, hayCambios, limpiar) {
  const cerrar = event => {if (hayCambios() && !confirm('Tenés cambios sin guardar. ¿Querés cerrar y descartarlos?')) event.preventDefault();};
  d.addEventListener('cancel',cerrar);
  d.querySelector('[data-cerrar]').onclick=()=>{const e=new Event('cancel',{cancelable:true});d.dispatchEvent(e);if(!e.defaultPrevented)d.close();};
  d.addEventListener('close',limpiar,{once:true});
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
export function textoDesdePDF(items) {
  const lineas=[];let fila=[], y=null, alto=12;
  const terminar=()=>{if(fila.length){lineas.push({y,texto:fila.sort((a,b)=>a.x-b.x).map(c=>c.str).join(' '),alto});fila=[];}};
  for(const item of items.filter(i=>typeof i.str==='string')){
    const iy=item.transform?.[5] || 0;
    if(y!==null && Math.abs(iy-y)>Math.max(2,alto*.35))terminar();
    y=iy;alto=Math.abs(item.height || item.transform?.[3] || 12);fila.push({x:item.transform?.[4] || 0,str:item.str});
    if(item.hasEOL)terminar();
  }
  terminar();let previo=null;
  return lineas.map(l=>{const blanco=previo && Math.abs(previo.y-l.y)>Math.max(previo.alto,l.alto)*1.65;previo=l;return (blanco?'\n':'')+l.texto;}).join('\n').trim();
}
async function leerLetra(archivos, progreso=()=>{}, columnas = 0) {
  const tipos=archivos.map(a=>({...a,tipo:a.tipo || tipoArchivo(a.file || a)}));
  const elegidos=tipos.some(a=>a.tipo==='txt')?tipos.filter(a=>a.tipo==='txt'):
    tipos.some(a=>a.tipo==='pdf')?tipos.filter(a=>a.tipo==='pdf').slice(0,1):tipos.filter(a=>a.tipo==='imagen');
  const partes=[];
  for(let i=0;i<elegidos.length;i++){
    const archivo=elegidos[i],blob=await blobArchivo(archivo);
    progreso(`Leyendo ${archivo.nombre || 'archivo'} (${i+1}/${elegidos.length})…`);
    if(archivo.tipo==='txt'){partes.push(await blob.text());continue;}
    if(archivo.tipo==='imagen'){
      const c=await canvasImagen(blob);
      try{const layout=distribucionLetra(c.getContext('2d').getImageData(0,0,c.width,c.height),columnas);partes.push(await reconocerColumnas(c,layout,progreso));}
      finally{c.width=c.height=1;}continue;
    }
    await bibliotecasArchivos();
    const pdf=await window.pdfjsLib.getDocument({data:new Uint8Array(await blob.arrayBuffer()),isEvalSupported:false}).promise;
    try {
      for(let n=1;n<=pdf.numPages;n++){
        progreso(`Leyendo PDF · página ${n}/${pdf.numPages}…`);
        const pagina=await pdf.getPage(n),contenido=await pagina.getTextContent(),base=pagina.getViewport({scale:1});
        const tieneTexto=contenido.items.map(i=>i.str || '').join('').trim().length>=20;
        const vp=pagina.getViewport({scale:Math.min(tieneTexto?1.5:2.5,(tieneTexto?1000:2200)/Math.max(base.width,base.height))});
        const c=document.createElement('canvas');c.width=Math.ceil(vp.width);c.height=Math.ceil(vp.height);
        try{
          await pagina.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;
          const layout=distribucionLetra(c.getContext('2d').getImageData(0,0,c.width,c.height),columnas);
          if(!tieneTexto)partes.push(await reconocerColumnas(c,layout,progreso));
          else{
            const items=contenido.items.filter(i=>i.str).map(item=>{const p=vp.convertToViewportPoint(item.transform[4],item.transform[5]);return {...item,height:item.height*vp.scale,transform:[1,0,0,item.height*vp.scale,p[0],-p[1]],cx:p[0]+item.width*vp.scale/2,cy:p[1]-item.height*vp.scale/2};});
            partes.push(layout.regiones.map(r=>textoDesdePDF(items.filter(i=>i.cx>=r.x&&i.cx<r.x+r.w&&i.cy>=r.y&&i.cy<r.y+r.h).sort((a,b)=>Math.abs(a.transform[5]-b.transform[5])<Math.max(2,a.height*.3)?a.transform[4]-b.transform[4]:b.transform[5]-a.transform[5]))).filter(Boolean).join('\n\n'));
          }
        }finally{c.width=c.height=1;pagina.cleanup();}
      }
    } finally {await pdf.destroy();}
  }
  return textoLimpio(partes.filter(Boolean).join('\n\n'));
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

async function escuchar() {
  const uid=window.__UID || '';
  if(dejarEscucha && escuchaUid===uid)return;
  dejarEscucha?.();dejarEscucha=null;escuchaUid=uid;
  if(!window.__FB?.db || !window.__FB?.auth)throw new Error('Esperá a que se cargue la sesión y volvé a entrar.');
  const {escucharPublicaciones}=await import('../visibilidad-publicaciones.js');
  dejarEscucha=escucharPublicaciones(window.__FB.db,'ediciones',(datos,listo)=>{
    if(listo===false)return;
    const items=Object.entries(datos || {}).map(([id,d])=>({...d,id}));
    canciones=items.filter(d=>d.tipo==='cancionero').sort((a,b)=>String(a.titulo).localeCompare(String(b.titulo),'es',{numeric:true,sensitivity:'base'}));
    videos=items.filter(d=>d.tipo==='cancionero-fondo' && !d.archivada);
    seleccion=new Set([...seleccion].filter(id=>canciones.some(c=>c.id===id && !!c.archivada===archivadas)));
    aviso('');pintarLista();
  },error=>{
    aviso('No pude cargar el cancionero. Revisá la conexión. '+(error?.message || ''),true);
    if($('canEstado')){
      const b=document.createElement('button');b.className='can-btn';b.textContent='Reintentar';
      b.onclick=async()=>{dejarEscucha?.();dejarEscucha=null;await mostrarCancionero();};$('canEstado').append(' ',b);
    }
  });
}

export async function mostrarCancionero() {
  if(!puedeLeer())return;
  estilos();listaHost=$('cancioneroApp');if(!listaHost)return;
  const rol=String(admin())+'-'+String(colaborador());if(listaHost.dataset.rol!==rol){delete listaHost.dataset.iniciado;listaHost.dataset.rol=rol;}
  try{zoomLetra=limitar(localStorage.getItem('va_can_letra') || 24,12,64);}catch{}
  if(!listaHost.dataset.iniciado){
    listaHost.dataset.iniciado='1';
    listaHost.innerHTML=`<header class="can-cabecera"><div><h2>${icono('music')} Cancionero</h2><p>Letras, archivos y proyección</p></div><div class="can-acciones">${colaborador()?'<button class="can-btn" id="canControlarPC">'+icono('mobile-screen-button')+' Controlar PC</button>':''}<button class="can-btn" id="canAbrirBiblia">${icono('book-bible')} Proyectar Biblia</button>${admin()?`<button class="can-btn" id="canImportar">${icono('folder-plus')} Importar varias</button><button class="can-btn can-principal" id="canNueva">${icono('plus')} Nueva canción</button>`:''}</div></header>
    <div class="can-herramientas"><label class="can-buscar">${icono('magnifying-glass')}<input id="canBuscar" type="search" placeholder="Buscar título o letra…" aria-label="Buscar canciones"></label><div class="can-tamano" aria-label="Tamaño de la letra"><button id="canLetraMenos" aria-label="Achicar letra">−</button><output id="canLetraValor">${zoomLetra}</output><button id="canLetraMas" aria-label="Agrandar letra">+</button></div><label class="can-seleccion"><input id="canTodas" type="checkbox"> <span id="canSeleccionTexto">Seleccionar todas</span></label><button class="can-btn" id="canPDF">${icono('file-pdf')} PDF</button><button class="can-btn" id="canTXT">${icono('file-lines')} TXT</button><button class="can-btn" id="canProyectarElegidas">${icono('list-check')} Proyectar selección</button><button class="can-btn can-icono" id="canArchivo" aria-label="Ver archivadas" title="Ver archivadas">${icono('box-archive')}</button></div><div class="can-estado" id="canEstado" role="status" aria-live="polite"></div><div id="canCoincidencias" class="can-ayuda" aria-live="polite"></div><div class="can-lista" id="canLista"></div>`;
    $('canBuscar').oninput=e=>{consulta=normalizar(e.target.value);pintarLista();};
    $('canLetraMenos').onclick=()=>cambiarLetra(-2);$('canLetraMas').onclick=()=>cambiarLetra(2);
    $('canTodas').onchange=e=>{for(const c of cancionesVisibles())e.target.checked?seleccion.add(c.id):seleccion.delete(c.id);pintarLista();};
    $('canPDF').onclick=()=>exportar('pdf');$('canTXT').onclick=()=>exportar('txt');$('canProyectarElegidas').onclick=()=>{const lista=cancionesVisibles().filter(c=>seleccion.has(c.id));if(!lista.length)return toast('Marcá las canciones que querés proyectar.');if(lista.some(c=>!c.letra))return toast('Revisá primero la letra de las canciones seleccionadas.');ordenReunion=lista.map(c=>({tipo:'cancion',id:c.id,titulo:c.titulo}));guardarOrden();abrirCancion(lista[0]);};
    $('canAbrirBiblia').onclick=()=>abrirBiblia();$('canControlarPC')?.addEventListener('click',elegirPC);
    $('canNueva')?.addEventListener('click',()=>abrirEditor());$('canImportar')?.addEventListener('click',abrirImportacion);
    $('canArchivo').onclick=()=>{archivadas=!archivadas;seleccion.clear();$('canArchivo').setAttribute('aria-pressed',String(archivadas));pintarLista();};
    listaHost.onclick=eventoLista;
  }
  cambiarLetra(0);pintarLista();aviso(dejarEscucha?'':'Cargando canciones…');
  try{await escuchar();}catch(e){aviso(e.message,true);}
}
function cancionesVisibles(){return canciones.filter(c=>!!c.archivada===archivadas && (!consulta || consulta.split(/\s+/).every(p=>normalizar(c.titulo+' '+c.letra).includes(p))));}
function cambiarLetra(delta){zoomLetra=limitar(zoomLetra+delta,12,64);listaHost?.style.setProperty('--can-letra',zoomLetra+'px');if($('canLetraValor'))$('canLetraValor').value=zoomLetra;try{localStorage.setItem('va_can_letra',zoomLetra);}catch{}}
function pintarLista(){
  const lista=$('canLista');if(!lista)return;
  const visibles=cancionesVisibles();if($('canCoincidencias'))$('canCoincidencias').textContent=visibles.length+' coincidencias'+(consulta?' para tu búsqueda':'');$('canSeleccionTexto').textContent=seleccion.size?`${seleccion.size} seleccionada${seleccion.size===1?'':'s'}`:'Seleccionar todas';
  $('canTodas').checked=!!visibles.length&&visibles.every(c=>seleccion.has(c.id));$('canTodas').indeterminate=seleccion.size>0&&!$('canTodas').checked;
  lista.innerHTML=visibles.length?visibles.map(c=>`<article class="can-card" data-id="${h(c.id)}"><header class="can-card-head"><div class="can-card-titulo"><input type="checkbox" data-can="seleccionar" aria-label="Seleccionar ${h(c.titulo)}" ${seleccion.has(c.id)?'checked':''}><h3>${h(c.titulo)}</h3></div><div class="can-acciones">${c.archivada?(admin()?`<button class="can-btn" data-can="restaurar">${icono('rotate-left')} Restaurar</button>`:''):`<button class="can-btn" data-can="previa">${icono('eye')} Vista previa</button><button class="can-btn can-principal" data-can="proyectar">${icono('display')} Proyectar</button>`}${admin()?`<button class="can-btn can-icono" data-can="editar" aria-label="Editar ${h(c.titulo)}">${icono('pen')}</button>`:''}<button class="can-btn can-icono" data-can="pdf" aria-label="Descargar PDF de ${h(c.titulo)}">${icono('file-pdf')}</button><button class="can-btn can-icono" data-can="txt" aria-label="Descargar TXT de ${h(c.titulo)}">${icono('file-lines')}</button></div></header><div class="can-letra">${c.letra?estrofasCancion(c.letra,c.clasificar!==false).map(e=>`<div class="can-estrofa"><span class="can-rotulo">${h(e.rotulo)}</span>${h(e.texto)}</div>`).join(''):`<div class="can-leer-aviso">${archivosDe(c).some(a=>a.tipo==='imagen')?`<img src="${h(archivosDe(c).find(a=>a.tipo==='imagen').url)}" alt="Letra de ${h(c.titulo)}" loading="lazy" style="display:block;width:100%;height:auto;border-radius:12px;">`:'Abrí el PDF para ver la letra.'}${admin()?'<p>Usá Editar y Leer letra para preparar la proyección y el TXT.</p>':''}</div>`}</div><div class="can-archivos">${archivosDe(c).map((a,i)=>`<button class="can-archivo" data-can="original" data-indice="${i}">${icono(a.tipo==='pdf'?'file-pdf':a.tipo==='imagen'?'image':'file-lines')} ${h(a.nombre)}</button>`).join('')}</div></article>`).join(''):`<div class="can-vacio"><strong>${archivadas?'No hay canciones archivadas':consulta?'No encontré canciones con esa búsqueda':'Tu cancionero empieza aquí'}</strong><p>${archivadas?'Las canciones archivadas se pueden restaurar.':'Agregá una canción con sus PNG, PDF o el texto de la letra.'}</p></div>`;
}
function eventoLista(event){
  const boton=event.target.closest('[data-can]'),card=boton?.closest('[data-id]');if(!boton||!card)return;
  const c=canciones.find(c=>c.id===card.dataset.id);if(!c)return;
  const accion=boton.dataset.can;
  if(accion==='seleccionar'){boton.checked?seleccion.add(c.id):seleccion.delete(c.id);$('canSeleccionTexto').textContent=seleccion.size?`${seleccion.size} seleccionada${seleccion.size===1?'':'s'}`:'Seleccionar todas';const visibles=cancionesVisibles();$('canTodas').checked=!!visibles.length&&visibles.every(c=>seleccion.has(c.id));$('canTodas').indeterminate=seleccion.size>0&&!$('canTodas').checked;return;}
  if(accion==='editar')abrirEditor(c);
  if(accion==='previa')verCancion(c);
  if(accion==='proyectar')abrirCancion(c);
  if(accion==='pdf'||accion==='txt')exportar(accion,[c]);
  if(accion==='restaurar')archivar(c,false);
  if(accion==='original')verOriginal(archivosDe(c)[Number(boton.dataset.indice)]);
}

function adjuntarArchivos(destino, files) {
  const nuevos=[...files];
  if(nuevos.some(f=>f.size>35*1024*1024))throw new Error('Cada letra puede pesar hasta 35 MB.');
  for(const file of nuevos){
    const tipo=tipoArchivo(file);
    if(destino.some(a=>a.nombre===file.name && a.bytes===file.size))continue;
    destino.push({nombre:file.name,tipo,bytes:file.size,file});
  }
}
function pintarAdjuntos() {
  const host=$('canEditorAdjuntos');if(!host||!editor)return;
  host.innerHTML=editor.archivos.length?editor.archivos.map((a,i)=>`<div class="can-adjunto">${icono(a.tipo==='pdf'?'file-pdf':a.tipo==='imagen'?'image':'file-lines')} ${h(a.nombre)} <button type="button" class="can-btn can-icono" data-quitar-adjunto="${i}" aria-label="Quitar ${h(a.nombre)} de esta ficha">${icono('xmark')}</button></div>`).join(''):'<p class="can-ayuda">Podés agregar el PNG y el PDF de la misma canción aquí.</p>';
  host.querySelectorAll('[data-quitar-adjunto]').forEach(b=>b.onclick=()=>{editor.archivos.splice(Number(b.dataset.quitarAdjunto),1);editor.cambio=true;pintarAdjuntos();});
}
function pintarClasificacion() {
  const host=$('canClasificarLista');if(!host)return;
  const bloques=estrofasCancion($('canEditorLetra').value),tipos=['Introducción','Estrofa','Coro','Pre-coro','Puente','Adoración espontánea','Cierre'];
  host.innerHTML=bloques.map((b,i)=>{
    const [tipo,variante='']=b.rotulo.split(/\s*[·:–—]\s*/);
    const opciones=[...new Set([tipo,...tipos])];
    return `<div class="can-importar-item"><p class="can-ayuda">${h(b.texto.slice(0,100))}</p><div class="can-fila"><select data-seccion="${i}" aria-label="Clasificación del bloque ${i+1}">${opciones.map(t=>`<option ${t===tipo?'selected':''}>${h(t)}</option>`).join('')}</select><select data-variante="${i}" aria-label="Repetición del bloque ${i+1}">${['','Repetición','Continuación'].map(v=>`<option value="${v}" ${normalizar(v)===normalizar(variante)?'selected':''}>${v || 'Normal'}</option>`).join('')}</select></div></div>`;
  }).join('');
  host.querySelectorAll('select').forEach(s=>s.onchange=()=>{
    $('canEditorLetra').value=bloques.map((b,i)=>{const tipo=host.querySelector(`[data-seccion="${i}"]`).value,variante=host.querySelector(`[data-variante="${i}"]`).value;return `[${tipo}${variante?' · '+variante:''}]\n${b.texto}`;}).join('\n\n');
    $('canEditorClasificar').checked=true;editor.cambio=true;
  });
}
function verCancion(inicial) {
  let actual=inicial,filtro=consulta;
  const d=dialogo('canVistaPrevia','Vista previa de canciones',`<label class="can-buscar"><input id="canPreviaBuscar" type="search" placeholder="Buscar título o letra…" value="${h(consulta)}" aria-label="Buscar canciones para vista previa"></label><div class="can-pantallas" id="canPreviaResultados" style="margin-top:14px;max-height:170px;"></div><article id="canPreviaLetra" class="can-letra"></article>`,`<span class="can-ayuda" style="margin-right:auto;">La proyección actual sigue igual hasta que elijas.</span><button class="can-btn can-principal" id="canPreviaProyectar">${icono('display')} Proyectar esta</button>`);
  const controles=document.createElement('div');controles.className='can-tamano';controles.style.marginTop='12px';controles.innerHTML='<button id="canPreviaMenos" aria-label="Achicar letra de vista previa">−</button><output id="canPreviaTamano"></output><button id="canPreviaMas" aria-label="Agrandar letra de vista previa">+</button>';
  $('canPreviaBuscar').closest('label').after(controles);
  const pintar=()=>{
    const lista=canciones.filter(c=>!c.archivada&&filtro.split(/\s+/).every(p=>normalizar(c.titulo+' '+c.letra).includes(p)));
    const host=$('canPreviaResultados');host.innerHTML=lista.map(c=>`<button data-candidato="${h(c.id)}" aria-current="${c.id===actual?.id}">${h(c.titulo)}</button>`).join('') || '<p>No hay coincidencias.</p>';
    host.querySelectorAll('[data-candidato]').forEach(b=>b.onclick=()=>{actual=canciones.find(c=>c.id===b.dataset.candidato);pintar();});
    $('canPreviaLetra').style.fontSize=zoomLetra+'px';
    $('canPreviaTamano').value=zoomLetra;
    $('canPreviaLetra').innerHTML=actual?`<h3>${h(actual.titulo)}</h3>${estrofasCancion(actual.letra,actual.clasificar!==false).map(b=>`<div class="can-estrofa"><span class="can-rotulo">${h(b.rotulo)}</span>${h(b.texto)}</div>`).join('') || '<p>Falta leer o revisar la letra.</p>'}`:'<p>Elegí una canción de los resultados para verla completa.</p>';
    $('canPreviaProyectar').disabled=!actual?.letra;
  };
  $('canPreviaBuscar').oninput=e=>{filtro=normalizar(e.target.value);pintar();};
  $('canPreviaMenos').onclick=()=>{cambiarLetra(-2);pintar();};$('canPreviaMas').onclick=()=>{cambiarLetra(2);pintar();};
  $('canPreviaProyectar').onclick=()=>{if(actual){d.close();abrirCancion(actual);}};
  d.addEventListener('close',()=>{const selector=$('canElegirCancion');if(selector&&proyeccion?.cancionId)selector.value=proyeccion.cancionId;},{once:true});
  d.showModal();pintar();
}
async function subirAdjuntos(archivos, progreso) {
  const {subirArchivoR2}=await archivosApp(),lista=[];
  for(let i=0;i<archivos.length;i++){
    const a=archivos[i];
    if(!a.url){
      progreso(`Subiendo ${a.nombre} (${i+1}/${archivos.length})…`);
      const resultado=await subirArchivoR2(a.file,'cancionero',Date.now()+'_'+nombreArchivo(a.nombre));
      a.url=resultado.url;
    }
    lista.push({nombre:a.nombre,tipo:a.tipo,bytes:a.bytes || 0,url:a.url,orden:i});
  }
  return lista;
}
function abrirEditor(cancion = null) {
  if(!admin())return toast('Solo los administradores pueden editar el cancionero.');
  editor={base:cancion,archivos:archivosDe(cancion).map(a=>({...a})),cambio:false};
  const d=dialogo('canEditor',cancion?'Editar canción':'Nueva canción',`
    <label class="can-campo">Título<input type="text" id="canEditorNombre" maxlength="160" value="${h(cancion?.titulo || '')}" placeholder="Nombre de la canción"></label>
    <div class="can-fila"><button class="can-btn" type="button" id="canEditorAgregar">${icono('paperclip')} Agregar PNG / PDF / TXT</button><input type="file" id="canEditorFiles" accept="image/png,image/jpeg,image/webp,application/pdf,text/plain,.pdf,.txt" multiple hidden><button class="can-btn" type="button" id="canEditorLeer">${icono('wand-magic-sparkles')} Leer letra de archivos</button></div>
    <label class="can-campo" style="margin-top:12px;">Columnas del archivo<select id="canEditorColumnas"><option value="0">Detectar automáticamente</option><option value="1">Una columna</option><option value="2">Dos columnas</option><option value="3">Tres columnas</option></select></label><div class="can-adjuntos" id="canEditorAdjuntos"></div><p class="can-ayuda">Conservamos tus originales. Si subís PNG y PDF de la misma letra, se leerá una sola presentación.</p>
    <label class="can-campo">Letra y estrofas<textarea id="canEditorLetra" rows="13" spellcheck="true" placeholder="Pegá la letra o usá Leer letra de archivos…">${h(cancion?.letra || '')}</textarea></label><p class="can-ayuda">Separá las estrofas con un renglón vacío. Podés usar rótulos como [Coro], [Estrofa 1] o [Puente]. Cada bloque tendrá su propia pantalla.</p><label class="can-seleccion"><input type="checkbox" id="canEditorClasificar" ${cancion?.clasificar!==false?'checked':''}> Usar clasificación de secciones</label><details id="canClasificarPanel" style="margin:12px 0;"><summary>Clasificar estrofas, coros, puentes y repeticiones</summary><div id="canClasificarLista"></div></details><div class="can-nota" id="canEditorCantidad"></div><div class="can-estado" role="status" id="canEditorEstado"></div>`,
    `${cancion&&!cancion.archivada?`<button type="button" class="can-btn" id="canArchivar" style="margin-right:auto;">${icono('box-archive')} Archivar</button>`:''}<button class="can-btn" id="canEditorCancelar" type="button">Cancelar</button><button class="can-btn can-principal" id="canEditorGuardar" type="button">${icono('check')} Guardar canción</button>`);
  const contar=()=>{$('canEditorCantidad').textContent=estrofasCancion($('canEditorLetra').value).length+' bloques listos para revisar y proyectar.';if($('canClasificarPanel')?.open)pintarClasificacion();};contar();pintarAdjuntos();$('canClasificarPanel').ontoggle=()=>{if($('canClasificarPanel').open)pintarClasificacion();};$('canEditorClasificar').onchange=()=>{editor.cambio=true;};
  d.querySelectorAll('input[type=text],textarea').forEach(e=>e.addEventListener('input',()=>{editor.cambio=true;contar();}));
  $('canEditorAgregar').onclick=()=>$('canEditorFiles').click();
  $('canEditorFiles').onchange=e=>{
    try{adjuntarArchivos(editor.archivos,e.target.files);editor.cambio=true;
      if(!$('canEditorNombre').value && editor.archivos.length)$('canEditorNombre').value=agruparArchivosCanciones([{name:editor.archivos[0].nombre}])[0].titulo;
      pintarAdjuntos();}catch(error){aviso(error.message,true,$('canEditorEstado'));}e.target.value='';
  };
  $('canEditorLeer').onclick=async()=>{
    if(subiendo)return;
    if(!editor.archivos.length)return aviso('Primero agregá un PNG, PDF o TXT.',true,$('canEditorEstado'));
    if($('canEditorLetra').value.trim() && !confirm('¿Querés reemplazar la letra editable por la lectura de los archivos?'))return;
    const estaEdicion=editor;subiendo=true;bloquearEditor(true);
    try{const letra=await leerLetra(editor.archivos,t=>aviso(t,false,$('canEditorEstado')),Number($('canEditorColumnas').value));
      if(editor!==estaEdicion)return;
      if(!letra)throw new Error('No encontré texto. Podés pegar la letra o escribirla.');
      $('canEditorLetra').value=letra;editor.cambio=true;contar();aviso('Letra leída. Revisá las palabras y los espacios entre estrofas antes de guardar.',false,$('canEditorEstado'));
    }catch(error){aviso(error.message,true,$('canEditorEstado'));}finally{subiendo=false;bloquearEditor(false);}
  };
  $('canEditorGuardar').onclick=async()=>{
    if(subiendo)return;
    const titulo=$('canEditorNombre').value.trim(),letra=textoLimpio($('canEditorLetra').value);
    if(!titulo)return aviso('Escribí el título de la canción.',true,$('canEditorEstado'));
    if(!letra&&!editor.archivos.length)return aviso('Agregá una letra o sus archivos.',true,$('canEditorEstado'));
    subiendo=true;bloquearEditor(true);
    try{
      const archivos=await subirAdjuntos(editor.archivos,t=>aviso(t,false,$('canEditorEstado')));
      aviso('Guardando canción…',false,$('canEditorEstado'));
      const base=editor.base,id=base?.id || 'can_'+crypto.randomUUID().replace(/-/g,'');
      await guardarRegistro(id,{tipo:'cancionero',rama:'cancionero',titulo,letra,archivos,clasificar:$('canEditorClasificar').checked,archivada:!!base?.archivada},base?Number(base.actualizado || base.ts):null);
      editor.cambio=false;d.close();toast('Canción guardada.');
    }catch(error){aviso(error.message,true,$('canEditorEstado'));}finally{subiendo=false;bloquearEditor(false);}
  };
  const cerrar=()=>{if(!subiendo)d.querySelector('[data-cerrar]').click();};$('canEditorCancelar').onclick=cerrar;
  $('canArchivar')?.addEventListener('click',async()=>{if(await archivar(cancion,true)){editor.cambio=false;d.close();}});
  cerrarConCuidado(d,()=>subiendo || !!editor?.cambio,()=>{editor=null;});
  d.addEventListener('cancel',e=>{if(subiendo)e.preventDefault();});d.showModal();$('canEditorNombre').focus();
}
function bloquearEditor(valor){const d=$('canEditor');if(!d)return;d.querySelectorAll('button,input,textarea,select').forEach(e=>e.disabled=valor);}
async function archivar(cancion, valor) {
  if(!admin())return false;
  if(valor&&!confirm(`¿Querés archivar «${cancion.titulo}»? Podés restaurarla desde Archivadas.`))return false;
  try{await guardarRegistro(cancion.id,{archivada:valor},Number(cancion.actualizado || cancion.ts));toast(valor?'Canción archivada. Podés restaurarla.':'Canción restaurada.');return true;}
  catch(error){toast(error.message);return false;}
}

function abrirImportacion() {
  if(!admin())return;
  importacion={grupos:[],enCurso:false};
  const d=dialogo('canImportacion','Importar canciones',`<div class="can-nota">Elegí varios archivos. Los PNG y PDF que tengan el mismo nombre se agruparán en una canción. Revisá los títulos antes de guardar.</div><div class="can-fila" style="margin-top:16px;"><button class="can-btn can-principal" id="canElegirLote">${icono('folder-open')} Elegir archivos</button><input type="file" id="canFilesLote" accept="image/png,image/jpeg,image/webp,application/pdf,text/plain,.pdf,.txt" multiple hidden></div><div id="canGruposLote"></div><div id="canLoteEstado" class="can-estado" role="status"></div>`,`<button class="can-btn can-principal" id="canGuardarLote" disabled>${icono('check')} Importar canciones</button>`);
  $('canElegirLote').onclick=()=>$('canFilesLote').click();
  $('canFilesLote').onchange=e=>{
    try{
      const files=[...e.target.files];files.forEach(tipoArchivo);
      if(files.length>80 || files.reduce((n,f)=>n+f.size,0)>150*1024*1024)throw new Error('Elegí hasta 80 archivos o 150 MB por tanda.');
      if(files.some(f=>f.size>35*1024*1024))throw new Error('Cada archivo puede pesar hasta 35 MB.');
      importacion.grupos=agruparArchivosCanciones(files).map(g=>({...g,id:'can_'+crypto.randomUUID().replace(/-/g,''),archivos:g.archivos.map(file=>({file,nombre:file.name,tipo:tipoArchivo(file),bytes:file.size}))}));
      $('canGruposLote').innerHTML=importacion.grupos.map((g,i)=>`<div class="can-importar-item"><label class="can-campo">Canción ${i+1}<input type="text" data-grupo="${i}" value="${h(g.titulo)}" maxlength="160"></label><div class="can-ayuda">${g.archivos.map(a=>h(a.nombre)).join(' · ')}</div><div class="can-estado" id="canLoteItem${i}" role="status"></div></div>`).join('');
      $('canGuardarLote').disabled=!files.length;
    }catch(error){aviso(error.message,true,$('canLoteEstado'));}e.target.value='';
  };
  $('canGuardarLote').onclick=async()=>{
    if(importacion.enCurso)return;importacion.enCurso=true;
    d.querySelectorAll('button,input').forEach(e=>e.disabled=true);
    let buenas=0,malas=0;
    for(let i=0;i<importacion.grupos.length;i++){
      const g=importacion.grupos[i],host=$('canLoteItem'+i);
      if(g.guardada){buenas++;continue;}
      try{
        g.titulo=d.querySelector(`[data-grupo="${i}"]`).value.trim();if(!g.titulo)throw new Error('Completá el título.');
        const existente=canciones.find(c=>!c.archivada && normalizar(c.titulo)===normalizar(g.titulo));
        const letra=existente?.letra || await leerLetra(g.archivos,t=>aviso(t,false,host));
        if(!letra)throw new Error('No pude leer la letra. Revisá este archivo desde Nueva canción.');
        const adjuntos=[...archivosDe(existente)];
        for(const a of g.archivos)if(!adjuntos.some(x=>x.nombre===a.nombre&&x.bytes===a.bytes))adjuntos.push(a);
        const archivos=await subirAdjuntos(adjuntos,t=>aviso(t,false,host));
        await guardarRegistro(existente?.id || g.id,{tipo:'cancionero',rama:'cancionero',titulo:g.titulo,letra,archivos,clasificar:existente?.clasificar!==false,archivada:false},existente?Number(existente.actualizado || existente.ts):null);
        g.guardada=true;buenas++;aviso('Guardada. Revisá las estrofas desde Editar.',false,host);
      }catch(error){malas++;aviso(error.message,true,host);}
    }
    aviso(`${buenas} guardadas${malas?` · ${malas} requieren revisión`:''}.`,!!malas,$('canLoteEstado'));
    importacion.enCurso=false;d.querySelectorAll('button,input').forEach(e=>e.disabled=false);
    $('canGuardarLote').disabled=!malas;$('canGuardarLote').textContent=malas?'Reintentar pendientes':'Importación completa';
  };
  cerrarConCuidado(d,()=>!!importacion?.enCurso,()=>{importacion=null;});
  d.addEventListener('cancel',e=>{if(importacion?.enCurso)e.preventDefault();});d.showModal();
}

async function descargarBlob(blob,nombre) {
  if(window.AndroidVida?.descargarArchivoBase64){await window.AndroidVida.descargarArchivoBase64(await aBase64(blob),nombre,blob.type || 'application/octet-stream');return;}
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=nombre;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),45000);
}
async function imagenParaPDF(blob) {
  const img=await decodificarImagen(blob);
  try{const c=document.createElement('canvas');c.width=img.width;c.height=img.height;c.getContext('2d').drawImage(img,0,0);
    const png=await new Promise(r=>c.toBlob(r,'image/png'));c.width=c.height=1;return new Uint8Array(await png.arrayBuffer());
  }finally{img.close?.();}
}
async function agregarTextoPDF(doc,cancion) {
  const c=document.createElement('canvas');c.width=1240;c.height=1754;const ctx=c.getContext('2d');
  const paginas=[];let y;
  function pagina(){ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#16304b';ctx.font='bold 44px Arial';ctx.textAlign='left';
    const titulo=lineasProyeccion(cancion.titulo,1080,t=>ctx.measureText(t).width);titulo.forEach((l,i)=>ctx.fillText(l,80,95+i*54));y=130+titulo.length*54;ctx.fillStyle='#111';ctx.font='34px Arial';}
  const guardar=async()=>{paginas.push(new Uint8Array(await (await new Promise(r=>c.toBlob(r,'image/png'))).arrayBuffer()));};
  pagina();
  for(const estrofa of estrofasCancion(cancion.letra)){
    const lineas=lineasProyeccion(estrofa.texto,1080,t=>ctx.measureText(t).width);
    if(y+lineas.length*45>1660&&lineas.length*45<1450&&y>260){await guardar();pagina();}
    for(const linea of lineas){if(y>1660){await guardar();pagina();}ctx.fillText(linea,80,y);y+=45;}y+=30;
  }
  await guardar();c.width=c.height=1;
  for(const bytes of paginas){const img=await doc.embedPng(bytes),p=doc.addPage([595.28,841.89]);p.drawImage(img,{x:0,y:0,width:595.28,height:841.89});}
}
export async function crearPDFCanciones(lista, progreso=()=>{}) {
  await bibliotecasArchivos();const {PDFDocument}=window.PDFLib,doc=await PDFDocument.create();doc.setTitle(lista.length===1?lista[0].titulo:'Cancionero · Vida Abundante');
  for(let i=0;i<lista.length;i++){
    const c=lista[i];progreso(`Preparando PDF · ${i+1}/${lista.length} · ${c.titulo}`);
    const originales=archivosDe(c),pdfs=originales.filter(a=>a.tipo==='pdf'),imagenes=originales.filter(a=>a.tipo==='imagen');
    if(pdfs.length){for(const archivo of pdfs){const origen=await PDFDocument.load(await (await blobArchivo(archivo)).arrayBuffer());const paginas=await doc.copyPages(origen,origen.getPageIndices());paginas.forEach(p=>doc.addPage(p));}continue;}
    if(imagenes.length){for(const archivo of imagenes){const img=await doc.embedPng(await imagenParaPDF(await blobArchivo(archivo))),p=doc.addPage([595.28,841.89]);const escala=Math.min(555.28/img.width,801.89/img.height);p.drawImage(img,{x:(595.28-img.width*escala)/2,y:(841.89-img.height*escala)/2,width:img.width*escala,height:img.height*escala});}continue;}
    if(!c.letra)throw new Error(`«${c.titulo}» todavía no tiene letra ni archivos.`);
    await agregarTextoPDF(doc,c);
  }
  return new Blob([await doc.save()],{type:'application/pdf'});
}
async function exportar(formato, lista = null) {
  if(enviando)return;
  lista ||= cancionesVisibles().filter(c=>!seleccion.size||seleccion.has(c.id));
  if(!lista.length)return aviso('Primero agregá o seleccioná una canción.',true);
  enviando=true;$('canPDF')?.setAttribute('disabled','');$('canTXT')?.setAttribute('disabled','');
  try{
    const nombre=lista.length===1?nombreArchivo(lista[0].titulo):'Cancionero-Vida-Abundante';let blob;
    if(formato==='pdf')blob=await crearPDFCanciones(lista,t=>aviso(t));
    else{
      const partes=[];
      for(const c of lista){aviso('Preparando TXT · '+c.titulo);const letra=c.letra || await leerLetra(archivosDe(c),t=>aviso(t));if(!letra)throw new Error(`Falta leer la letra de «${c.titulo}».`);partes.push(c.titulo+'\n\n'+letra);}
      blob=new Blob(['\ufeff'+partes.join('\n\n────────────────────\n\n')],{type:'text/plain;charset=utf-8'});
    }
    await descargarBlob(blob,nombre+'.'+formato);aviso('Descarga preparada.');
  }catch(error){aviso(error.message,true);}finally{enviando=false;$('canPDF')?.removeAttribute('disabled');$('canTXT')?.removeAttribute('disabled');}
}
async function verOriginal(archivo) {
  const d=dialogo('canOriginal',archivo.nombre,`<div class="can-fila"><div class="can-tamano"><button id="canOriginalMenos" aria-label="Achicar original">−</button><output id="canOriginalZoom">100%</output><button id="canOriginalMas" aria-label="Agrandar original">+</button></div><button class="can-btn" id="canOriginalDescargar">${icono('download')} Descargar</button></div><div class="can-original" id="canOriginalContenido"></div><div class="can-estado" id="canOriginalEstado" role="status"></div>`);
  let escala=1,revision=0,pdf=null,urls=[];
  const pintar=async()=>{
    const turno=++revision,host=$('canOriginalContenido');host.replaceChildren();$('canOriginalZoom').value=Math.round(escala*100)+'%';
    try{
      if(archivo.tipo==='imagen'){
        const img=new Image();img.alt=archivo.nombre;img.src=archivo.url;img.style.width=(host.clientWidth*escala)+'px';host.appendChild(img);return;
      }
      if(archivo.tipo==='txt'){const p=document.createElement('pre');p.style.fontSize=(20*escala)+'px';p.style.whiteSpace='pre-wrap';p.textContent=await (await blobArchivo(archivo)).text();host.appendChild(p);return;}
      aviso('Abriendo PDF…',false,$('canOriginalEstado'));await bibliotecasArchivos();
      pdf ||= await window.pdfjsLib.getDocument({data:new Uint8Array(await (await blobArchivo(archivo)).arrayBuffer()),isEvalSupported:false}).promise;
      for(let n=1;n<=pdf.numPages&&turno===revision;n++){
        const pagina=await pdf.getPage(n),base=pagina.getViewport({scale:1}),ancho=Math.max(260,host.clientWidth)*escala;
        const vp=pagina.getViewport({scale:ancho/base.width}),c=document.createElement('canvas');c.width=Math.ceil(vp.width);c.height=Math.ceil(vp.height);host.appendChild(c);await pagina.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;
      }
      aviso('',false,$('canOriginalEstado'));
    }catch(error){if(turno===revision)aviso(error.message,true,$('canOriginalEstado'));}
  };
  $('canOriginalMenos').onclick=()=>{escala=limitar(escala-.2,.4,3);pintar();};$('canOriginalMas').onclick=()=>{escala=limitar(escala+.2,.4,3);pintar();};
  $('canOriginalDescargar').onclick=async()=>{try{await descargarBlob(await blobArchivo(archivo),nombreArchivo(archivo.nombre));}catch(error){aviso(error.message,true,$('canOriginalEstado'));}};
  d.addEventListener('close',()=>{revision++;pdf?.destroy();urls.forEach(URL.revokeObjectURL);},{once:true});d.showModal();pintar();
}

function preferenciasProyector() {
  try{return JSON.parse(localStorage.getItem('va_can_proyeccion') || '{}');}catch{return {};}
}
function guardarPreferenciasProyector() {
  if(!proyeccion)return;
  try{localStorage.setItem('va_can_proyeccion',JSON.stringify({tamano:proyeccion.tamano,velo:proyeccion.velo,fondoId:proyeccion.fondo?.id || ''}));}catch{}
}
function fondosDisponibles(){return [...fondosBase,...videos.map(v=>({id:v.id,titulo:v.titulo,url:urlSegura(v.url),poster:urlSegura(v.poster || '')}))];}
function nuevaProyeccion(tipo,titulo,bloques) {
  const previa=proyeccion,pref=preferenciasProyector();
  proyeccion={token:previa?.token || crypto.randomUUID(),tipo,titulo,bloques,pantallas:[],indice:0,
    tamano:previa?.tamano || limitar(pref.tamano || 58,18,160),velo:previa?.velo ?? limitar(pref.velo || .52,.15,.88),
    fondo:previa?.fondo ?? fondosDisponibles().find(f=>f.id===pref.fondoId) ?? fondosBase[0],negro:previa?.negro || false};
  if(!canal && typeof BroadcastChannel==='function'){
    canal=new BroadcastChannel('va-proyeccion-'+proyeccion.token);
    canal.onmessage=e=>recibirControl(e.data);
  }
  repaginar();
}
function repaginar(conservar = false) {
  if(!proyeccion)return;
  const antes=proyeccion.pantallas[proyeccion.indice];
  const c=document.createElement('canvas'),ctx=c.getContext('2d');ctx.font=`700 ${proyeccion.tamano}px Arial`;
  proyeccion.pantallas=paginarPantallas(proyeccion.bloques,proyeccion.tamano,t=>ctx.measureText(t).width);
  if(conservar&&antes){const i=proyeccion.pantallas.findIndex(p=>p.origen===antes.origen && p.fragmento===antes.fragmento);proyeccion.indice=i<0?Math.max(0,proyeccion.pantallas.findIndex(p=>p.origen===antes.origen)):i;}
  proyeccion.indice=limitar(proyeccion.indice,0,Math.max(0,proyeccion.pantallas.length-1));
}
function escenaHTML(id) {
  return `<div class="can-escena" id="${id}"><video muted loop playsinline preload="auto" aria-hidden="true"></video><div class="can-velo"></div><div class="can-contenido"><div class="can-columnas"></div><footer class="can-pie-proyeccion"></footer></div><div class="can-mini-tools"><button data-proy-accion="anterior" aria-label="Anterior">‹</button><button data-proy-accion="siguiente" aria-label="Siguiente">›</button><button data-proy-accion="menos" aria-label="Achicar letra">A−</button><button data-proy-accion="mas" aria-label="Agrandar letra">A+</button><button data-proy-accion="negro">Negro</button><button data-proy-accion="salir">Salir</button></div></div>`;
}
function pintarEscena(escena,estado) {
  if(!escena||!estado)return;
  const p=estado.pantallas?.[estado.indice];if(!p)return;
  const video=escena.querySelector('video'),url=urlSegura(estado.fondo?.url || '');
  escena.dataset.negro=String(!!estado.negro);escena.dataset.indice=String(estado.indice);
  if(url){
    if(video.dataset.url!==url){video.dataset.url=url;video.src=url;video.poster=urlSegura(estado.fondo?.poster || '');video.load();}
    video.hidden=false;video.muted=true;
    if(!estado.negro&&video.paused)video.play().catch(()=>{});else if(estado.negro)video.pause();
  }else{video.pause();video.removeAttribute('src');delete video.dataset.url;video.hidden=true;}
  escena.querySelector('.can-velo').style.opacity=String(estado.velo);
  const columnas=escena.querySelector('.can-columnas');columnas.style.setProperty('--can-cols',String(p.columnas.length));
  columnas.innerHTML=p.columnas.map(c=>`<section class="can-columna">${c.etiqueta?`<h3>${h(c.etiqueta)}</h3>`:''}<p>${h(c.texto || '—')}</p></section>`).join('');
  const pie=escena.querySelector('.can-pie-proyeccion');pie.textContent=(estado.tipo==='biblia'?p.rotulo:estado.titulo)+(p.paginas>1?` · ${p.fragmento+1}/${p.paginas}`:'');
  ajustarTamanoEscena(escena,estado);
}
function ajustarTamanoEscena(escena,estado){
  const r=escena.getBoundingClientRect();
  escena.querySelector('.can-contenido').style.fontSize=(estado.tamano*Math.min(r.width/1600,r.height/900))+'px';
}
function estadoSalida() {
  if(!proyeccion)return null;
  const {token,tipo,titulo,pantallas,indice,tamano,velo,fondo,negro}=proyeccion;
  return {token,tipo,titulo,pantallas,indice,tamano,velo,fondo,negro};
}
function enviarSalida() {
  const estado=estadoSalida();if(!estado)return;
  const mensaje={can:'estado',token:estado.token,id:'estado-'+(++secuenciaSalida),estado};
  canal?.postMessage(mensaje);
  try{if(ventanaSalida&&!ventanaSalida.closed)ventanaSalida.postMessage(mensaje,location.origin);}catch{}
}
function recibirControl(mensaje) {
  if(!proyeccion || mensaje?.token!==proyeccion.token)return;
  if(mensaje.id){
    if(controlesRecibidos.has(mensaje.id))return;
    controlesRecibidos.add(mensaje.id);
    if(controlesRecibidos.size>150)controlesRecibidos.delete(controlesRecibidos.values().next().value);
  }
  if(mensaje.can==='listo'){enviarSalida();return;}
  if(mensaje.can==='accion')accionProyector(mensaje.accion);
  if(mensaje.can==='fondo-error')aviso('El video no se pudo cargar. La letra sigue visible sobre fondo liso.',true,$('canProyEstado'));
}
window.addEventListener('message',event=>{
  if(event.origin!==location.origin || event.source!==ventanaSalida)return;
  recibirControl(event.data);
});
function renderControlador() {
  if(!proyeccion)return;
  pintarEscena($('canEscenaPreview'),proyeccion);
  const actual=proyeccion.pantallas[proyeccion.indice];
  if($('canPantallaValor'))$('canPantallaValor').textContent=`${proyeccion.indice+1} / ${proyeccion.pantallas.length}`;
  if($('canProyLetra'))$('canProyLetra').value=proyeccion.tamano;
  if($('canProyNegro'))$('canProyNegro').setAttribute('aria-pressed',String(proyeccion.negro));
  if($('canProyAnterior'))$('canProyAnterior').disabled=proyeccion.indice===0;
  if($('canProySiguiente'))$('canProySiguiente').disabled=proyeccion.indice===proyeccion.pantallas.length-1;
  if($('canPantallas')){
    $('canPantallas').innerHTML=proyeccion.pantallas.map((p,i)=>`<button type="button" data-pantalla="${i}" aria-current="${i===proyeccion.indice}">${h(p.rotulo)}${p.paginas>1?` · ${p.fragmento+1}/${p.paginas}`:''}<small>${h((p.columnas[0]?.texto || '').slice(0,85))}</small></button>`).join('');
    $('canPantallas').querySelectorAll('[data-pantalla]').forEach(b=>b.onclick=()=>{proyeccion.indice=Number(b.dataset.pantalla);actualizarProyeccion();});
  }
  if($('canPreviewReferencia'))$('canPreviewReferencia').textContent=actual?.rotulo || '';
  if($('canVersiones'))$('canVersiones').querySelectorAll('[data-version]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.version===proyeccion.version)));
  if($('canProyVelo'))$('canProyVelo').value=Math.round(proyeccion.velo*100);
  $('canProyector')?.__pintarOrden?.();
}
function actualizarProyeccion(){renderControlador();enviarSalida();guardarPreferenciasProyector();programarRemoto();}
function accionProyector(accion) {
  if(!proyeccion)return;
  if(accion==='siguiente')proyeccion.indice=Math.min(proyeccion.pantallas.length-1,proyeccion.indice+1);
  if(accion==='anterior')proyeccion.indice=Math.max(0,proyeccion.indice-1);
  if(accion==='negro')proyeccion.negro=!proyeccion.negro;
  if(accion==='mas'||accion==='menos'){proyeccion.tamano=limitar(proyeccion.tamano+(accion==='mas'?4:-4),18,160);repaginar(true);}
  if(accion==='salir'){if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});return;}
  actualizarProyeccion();
}
function tecladoProyector(evento, ejecutar) {
  if(evento.ctrlKey||evento.metaKey||evento.altKey||evento.target.closest('input,textarea,select,button,a'))return;
  const accion={ArrowRight:'siguiente',ArrowDown:'siguiente',PageDown:'siguiente',' ':'siguiente',ArrowLeft:'anterior',ArrowUp:'anterior',PageUp:'anterior',b:'negro',B:'negro','+':'mas','=':'mas','-':'menos'}[evento.key];
  if(accion){evento.preventDefault();ejecutar(accion);}
}
function terminarProyeccion(){
  if(remoto){
    if(remoto.host)cerrarSesionRemota();
    else{desconectarRemoto();}
  }
  if(proyeccion){proyeccion.negro=true;enviarSalida();}
  try{ventanaSalida?.close();}catch{}ventanaSalida=null;
  canal?.close();canal=null;proyeccion=null;
  $('canEscenaPreview')?.querySelector('video')?.pause();
}
async function abrirCancion(cancion) {
  if(!cancion.letra?.trim()){
    toast('Primero revisá la letra y las estrofas de esta canción.');
    if(admin())abrirEditor(cancion);return;
  }
  nuevaProyeccion('cancion',cancion.titulo,estrofasCancion(cancion.letra,cancion.clasificar!==false).map(e=>({rotulo:e.rotulo,columnas:[{etiqueta:'',texto:e.texto}]})));
  proyeccion.cancionId=cancion.id;construirControlador();actualizarProyeccion();
}
async function abrirBiblia() {
  if(typeof window.vaDatosBibliaProyeccion!=='function')return toast('La Biblia todavía se está cargando. Intentá nuevamente.');
  try{
    toast('Preparando texto bíblico…');datosBiblia=await window.vaDatosBibliaProyeccion();
    const versiones=datosBiblia.version || 'RV1960';
    nuevaProyeccion('biblia',datosBiblia.libro+' '+datosBiblia.capitulo,[]);
    proyeccion.version=versiones;proyeccion.desde=datosBiblia.seleccion?.length?Math.min(...datosBiblia.seleccion):1;
    proyeccion.hasta=datosBiblia.seleccion?.length?Math.max(...datosBiblia.seleccion):Math.max(...datosBiblia.filas.map(v=>v.numero));
    proyeccion.juntos=false;
    armarPasaje(datosBiblia.seleccion?.length?datosBiblia.seleccion:null);
    const inicio=proyeccion.pantallas.findIndex(p=>p.rotulo.endsWith(':'+datosBiblia.inicio));if(inicio>=0)proyeccion.indice=inicio;
    construirControlador();actualizarProyeccion();
  }catch(error){toast(error.message);}
}
function armarPasaje(seleccionInicial = null) {
  if(!datosBiblia||!proyeccion)return;
  const anterior=proyeccion.pantallas[proyeccion.indice];
  if(seleccionInicial)proyeccion.seleccionBiblia=seleccionInicial;
  const elegidos=proyeccion.seleccionBiblia;
  const filas=datosBiblia.filas.filter(v=>v.numero>=proyeccion.desde&&v.numero<=proyeccion.hasta&&(!elegidos||elegidos.includes(v.numero)));
  if(!filas.length)throw new Error('No hay versículos en ese rango.');
  const versiones=proyeccion.version==='ambas'?['RV1960','NTV']:[proyeccion.version];
  proyeccion.bloques=proyeccion.juntos?[{rotulo:`${datosBiblia.libro} ${datosBiblia.capitulo}:${proyeccion.desde}-${proyeccion.hasta}`,columnas:versiones.map(etiqueta=>({etiqueta,texto:filas.map(v=>`${v.numero}. ${v[etiqueta] || '—'}`).join('\n\n')}))}]:filas.map(v=>({rotulo:`${datosBiblia.libro} ${datosBiblia.capitulo}:${v.numero}`,columnas:versiones.map(etiqueta=>({etiqueta,texto:v[etiqueta] || '—'}))}));
  proyeccion.titulo=datosBiblia.libro+' '+datosBiblia.capitulo;repaginar();
  if(anterior){const i=proyeccion.pantallas.findIndex(p=>p.rotulo===anterior.rotulo&&p.fragmento===anterior.fragmento);if(i>=0)proyeccion.indice=i;}
}
function construirControlador() {
  estilos();let d=$('canProyector');
  if(!d){
    d=dialogo('canProyector','Proyección','','');d.classList.add('can-proyector');
    d.addEventListener('close',terminarProyeccion);
    d.addEventListener('keydown',e=>tecladoProyector(e,accionProyector));
    d.showModal();
  }
  if(!d.open)d.showModal();
  $('canProyectorTitulo').textContent='Proyectar · '+proyeccion.titulo;
  const filtros=proyeccion.tipo==='biblia'?`<div class="can-biblia-filtros"><label>Libro<select id="canBibliaLibro">${datosBiblia.libros.map(l=>`<option value="${h(l.nombre)}" ${l.nombre===datosBiblia.libro?'selected':''}>${h(l.nombre)}</option>`).join('')}</select></label><label>Capítulo<input type="number" id="canBibliaCapitulo" min="1" max="${datosBiblia.libros.find(l=>l.nombre===datosBiblia.libro)?.capitulos || 150}" value="${datosBiblia.capitulo}"></label><label>Desde<input type="number" id="canBibliaDesde" min="1" value="${proyeccion.desde}"></label><label>Hasta<input type="number" id="canBibliaHasta" min="1" value="${proyeccion.hasta}"></label><button class="can-btn can-principal" id="canCargarPasaje">Mostrar pasaje</button><label>Pantallas<select id="canBibliaJuntos"><option value="no">Por versículo</option><option value="si" ${proyeccion.juntos?'selected':''}>Pasaje completo</option></select></label></div><div class="can-config" id="canVersiones" role="group" aria-label="Versión bíblica"><button class="can-btn" data-version="RV1960">RV1960</button><button class="can-btn" data-version="NTV">NTV</button><button class="can-btn" data-version="ambas">Ambas versiones</button></div>`:`<div class="can-config"><label>Canción<select id="canElegirCancion">${canciones.filter(c=>!c.archivada&&c.letra).map(c=>`<option value="${h(c.id)}" ${c.id===proyeccion.cancionId?'selected':''}>${h(c.titulo)}</option>`).join('')}</select></label><button class="can-btn" id="canCambiarABiblia">${icono('book-bible')} Texto bíblico</button></div>`;
  const cancionesBoton=proyeccion.tipo==='biblia'&&canciones.some(c=>!c.archivada&&c.letra)?'<button class="can-btn" id="canCambiarACancion">'+icono('music')+' Canciones</button>':'';
  d.querySelector('.can-modal-body').innerHTML=`${cancionesBoton}${filtros}<div class="can-proy-body"><div class="can-preview-col">${escenaHTML('canEscenaPreview')}<div class="can-previo-titulo"><span id="canPreviewReferencia"></span><span>Vista previa de la pantalla</span></div><div class="can-navegacion"><button class="can-btn can-icono" id="canProyAnterior" aria-label="Pantalla anterior">${icono('chevron-left')}</button><output id="canPantallaValor" aria-live="polite"></output><button class="can-btn can-icono" id="canProySiguiente" aria-label="Pantalla siguiente">${icono('chevron-right')}</button></div><div class="can-config"><div class="can-tamano" aria-label="Tamaño de letra de proyección"><button id="canProyMenos" aria-label="Achicar letra de proyección">−</button><input id="canProyLetra" type="number" min="18" max="160" step="2" aria-label="Tamaño de letra de proyección" value="${proyeccion.tamano}"><button id="canProyMas" aria-label="Agrandar letra de proyección">+</button></div><button class="can-btn" id="canProyNegro" aria-pressed="${proyeccion.negro}">${icono('moon')} Pantalla negra</button><label>Oscurecer fondo<input id="canProyVelo" type="range" min="15" max="88" step="1" value="${Math.round(proyeccion.velo*100)}"></label></div><details><summary>Fondos para proyectar</summary><div class="can-fondos" id="canFondos"></div>${admin()?'<button class="can-btn" id="canAgregarMP4">'+icono('film')+' Agregar fondo MP4</button><input type="file" id="canMP4Input" accept="video/mp4,.mp4" hidden>':''}<p class="can-ayuda">Fondos silenciosos en repetición. Los incluidos tienen movimiento suave de cámara.</p></details></div><aside><div class="can-pantallas" id="canPantallas" aria-label="Elegir pantalla"></div><p class="can-ayuda">Teclado: flechas para avanzar, + / − para la letra y B para pantalla negra.</p></aside></div><div class="can-estado" id="canProyEstado" role="status"></div>`;
  d.querySelector('.can-modal-foot').innerHTML=`<button class="can-btn" id="canEstaPantalla">${icono('expand')} Usar esta pantalla</button><button class="can-btn can-principal" id="canAbrirSalida">${icono('display')} Abrir pantalla de proyección</button><button class="can-btn" id="canTerminar">Terminar</button>`;
  $('canProyAnterior').onclick=()=>accionProyector('anterior');$('canProySiguiente').onclick=()=>accionProyector('siguiente');
  $('canProyMenos').onclick=()=>accionProyector('menos');$('canProyMas').onclick=()=>accionProyector('mas');$('canProyNegro').onclick=()=>accionProyector('negro');
  $('canProyLetra').onchange=e=>{proyeccion.tamano=limitar(e.target.value,18,160);repaginar(true);actualizarProyeccion();};
  $('canProyVelo').oninput=e=>{proyeccion.velo=Number(e.target.value)/100;actualizarProyeccion();};
  $('canAbrirSalida').onclick=abrirSalida;
  $('canEstaPantalla').onclick=async()=>{try{await $('canEscenaPreview').requestFullscreen();}catch{aviso('Este navegador no permite pantalla completa. Podés usar Abrir pantalla de proyección.',true,$('canProyEstado'));}};
  $('canTerminar').onclick=async()=>{if(remoto&&!remoto.host){if(!confirm('¿Querés terminar la proyección en la PC?'))return;await cerrarSesionRemota();}d.close();};
  $('canEscenaPreview').querySelectorAll('[data-proy-accion]').forEach(b=>b.onclick=()=>accionProyector(b.dataset.proyAccion));
  const observer=new ResizeObserver(()=>{if(proyeccion)ajustarTamanoEscena($('canEscenaPreview'),proyeccion);});observer.observe($('canEscenaPreview'));
  d.__canObserver?.disconnect();d.__canObserver=observer;
  $('canEscenaPreview').querySelector('video').onerror=()=>aviso('El video no se pudo cargar. La letra sigue visible sobre fondo liso.',true,$('canProyEstado'));
  $('canElegirCancion')?.addEventListener('change',e=>{const c=canciones.find(c=>c.id===e.target.value);if(c)verCancion(c);});
  $('canCambiarABiblia')?.addEventListener('click',abrirBiblia);
  $('canCambiarACancion')?.addEventListener('click',()=>{const c=canciones.find(c=>!c.archivada&&c.letra);if(c)abrirCancion(c);});
  $('canBibliaLibro')?.addEventListener('change',e=>{$('canBibliaCapitulo').max=datosBiblia.libros.find(l=>l.nombre===e.target.value)?.capitulos || 150;$('canBibliaCapitulo').value=1;$('canBibliaDesde').value=1;$('canBibliaHasta').value=1;});
  $('canCargarPasaje')?.addEventListener('click',cargarPasaje);
  $('canVersiones')?.querySelectorAll('[data-version]').forEach(b=>b.onclick=()=>{proyeccion.version=b.dataset.version;armarPasaje();actualizarProyeccion();});
  $('canBibliaJuntos')?.addEventListener('change',e=>{proyeccion.juntos=e.target.value==='si';armarPasaje();actualizarProyeccion();});
  $('canAgregarMP4')?.addEventListener('click',()=>$('canMP4Input').click());$('canMP4Input')?.addEventListener('change',e=>subirFondoMP4(e.target.files[0]));
  pintarFondos();instalarOrdenReunion(d);instalarControlRemoto(d);renderControlador();
}

function claveOrden(){return 'va_can_orden_'+(window.__UID || 'local');}
function guardarOrden(){try{localStorage.setItem(claveOrden(),JSON.stringify(ordenReunion));}catch{}programarRemoto();}
function itemActualOrden(){
  if(!proyeccion)return null;
  return proyeccion.tipo==='cancion'?{tipo:'cancion',id:proyeccion.cancionId,titulo:proyeccion.titulo}:
    {tipo:'biblia',titulo:proyeccion.titulo+':'+proyeccion.desde+'-'+proyeccion.hasta,libro:datosBiblia.libro,capitulo:datosBiblia.capitulo,desde:proyeccion.desde,hasta:proyeccion.hasta,version:proyeccion.version,juntos:proyeccion.juntos};
}
function instalarOrdenReunion(d){
  if(!ordenReunion.length){try{ordenReunion=JSON.parse(localStorage.getItem(claveOrden()) || '[]');}catch{ordenReunion=[];}}
  const aside=d.querySelector('.can-proy-body aside');
  const panel=document.createElement('details');panel.open=true;panel.innerHTML='<summary>Orden de reunión</summary><div class="can-fila" style="margin:8px 0;"><button class="can-btn" id="canAgregarAlOrden">'+icono('plus')+' Agregar actual</button><button class="can-btn" id="canBuscarOtra">'+icono('magnifying-glass')+' Buscar canción</button></div><div class="can-pantallas" id="canOrdenItems"></div><div class="can-fila" style="margin:8px 0;"><button class="can-btn" id="canOrdenAnterior">'+icono('backward-step')+' Anterior</button><button class="can-btn" id="canOrdenSiguiente">'+icono('forward-step')+' Siguiente</button></div>';
  aside.appendChild(panel);
  const pintar=()=>{
    $('canOrdenItems').innerHTML=ordenReunion.map((it,i)=>`<div class="can-fila" style="gap:4px;"><button style="flex:1;min-width:0;" data-orden="${i}">${h(it.titulo)}</button><button class="can-btn can-icono" data-subir="${i}" aria-label="Subir ${h(it.titulo)}">${icono('chevron-up')}</button><button class="can-btn can-icono" data-bajar="${i}" aria-label="Bajar ${h(it.titulo)}">${icono('chevron-down')}</button><button class="can-btn can-icono" data-quitar="${i}" aria-label="Quitar del orden ${h(it.titulo)}">${icono('xmark')}</button></div>`).join('');
    $('canOrdenItems').querySelectorAll('[data-orden]').forEach(b=>b.onclick=()=>abrirItemOrden(ordenReunion[Number(b.dataset.orden)]));
    for(const [atributo,delta]of [['subir',-1],['bajar',1]])$('canOrdenItems').querySelectorAll('[data-'+atributo+']').forEach(b=>b.onclick=()=>{const i=Number(b.dataset[atributo]),j=i+delta;if(j<0||j>=ordenReunion.length)return;[ordenReunion[i],ordenReunion[j]]=[ordenReunion[j],ordenReunion[i]];guardarOrden();pintar();});
    $('canOrdenItems').querySelectorAll('[data-quitar]').forEach(b=>b.onclick=()=>{ordenReunion.splice(Number(b.dataset.quitar),1);guardarOrden();pintar();});
  };
  $('canAgregarAlOrden').onclick=()=>{ordenReunion.push(itemActualOrden());guardarOrden();pintar();};
  $('canBuscarOtra').onclick=()=>verCancion();
  const mover=delta=>{const actual=itemActualOrden(),i=ordenReunion.findIndex(it=>JSON.stringify(it)===JSON.stringify(actual)),siguiente=ordenReunion[(i<0?0:i)+delta];if(siguiente)abrirItemOrden(siguiente);else toast('Llegaste al final del orden de reunión.');};
  $('canOrdenAnterior').onclick=()=>mover(-1);$('canOrdenSiguiente').onclick=()=>mover(1);pintar();
  d.__pintarOrden=pintar;
}
async function abrirItemOrden(item){
  if(!item)return;
  if(item.tipo==='cancion'){const c=canciones.find(c=>c.id===item.id&&!c.archivada);if(c)return abrirCancion(c);return toast('Esta canción ya no está disponible.');}
  try{
    datosBiblia=await window.vaDatosBibliaProyeccion({libro:item.libro,capitulo:item.capitulo});
    nuevaProyeccion('biblia',item.titulo,[]);Object.assign(proyeccion,{version:item.version,desde:item.desde,hasta:item.hasta,juntos:item.juntos});
    armarPasaje();construirControlador();actualizarProyeccion();
  }catch(error){toast(error.message);}
}

function estadoRemoto(){
  return {...estadoSalida(),bloques:proyeccion.bloques,cancionId:proyeccion.cancionId || '',version:proyeccion.version || '',
    desde:proyeccion.desde || 1,hasta:proyeccion.hasta || 1,juntos:!!proyeccion.juntos,seleccionBiblia:proyeccion.seleccionBiblia || null,
    biblia:proyeccion.tipo==='biblia'?{libro:datosBiblia.libro,capitulo:datosBiblia.capitulo}:null,
    orden:ordenReunion,emisor:clienteRemoto,cambio:crypto.randomUUID(),fecha:Date.now()};
}
function programarRemoto(){
  if(!remoto || remotoAplicando || !proyeccion)return;
  clearTimeout(remotoEnvio);const actual=remoto;
  remotoEnvio=setTimeout(async()=>{
    if(remoto!==actual || !colaborador())return;
    try{await window.__FB_API.set(window.__FB_API.ref(window.__FB.db,actual.ruta+'/estado'),estadoRemoto());}
    catch(error){aviso('No pude enviar el cambio a la PC. Revisá la conexión.',true,$('canProyEstado'));}
  },160);
}
function desconectarRemoto(){
  clearTimeout(remotoEnvio);remotoEnvio=null;
  if(!remoto)return;
  clearInterval(remoto.latido);remoto.dejar?.();remoto=null;
}
async function cerrarSesionRemota(){
  const actual=remoto;if(!actual)return;
  clearInterval(actual.latido);
  try{await window.__FB_API.set(window.__FB_API.ref(window.__FB.db,actual.ruta+'/activa'),false);}catch{}
  desconectarRemoto();
}
function instalarControlRemoto(d){
  if(!colaborador())return;
  const pie=d.querySelector('.can-modal-foot'),b=document.createElement('button');b.className='can-btn';b.type='button';
  b.id='canActivarRemoto';b.innerHTML=icono('mobile-screen-button')+' Controlar desde el celular';
  b.onclick=activarSesionRemota;pie.prepend(b);
  const host=document.createElement('div');host.id='canRemotoEstado';host.className='can-nota';host.style.marginBottom='12px';host.hidden=!remoto;d.querySelector('.can-modal-body').prepend(host);
  if(remoto){
    b.hidden=true;
    if(remoto.host){
      host.innerHTML=`<strong>Celular vinculado · ${h(remoto.id.slice(0,8).toUpperCase())}</strong><p>Abrí Vida Abundante en el celular con esta misma cuenta colaboradora y elegí Controlar PC.</p><button class="can-btn" id="canCopiarControl">${icono('link')} Copiar enlace del control</button>`;
      $('canCopiarControl').onclick=async()=>{const url=new URL('../index.html',RAIZ);url.searchParams.set('controlProyector',remoto.id);try{await navigator.clipboard.writeText(url.href);toast('Enlace copiado. Requiere esta misma cuenta colaboradora.');}catch{toast('Usá Controlar PC desde el Cancionero del celular.');}};
    }else{
      host.textContent='Controlando la pantalla de la PC · '+remoto.id.slice(0,8).toUpperCase()+'. Cerrar este control no termina la proyección.';
      $('canAbrirSalida').hidden=true;$('canEstaPantalla').hidden=true;
    }
  }
}
async function activarSesionRemota(){
  if(!colaborador()||!proyeccion)return;
  if(remoto)return;
  const api=window.__FB_API,db=window.__FB?.db;if(!api||!db)return toast('Esperá a que se cargue la sesión.');
  const boton=$('canActivarRemoto');boton.disabled=true;
  try{
    const id=crypto.randomUUID().replace(/-/g,''),ruta='proyeccionSesiones/'+window.__UID+'/'+id;
    await api.set(api.ref(db,ruta),{activa:true,creado:Date.now(),pcActivo:Date.now(),estado:estadoRemoto()});
    await conectarSesionRemota(id,true);construirControlador();actualizarProyeccion();
    aviso('Conexión lista. Abrí la pantalla de proyección en esta PC y Controlar PC en el celular.',false,$('canProyEstado'));
  }catch(error){aviso('El control PC/celular no está habilitado todavía o no hay conexión. La proyección local sigue disponible.',true,$('canProyEstado'));}
  finally{boton.disabled=false;}
}
async function conectarSesionRemota(id,host = false){
  if(!colaborador())throw new Error('El control desde el celular está disponible solo para cuentas colaboradoras.');
  if(!/^[a-f0-9]{32}$/.test(id))throw new Error('La sesión de proyección no es válida.');
  desconectarRemoto();
  const api=window.__FB_API,db=window.__FB.db,ruta='proyeccionSesiones/'+window.__UID+'/'+id;
  const snap=await api.get(api.ref(db,ruta));if(!snap.exists()||!snap.val().activa)throw new Error('La PC ya no tiene una proyección activa en esta cuenta.');
  remoto={id,host,ruta,ultimo:'',generacion:0};const conexion=remoto;
  conexion.dejar=api.onValue(api.ref(db,ruta),async s=>{
    if(remoto!==conexion)return;
    const data=s.val();
    if(!data?.activa){desconectarRemoto();$('canProyector')?.close();toast('La proyección de la PC terminó.');return;}
    const estado=data.estado;if(!estado||estado.emisor===clienteRemoto||estado.cambio===conexion.ultimo)return;
    conexion.ultimo=estado.cambio;const revision=++conexion.generacion;
    try{
      if(estado.tipo==='biblia')datosBiblia=await window.vaDatosBibliaProyeccion(estado.biblia);
      if(remoto!==conexion||conexion.generacion!==revision)return;
      remotoAplicando=true;
      const configuracion=p=>JSON.stringify([p?.tipo,p?.titulo,p?.cancionId,p?.version,p?.desde,p?.hasta,p?.juntos]);
      const reconstruir=configuracion(proyeccion)!==configuracion(estado) || !$('canProyector')?.open;
      proyeccion=JSON.parse(JSON.stringify(estado));ordenReunion=estado.orden || [];
      if(reconstruir)construirControlador();else{renderControlador();pintarFondos();}
      enviarSalida();
    }catch(error){aviso(error.message,true,$('canProyEstado'));}finally{remotoAplicando=false;}
  },()=>aviso('Se perdió la conexión con la PC. La pantalla conserva la última letra enviada.',true,$('canProyEstado')));
  if(host){
    conexion.latido=setInterval(()=>{if(remoto===conexion&&colaborador())api.set(api.ref(db,ruta+'/pcActivo'),Date.now()).catch(()=>{});},25000);
    await api.onDisconnect(api.ref(db,ruta+'/activa')).set(false);
  }
}
async function elegirPC(){
  if(!colaborador())return toast('Esta función es solo para cuentas colaboradoras.');
  const d=dialogo('canPCs','Controlar pantalla de PC','<p class="can-ayuda">Iniciá primero la proyección en la PC con esta misma cuenta colaboradora. Acá aparecerán las pantallas activas.</p><div id="canListaPCs" class="can-pantallas"></div><div id="canPCsEstado" class="can-estado" role="status">Buscando pantallas…</div>');d.showModal();
  const api=window.__FB_API,db=window.__FB?.db;if(!api||!db)return aviso('La sesión todavía no está lista.',true,$('canPCsEstado'));
  const dejar=api.onValue(api.ref(db,'proyeccionSesiones/'+window.__UID),s=>{
    const lista=Object.entries(s.val() || {}).filter(([,v])=>v.activa).sort((a,b)=>b[1].creado-a[1].creado);
    $('canListaPCs').innerHTML=lista.map(([id,v])=>`<button data-pc="${h(id)}"><strong>${h(v.estado?.titulo || 'Pantalla de PC')}</strong><small>Código ${h(id.slice(0,8).toUpperCase())}${Date.now()-v.pcActivo>120000?' · revisá si la PC sigue conectada':''}</small></button>`).join('');
    aviso(lista.length?'Elegí la pantalla que querés controlar.':'Todavía no hay una pantalla activa en esta cuenta.',false,$('canPCsEstado'));
    $('canListaPCs').querySelectorAll('[data-pc]').forEach(b=>b.onclick=async()=>{try{await conectarSesionRemota(b.dataset.pc);d.close();}catch(error){aviso(error.message,true,$('canPCsEstado'));}});
  },()=>aviso('El control PC/celular no está habilitado todavía o no hay conexión.',true,$('canPCsEstado')));
  d.addEventListener('close',dejar,{once:true});
}
async function cargarPasaje() {
  const boton=$('canCargarPasaje');boton.disabled=true;
  try{
    const desde=Number($('canBibliaDesde').value),hasta=Number($('canBibliaHasta').value);
    if(!Number.isInteger(desde)||!Number.isInteger(hasta)||desde<1||hasta<desde)throw new Error('Revisá el rango de versículos.');
    const nuevos=await window.vaDatosBibliaProyeccion({libro:$('canBibliaLibro').value,capitulo:Number($('canBibliaCapitulo').value)});
    const max=Math.max(...nuevos.filas.map(v=>v.numero));if(hasta>max)throw new Error(`Este capítulo llega hasta el versículo ${max}.`);
    datosBiblia=nuevos;proyeccion.desde=desde;proyeccion.hasta=hasta;proyeccion.indice=0;proyeccion.pantallas=[];delete proyeccion.seleccionBiblia;armarPasaje();
    $('canProyectorTitulo').textContent='Proyectar · '+proyeccion.titulo;aviso('',false,$('canProyEstado'));actualizarProyeccion();
  }catch(error){aviso(error.message,true,$('canProyEstado'));}finally{boton.disabled=false;}
}
function pintarFondos() {
  const host=$('canFondos');if(!host||!proyeccion)return;
  const fondos=[{id:'',titulo:'Sin video'},...fondosDisponibles()];
  host.innerHTML=fondos.map(f=>`<button class="can-fondo" type="button" data-fondo="${h(f.id)}" aria-pressed="${(proyeccion.fondo?.id || '')===f.id}">${f.poster?`<img src="${h(f.poster)}" alt="" loading="lazy">`:`<div class="can-sin-video">${icono(f.id?'film':'circle')}</div>`}<span>${h(f.titulo)}</span></button>`).join('');
  host.querySelectorAll('[data-fondo]').forEach(b=>b.onclick=()=>{proyeccion.fondo=fondos.find(f=>f.id===b.dataset.fondo);pintarFondos();actualizarProyeccion();});
}
async function subirFondoMP4(file) {
  if(!file||!admin())return;
  if(!/\.mp4$/i.test(file.name)||file.size>100*1024*1024)return aviso('Elegí un video MP4 de hasta 100 MB.',true,$('canProyEstado'));
  const boton=$('canAgregarMP4');boton.disabled=true;
  try{
    aviso('Subiendo fondo MP4…',false,$('canProyEstado'));
    const {subirArchivoR2}=await archivosApp(),subido=await subirArchivoR2(file,'cancionero/fondos',Date.now()+'_'+nombreArchivo(file.name));
    const titulo=file.name.replace(/\.mp4$/i,''),id='can_fondo_'+crypto.randomUUID().replace(/-/g,'');
    await guardarRegistro(id,{tipo:'cancionero-fondo',rama:'cancionero',titulo,url:subido.url,archivada:false});
    if(proyeccion){proyeccion.fondo={id,titulo,url:subido.url};pintarFondos();actualizarProyeccion();}
    aviso('Fondo agregado. Se reproducirá sin sonido.',false,$('canProyEstado'));
  }catch(error){aviso(error.message,true,$('canProyEstado'));}finally{boton.disabled=false;}
}
function abrirSalida() {
  if(!proyeccion)return;
  const url=new URL('proyeccion.html',RAIZ);url.searchParams.set('salida',proyeccion.token);
  if(!ventanaSalida||ventanaSalida.closed)ventanaSalida=window.open(url.href,'vida-proyeccion-'+proyeccion.token,'popup,width=1280,height=760');
  if(!ventanaSalida){aviso('El navegador bloqueó la ventana. Permití las ventanas emergentes para esta página o elegí Usar esta pantalla.',true,$('canProyEstado'));return;}
  ventanaSalida.focus();enviarSalida();aviso('Llevá la ventana nueva al proyector y tocá Pantalla completa. Acá conservás los controles.',false,$('canProyEstado'));
}

function iniciarSalida(token) {
  estilos();document.body.className='can-salida can-mostrar-tools';
  document.body.innerHTML=escenaHTML('canSalidaEscena')+'<div class="can-bienvenida" id="canBienvenida">Proyección lista. Esperando la canción o el texto bíblico…</div><div class="can-salida-tools"><button id="canSalidaAnterior" aria-label="Anterior">‹</button><button id="canSalidaSiguiente" aria-label="Siguiente">›</button><button id="canSalidaMenos" aria-label="Achicar letra">A−</button><button id="canSalidaMas" aria-label="Agrandar letra">A+</button><button id="canSalidaNegro">Pantalla negra</button><button id="canSalidaCompleta">Pantalla completa</button></div>';
  const escena=$('canSalidaEscena');let estado=null,conexion=null,ultimaEstado='',secuencia=0;
  const instancia=crypto.randomUUID();
  if(typeof BroadcastChannel==='function')conexion=new BroadcastChannel('va-proyeccion-'+token);
  const enviar=mensaje=>{const m={...mensaje,token,id:instancia+'-'+(++secuencia)};conexion?.postMessage(m);try{window.opener?.postMessage(m,location.origin);}catch{}};
  const recibir=mensaje=>{if(mensaje?.can!=='estado'||mensaje.token!==token||mensaje.id===ultimaEstado)return;ultimaEstado=mensaje.id;estado=mensaje.estado;$('canBienvenida').textContent='';document.title=estado.titulo+' · Proyección';pintarEscena(escena,estado);};
  if(conexion)conexion.onmessage=e=>recibir(e.data);
  window.addEventListener('message',e=>{if(e.origin===location.origin && (!window.opener || e.source===window.opener))recibir(e.data);});
  const ejecutar=accion=>enviar({can:'accion',accion});
  const controles={canSalidaAnterior:'anterior',canSalidaSiguiente:'siguiente',canSalidaMenos:'menos',canSalidaMas:'mas',canSalidaNegro:'negro'};
  Object.entries(controles).forEach(([id,accion])=>$(id).onclick=()=>ejecutar(accion));
  const completa=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{$('canBienvenida').textContent='Usá el botón de pantalla completa del navegador.';}};
  $('canSalidaCompleta').onclick=completa;
  window.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='f'){e.preventDefault();completa();}else tecladoProyector(e,ejecutar);});
  new ResizeObserver(()=>{if(estado)ajustarTamanoEscena(escena,estado);}).observe(escena);
  escena.querySelector('video').onerror=()=>enviar({can:'fondo-error'});
  let esconder;const mostrar=()=>{document.body.classList.add('can-mostrar-tools');clearTimeout(esconder);esconder=setTimeout(()=>document.body.classList.remove('can-mostrar-tools'),2600);};
  document.addEventListener('pointermove',mostrar);document.addEventListener('pointerdown',mostrar);mostrar();
  enviar({can:'listo'});const reintentar=setInterval(()=>{if(estado){clearInterval(reintentar);return;}enviar({can:'listo'});},700);
  setTimeout(()=>clearInterval(reintentar),15000);
  window.addEventListener('beforeunload',()=>{conexion?.close();clearInterval(reintentar);});
}

function instalarAccesoBiblia() {
  const barra=$('accionesBiblia');if(!barra || $('canProyectarBiblia'))return;
  const b=document.createElement('button');b.id='canProyectarBiblia';b.type='button';b.className='accion-normal';b.title='Proyectar texto bíblico';b.setAttribute('aria-label',b.title);b.innerHTML=icono('display');b.onclick=abrirBiblia;
  barra.querySelector('.spacer')?.before(b);
}
const salida=new URLSearchParams(location.search).get('salida');
if(salida && document.documentElement.dataset.canSalida==='1')iniciarSalida(salida);
else{
  window.vaProyectarBiblia=abrirBiblia;
  window.vaProyectarCancion=id=>{const c=canciones.find(c=>c.id===id);if(c)abrirCancion(c);};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',instalarAccesoBiblia,{once:true});else instalarAccesoBiblia();
  let controlAbierto=false;
  window.addEventListener('va-permisos-actualizados',async()=>{
    if(remoto&&!colaborador()){
      desconectarRemoto();$('canProyector')?.close();toast('El control remoto requiere una cuenta colaboradora.');
    }
    if(!puedeLeer()){
      dejarEscucha?.();dejarEscucha=null;canciones=[];videos=[];seleccion.clear();
      if(listaHost){listaHost.replaceChildren();delete listaHost.dataset.iniciado;}
    }
    if(controlSolicitado&&colaborador()&&!controlAbierto){
      controlAbierto=true;
      try{await escuchar();await conectarSesionRemota(controlSolicitado);}
      catch(error){toast(error.message);controlAbierto=false;}
    }
  });
}
