// Biblioteca de videos. La clave vive en el Worker, nunca en el navegador.
const html=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ico=n=>`<i class="fa-solid fa-${n}" aria-hidden="true"></i>`;
const CACHE='va_can_pixabay_v2',DIA=86400000,POR_PAGINA=6;
const EXCLUIR=/(?:^|[^\p{L}])(?:people|persons?|humans?|man|men|woman|women|children|girls?|boys?|personas?|gente|hombres?|mujeres?|niñ[oa]s?|buddha|buddhist|buddhism|budismo|hindu|hinduism|hinduismo|ganesha?|shiva|krishna|pagoda|templos?|temples?|mosque|mezquita|paganism|pagano|yoga|chakra|mandala|occult|tarot|witchcraft|religious|religion|animaci[oó]n|animation|animated|cartoon|traffic|tr[aá]fico)(?:$|[^\p{L}])/iu;
const urlCDN=v=>{try{const u=new URL(v);return u.protocol==='https:'&&u.hostname==='cdn.pixabay.com'?u.href:'';}catch{return '';}};
export function videosPixabay(datos){
  return (Array.isArray(datos?.hits)?datos.hits:[]).flatMap(item=>{
    const calidad=['medium','large','small','tiny'].map(k=>item.videos?.[k]).find(v=>urlCDN(v?.url)&&Number(v.width)>=1920&&Number(v.height)>=1080&&Number(v.width)>Number(v.height));
    if(!calidad||!/^\d+$/.test(String(item.id))||Number(item.duration)<8||EXCLUIR.test(String(item.tags||'')))return [];
    const pequena=item.videos?.tiny||item.videos?.small||calidad;
    const pagina=String(item.pageURL||'').startsWith('https://pixabay.com/')?item.pageURL:'https://pixabay.com/videos/id-'+item.id+'/';
    return [{id:String(item.id),titulo:String(item.tags||'Paisaje natural').slice(0,140),autor:String(item.user||'Pixabay'),pagina,duracion:Math.max(0,Number(item.duration)||0),url:urlCDN(calidad.url),previa:urlCDN(pequena.url)||urlCDN(calidad.url),miniatura:urlCDN(pequena.thumbnail||calidad.thumbnail),ancho:Number(calidad.width),alto:Number(calidad.height)}];
  });
}
function cacheLeer(clave){try{const entradas=JSON.parse(localStorage.getItem(CACHE)||'[]');return entradas.find(e=>e.clave===clave&&Date.now()-e.fecha<DIA)?.datos||null;}catch{return null;}}
function cacheGuardar(clave,datos){try{let entradas=JSON.parse(localStorage.getItem(CACHE)||'[]');entradas=entradas.filter(e=>e.clave!==clave&&Date.now()-e.fecha<DIA);entradas.push({clave,fecha:Date.now(),datos});localStorage.setItem(CACHE,JSON.stringify(entradas.slice(-16)));}catch{}}
export async function consultarPixabay(worker,{q='nature',lang='en',page=1,signal}={}){
  const clave=worker+'|'+lang+'|'+q+'|'+page;let datos=cacheLeer(clave);
  if(!datos){const r=await fetch(worker,{method:'POST',headers:{'Content-Type':'application/json'},signal,body:JSON.stringify({action:'pixabayVideos',q,lang,page})});datos=await r.json().catch(()=>({}));if(!r.ok||datos.ok!==true)throw Error(/payload no reconocido/i.test(datos.error||'')?'Falta publicar la actualización del Worker para activar Pixabay.':datos.error||'No pude consultar Pixabay.');cacheGuardar(clave,datos);}
  return datos;
}
function registroVideo(item){
  return {id:String(item.id),titulo:String(item.titulo||'Paisaje natural'),autor:String(item.autor||'Pixabay'),pagina:String(item.pagina||'').startsWith('https://pixabay.com/')?String(item.pagina):'https://pixabay.com/videos/',duracion:Number(item.duracion)||0,url:urlCDN(item.url),previa:urlCDN(item.previa)||urlCDN(item.url),ancho:Number(item.ancho)||0,alto:Number(item.alto)||0,fecha:Date.now()};
}
export function preferenciasPixabay(cuenta,recibir,error=()=>{}){
  const uid=cuenta?.uid||'',clave='va_can_pixabay_personal_'+(uid||'local'),ruta='usuariosConfig/'+uid+'/cancioneroPixabay';
  const sincronizar=!!(uid&&cuenta.api?.ref&&cuenta.api?.onValue&&cuenta.api?.set);
  let datos={favoritos:{},descartados:{}},dejar=null,cerrado=false;
  const validar=lista=>Object.fromEntries(Object.entries(lista||{}).filter(([id,item])=>/^\d+$/.test(id)&&item&&urlCDN(item.url)).map(([id,item])=>[id,{...registroVideo({...item,id}),fecha:Number(item.fecha)||0}]));
  function notificar(nuevos){if(cerrado)return;datos={favoritos:validar(nuevos?.favoritos),descartados:validar(nuevos?.descartados)};try{localStorage.setItem(clave,JSON.stringify(datos));}catch{}recibir(datos);}
  try{notificar(JSON.parse(localStorage.getItem(clave)||'null'));}catch{notificar(null);}
  if(sincronizar)dejar=cuenta.api.onValue(cuenta.api.ref(cuenta.db,ruta),s=>notificar(s.val()),()=>error('No pude sincronizar tus favoritos y descartados. Revisá la conexión.'));
  async function cambiar(tipo,item,activo){
    if(cerrado)return;if(!/^\d+$/.test(String(item.id)))throw Error('El video no es válido.');
    if(uid&&cuenta.uidActual&&cuenta.uidActual()!==uid)throw Error('La sesión cambió. Volvé a abrir la galería.');
    const valor=activo?registroVideo(item):null;
    if(sincronizar){await cuenta.api.set(cuenta.api.ref(cuenta.db,ruta+'/'+tipo+'/'+item.id),valor);return;}
    if(cerrado)return;const nuevos={...datos,[tipo]:{...datos[tipo]}};if(valor)nuevos[tipo][item.id]=valor;else delete nuevos[tipo][item.id];notificar(nuevos);
  }
  return {favorito:(item,activo)=>cambiar('favoritos',item,activo),descartar:(item,activo)=>cambiar('descartados',item,activo),cerrar(){cerrado=true;dejar?.();}};
}
export function montarPixabay(host,{worker,usar,cuenta,descartado}){
  let pagina=1,consulta='nature',idioma='en',total=0,resultado=[],peticion=null,revision=0,cerrado=false,vista='buscar',vistaElegida=false,favoritos={},descartados={},previaActual=null,listaVisible=[],miniaturas=null;
  host.classList.remove('can-biblioteca');host.classList.add('can-pixabay');
  host.innerHTML=`<div class="can-fila can-pixabay-vistas"><button class="can-btn" data-vista-pixabay="buscar">Paisajes destacados</button><button class="can-btn" data-vista-pixabay="favoritos">${ico('star')} Favoritos <span data-total-favoritos></span></button><button class="can-btn" data-vista-pixabay="descartados">${ico('eye-slash')} Descartados <span data-total-descartados></span></button></div><form class="can-fila can-pixabay-buscador"><label class="can-buscar">${ico('magnifying-glass')}<input type="search" maxlength="100" value="Nature" placeholder="Mar, montañas, cascadas…" aria-label="Buscar videos de Pixabay"></label><button class="can-btn can-principal" type="submit">Buscar videos</button></form><div class="can-fila can-pixabay-sugerencias">${[['Nature','nature'],['Mar','ocean'],['Montañas','mountains'],['Bosques','forest'],['Cascadas','waterfall'],['Atardeceres','sunset']].map(([nombre,q])=>`<button class="can-btn" data-buscar-video="${q}" data-etiqueta-video="${nombre}">${nombre}</button>`).join('')}</div><div class="can-pixabay-estado can-estado" role="status" aria-live="polite"></div><section class="can-pixabay-previa" hidden><video controls muted loop playsinline></video><div class="can-fila"><strong data-nombre-previa></strong><button class="can-btn can-principal" data-usar-previa>Usar de fondo</button><button class="can-btn" data-favorito-previa>${ico('star')} Favorito</button></div></section><div class="can-pixabay-resultados can-biblioteca"></div><div class="can-fila can-pixabay-paginacion"><button class="can-btn" data-pagina-anterior>Anterior</button><span data-pagina></span><button class="can-btn" data-pagina-siguiente>Siguiente</button><a href="https://pixabay.com/videos/" target="_blank" rel="noopener noreferrer">Videos de Pixabay</a></div><p class="can-ayuda">Nature · paisajes reales destacados de Pixabay, en HD y hasta seis por página. La X los aparta de tus sugerencias; podés recuperarlos en Descartados. Tus favoritos se guardan en Vida Abundante${cuenta?.uid?' con tu cuenta':' en este dispositivo'}.</p>`;
  const buscar=host.querySelector('input'),estado=host.querySelector('[role=status]'),resultados=host.querySelector('.can-pixabay-resultados'),previa=host.querySelector('.can-pixabay-previa'),video=previa.querySelector('video'),anterior=host.querySelector('[data-pagina-anterior]'),siguiente=host.querySelector('[data-pagina-siguiente]');
  function mensaje(texto,error=false){estado.textContent=texto;estado.dataset.error=String(error);}
  function elegir(item){usar({id:'pixabay-'+item.id,titulo:item.titulo,tipo:'video',url:item.url,poster:'',proveedor:'pixabay',pixabayId:item.id,autor:item.autor,fuente:item.pagina});mensaje('Fondo aplicado. Podés seguir viendo los demás videos.');}
  function cerrarPrevia(){previaActual=null;previa.hidden=true;video.pause();video.removeAttribute('src');video.removeAttribute('poster');video.load();}
  async function favorito(item,boton){boton.disabled=true;try{const agregar=!favoritos[item.id];await personal.favorito(item,agregar);mensaje(agregar?'Video agregado a tus favoritos.':'Video quitado de tus favoritos.');}catch(e){mensaje(e.message,true);}finally{boton.disabled=false;}}
  async function descartar(item,boton){boton.disabled=true;try{const quitar=!descartados[item.id];await personal.descartar(item,quitar);if(quitar){if(previaActual?.id===item.id)cerrarPrevia();descartado?.(item);mensaje('Video descartado. No volverá a sugerirse en tu cuenta.');}else mensaje('Video restaurado en tus sugerencias.');}catch(e){mensaje(e.message,true);}finally{boton.disabled=false;}}
  function pintarResultados(){
    miniaturas?.disconnect();
    host.querySelectorAll('[data-vista-pixabay]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.vistaPixabay===vista)));
    host.querySelector('[data-total-favoritos]').textContent='('+Object.keys(favoritos).filter(id=>!descartados[id]).length+')';host.querySelector('[data-total-descartados]').textContent='('+Object.keys(descartados).length+')';
    host.querySelector('form').hidden=vista!=='buscar';host.querySelector('.can-pixabay-sugerencias').hidden=vista!=='buscar';
    listaVisible=(vista==='favoritos'?Object.values(favoritos):vista==='descartados'?Object.values(descartados):resultado).filter(item=>item&&urlCDN(item.url)&&(vista==='descartados'||!descartados[item.id]));
    if(vista!=='buscar')listaVisible.sort((a,b)=>(b.fecha||0)-(a.fecha||0));
    resultados.innerHTML=listaVisible.map((item,i)=>`<article class="can-pixabay-item"><button class="can-pixabay-quitar" data-descartar-video="${i}" aria-label="${vista==='descartados'?'Restaurar':'Descartar'} ${html(item.titulo)}" title="${vista==='descartados'?'Restaurar video':'Descartar video'}">${ico(vista==='descartados'?'rotate-left':'xmark')}</button><button class="can-fondo" data-previa-video="${i}">${item.miniatura?`<img src="${html(item.miniatura)}" alt="" loading="lazy">`:`<video data-mini-video="${html(item.previa||item.url)}" muted playsinline preload="none" aria-hidden="true"></video>`}<span>${html(item.titulo)}</span><small>${Math.round(item.duracion||0)} s · ${html(item.autor)}</small></button><div class="can-fila"><button class="can-btn can-icono" data-favorito-video="${i}" aria-pressed="${!!favoritos[item.id]}" aria-label="${favoritos[item.id]?'Quitar de favoritos':'Agregar a favoritos'} ${html(item.titulo)}" title="${favoritos[item.id]?'Quitar de favoritos':'Agregar a favoritos'}">${ico('star')}</button><button class="can-btn" data-previa-video="${i}" aria-label="Vista previa de ${html(item.titulo)}">${ico('play')} Ver</button>${vista!=='descartados'?`<button class="can-btn can-principal" data-usar-video="${i}">Usar</button>`:''}</div><a href="${html(item.pagina)}" target="_blank" rel="noopener noreferrer">Ver en Pixabay</a></article>`).join('')||'<p class="can-ayuda">'+(vista==='favoritos'?'Todavía no guardaste videos como favoritos. Tocá la estrella en un resultado.':vista==='descartados'?'No descartaste videos.':'No hay más sugerencias visibles en esta página. Probá otra palabra o la página siguiente.')+'</p>';
    const cargarMini=n=>{n.preload='metadata';n.src=n.dataset.miniVideo;n.load();};
    if(typeof IntersectionObserver==='function'){miniaturas=new IntersectionObserver(entradas=>entradas.forEach(e=>{if(e.isIntersecting){cargarMini(e.target);miniaturas.unobserve(e.target);}}),{root:resultados});resultados.querySelectorAll('[data-mini-video]').forEach(n=>miniaturas.observe(n));}
    else resultados.querySelectorAll('[data-mini-video]').forEach(cargarMini);
    resultados.querySelectorAll('[data-previa-video]').forEach(b=>b.onclick=()=>previsualizar(listaVisible[Number(b.dataset.previaVideo)]));resultados.querySelectorAll('[data-usar-video]').forEach(b=>b.onclick=()=>elegir(listaVisible[Number(b.dataset.usarVideo)]));resultados.querySelectorAll('[data-favorito-video]').forEach(b=>b.onclick=()=>favorito(listaVisible[Number(b.dataset.favoritoVideo)],b));resultados.querySelectorAll('[data-descartar-video]').forEach(b=>b.onclick=()=>descartar(listaVisible[Number(b.dataset.descartarVideo)],b));
    for(const b of [anterior,siguiente,host.querySelector('[data-pagina]')])b.hidden=vista!=='buscar';host.querySelector('[data-pagina]').textContent='Página '+pagina;
    if(previaActual){const b=previa.querySelector('[data-favorito-previa]');b.setAttribute('aria-pressed',String(!!favoritos[previaActual.id]));previa.querySelector('[data-usar-previa]').hidden=!!descartados[previaActual.id];}
  }
  function previsualizar(item){previaActual=item;previa.hidden=false;video.pause();video.src=item.previa||item.url;video.poster=item.miniatura||'';video.load();video.play().catch(()=>{});previa.querySelector('[data-nombre-previa]').textContent=item.titulo+' · '+item.autor;previa.querySelector('[data-usar-previa]').onclick=()=>elegir(item);previa.querySelector('[data-favorito-previa]').onclick=e=>favorito(item,e.currentTarget);pintarResultados();
  }
  const personal=preferenciasPixabay(cuenta,nuevos=>{favoritos=nuevos.favoritos;descartados=nuevos.descartados;if(!vistaElegida&&Object.keys(favoritos).some(id=>!descartados[id]))vista='favoritos';pintarResultados();},e=>mensaje(e,true));
  async function cargar(){
    const turno=++revision;peticion?.abort();peticion=new AbortController();anterior.disabled=siguiente.disabled=true;mensaje('Buscando videos en Pixabay…');
    try{const clave=worker+'|'+idioma+'|'+consulta+'|'+pagina;let datos=cacheLeer(clave);
      if(!datos){const r=await fetch(worker,{method:'POST',headers:{'Content-Type':'application/json'},signal:peticion.signal,body:JSON.stringify({action:'pixabayVideos',q:consulta,lang:idioma,page:pagina})});datos=await r.json().catch(()=>({}));if(!r.ok||datos.ok!==true)throw Error(/payload no reconocido/i.test(datos.error||'')?'Falta publicar la actualización del Worker para activar Pixabay.':datos.error||'No pude consultar Pixabay. Revisá que el Worker tenga la actualización de la galería.');cacheGuardar(clave,datos);}
      if(cerrado||turno!==revision)return;resultado=videosPixabay(datos);total=Math.min(500,Number(datos.totalHits)||0);
      pintarResultados();if(vista==='buscar')mensaje(listaVisible.length+' videos horizontales visibles · Pixabay');
    }catch(e){if(e.name!=='AbortError'&&!cerrado&&turno===revision)mensaje(e.message==='Failed to fetch'?'No pude conectar con la galería. Revisá la conexión y la actualización del Worker.':e.message,true);}
    finally{if(!cerrado&&turno===revision){anterior.disabled=pagina<=1;siguiente.disabled=pagina*POR_PAGINA>=total||pagina>=84;}}
  }
  host.querySelector('form').onsubmit=e=>{e.preventDefault();consulta=buscar.value.trim()||'nature';idioma=consulta.toLowerCase()==='nature'?'en':'es';pagina=1;cargar();};
  host.querySelectorAll('[data-vista-pixabay]').forEach(b=>b.onclick=()=>{vistaElegida=true;vista=b.dataset.vistaPixabay;cerrarPrevia();pintarResultados();mensaje(vista==='buscar'?listaVisible.length+' videos visibles · Pixabay':vista==='favoritos'?'Tus favoritos de Pixabay guardados en Vida Abundante.':'Estos videos no vuelven a aparecer en tus sugerencias. Podés restaurarlos.');});
  host.querySelectorAll('[data-buscar-video]').forEach(b=>b.onclick=()=>{buscar.value=b.dataset.etiquetaVideo;consulta=b.dataset.buscarVideo;idioma='en';pagina=1;cargar();});
  anterior.onclick=()=>{if(pagina>1){pagina--;cargar();}};siguiente.onclick=()=>{if(pagina*POR_PAGINA<total&&pagina<84){pagina++;cargar();}};
  video.onerror=()=>mensaje('No pude abrir la vista previa de este video. Probá otro resultado.',true);
  cargar();return ()=>{cerrado=true;revision++;peticion?.abort();miniaturas?.disconnect();personal.cerrar();cerrarPrevia();host.classList.remove('can-pixabay');host.classList.add('can-biblioteca');};
}
