// Biblioteca de videos. La clave vive en el Worker, nunca en el navegador.
const html=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ico=n=>`<i class="fa-solid fa-${n}" aria-hidden="true"></i>`;
const CACHE='va_can_pixabay_v10',DIA=86400000,POR_PAGINA=50;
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
function cacheGuardar(clave,datos){try{let entradas=JSON.parse(localStorage.getItem(CACHE)||'[]');entradas=entradas.filter(e=>e.clave!==clave&&Date.now()-e.fecha<DIA);entradas.push({clave,fecha:Date.now(),datos});localStorage.setItem(CACHE,JSON.stringify(entradas.slice(-24)));}catch{}}
const consultasPendientes=new Map(),esperas=new Map();
function errorEspera(hasta){const e=Error('Pixabay alcanzó su límite temporal. Podés seguir usando los fondos ya cargados.');e.retryAfter=Math.max(1,Math.ceil((hasta-Date.now())/1000));e.retryAt=hasta;return e;}
export async function consultarPixabay(worker,{q='nature',lang='en',page=1,perPage=50,signal}={}){
  const clave=worker+'|'+lang+'|'+q+'|'+page+'|'+perPage;let datos=cacheLeer(clave);
  if(signal?.aborted)throw new DOMException('Consulta cancelada','AbortError');
  if(!datos){
    let hasta=esperas.get(worker)||0;try{hasta=Math.max(hasta,Number(localStorage.getItem('va_can_pixabay_espera_'+worker))||0);}catch{}
    if(hasta>Date.now())throw errorEspera(hasta);
    if(!consultasPendientes.has(clave))consultasPendientes.set(clave,(async()=>{
      const r=await fetch(worker,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'pixabayVideos',q,lang,page,perPage})}),respuesta=await r.json().catch(()=>({}));
      if(!r.ok||respuesta.ok!==true){if(r.status===429){const segundos=Math.max(1,Math.min(3600,Number(respuesta.retryAfter||r.headers.get('Retry-After'))||60)),limite=Date.now()+segundos*1000;esperas.set(worker,limite);try{localStorage.setItem('va_can_pixabay_espera_'+worker,String(limite));}catch{}throw errorEspera(limite);}throw Error(/payload no reconocido/i.test(respuesta.error||'')?'Falta publicar la actualización del Worker para activar Pixabay.':respuesta.error||'No pude consultar Pixabay.');}
      cacheGuardar(clave,respuesta);return respuesta;
    })().finally(()=>consultasPendientes.delete(clave)));
    datos=await consultasPendientes.get(clave);
  }
  if(signal?.aborted)throw new DOMException('Consulta cancelada','AbortError');return datos;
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
